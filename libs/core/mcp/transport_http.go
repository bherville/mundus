package mcp

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
)

const maxHTTPBodyBytes = 2 * 1024 * 1024 // 2 MiB

// HTTPConfig configures the local loopback Streamable HTTP MCP transport.
type HTTPConfig struct {
	Addr   string
	Token  string
	Server *Server
}

// HTTPServer serves MCP over localhost-only Streamable HTTP with Bearer auth and Origin validation.
type HTTPServer struct {
	mu       sync.RWMutex
	cfg      HTTPConfig
	listener net.Listener
	httpSrv  *http.Server
	addr     string
	port     int
}

// ValidateLoopbackAddr verifies that addr resolves strictly to a loopback host (127.0.0.1, ::1, or localhost)
// with a valid port (0-65535).
func ValidateLoopbackAddr(addr string) error {
	host, portStr, err := net.SplitHostPort(strings.TrimSpace(addr))
	if err != nil {
		return fmt.Errorf("invalid listen address %q: %w", addr, err)
	}
	if !isLoopbackHost(host) {
		return fmt.Errorf("refusing to bind MCP HTTP server to non-loopback host %q (only 127.0.0.1, ::1, or localhost are allowed)", host)
	}
	port, err := strconv.Atoi(portStr)
	if err != nil || port < 0 || port > 65535 {
		return fmt.Errorf("invalid port %q in listen address %q", portStr, addr)
	}
	return nil
}

func isLoopbackHost(host string) bool {
	cleaned := strings.Trim(strings.TrimSpace(host), "[]")
	if strings.EqualFold(cleaned, "localhost") {
		return true
	}
	ip := net.ParseIP(cleaned)
	return ip != nil && ip.IsLoopback()
}

// NewHTTPServer creates an HTTPServer after validating loopback binding and server dependencies.
func NewHTTPServer(cfg HTTPConfig) (*HTTPServer, error) {
	if cfg.Server == nil {
		return nil, errors.New("mcp server is required")
	}
	if strings.TrimSpace(cfg.Token) == "" {
		return nil, errors.New("mcp HTTP bearer token must not be empty")
	}
	if err := ValidateLoopbackAddr(cfg.Addr); err != nil {
		return nil, err
	}
	return &HTTPServer{cfg: cfg}, nil
}

// Start binds the loopback TCP listener and begins serving HTTP requests asynchronously.
func (h *HTTPServer) Start() error {
	ln, err := net.Listen("tcp", h.cfg.Addr)
	if err != nil {
		return err
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", h.handleHealth)
	mux.HandleFunc("/mcp", h.handleMCP)

	srv := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	tcpAddr, _ := ln.Addr().(*net.TCPAddr)
	port := 0
	if tcpAddr != nil {
		port = tcpAddr.Port
	}

	h.mu.Lock()
	h.listener = ln
	h.httpSrv = srv
	h.addr = ln.Addr().String()
	h.port = port
	h.mu.Unlock()

	go func() {
		_ = srv.Serve(ln)
	}()

	return nil
}

// Addr returns the bound listener address (e.g. "127.0.0.1:48321").
func (h *HTTPServer) Addr() string {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.addr
}

// Port returns the bound TCP port.
func (h *HTTPServer) Port() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.port
}

// Endpoint returns the full local MCP URL.
func (h *HTTPServer) Endpoint() string {
	addr := h.Addr()
	if addr == "" {
		return ""
	}
	return "http://" + addr + "/mcp"
}

// Handler exposes the underlying HTTP handler for unit testing without opening a socket.
func (h *HTTPServer) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", h.handleHealth)
	mux.HandleFunc("/mcp", h.handleMCP)
	return mux
}

// Shutdown gracefully stops the HTTP server and closes the listener.
func (h *HTTPServer) Shutdown(ctx context.Context) error {
	h.mu.Lock()
	srv := h.httpSrv
	ln := h.listener
	h.httpSrv = nil
	h.listener = nil
	h.addr = ""
	h.port = 0
	h.mu.Unlock()

	if srv != nil {
		return srv.Shutdown(ctx)
	}
	if ln != nil {
		return ln.Close()
	}
	return nil
}

func (h *HTTPServer) handleHealth(w http.ResponseWriter, r *http.Request) {
	if !validateOriginHeader(r) {
		http.Error(w, "forbidden origin", http.StatusForbidden)
		return
	}
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", http.MethodGet)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{"status":"ok"}`))
}

func (h *HTTPServer) handleMCP(w http.ResponseWriter, r *http.Request) {
	// 1. DNS rebinding protection: validate Origin header if supplied by browser/WebView clients.
	if !validateOriginHeader(r) {
		http.Error(w, "forbidden origin", http.StatusForbidden)
		return
	}

	// 2. Constant-time Bearer token check.
	if !h.authorizeBearer(r.Header.Get("Authorization")) {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// 3. Enforce request body size cap (2 MiB).
	r.Body = http.MaxBytesReader(w, r.Body, maxHTTPBodyBytes)
	body, err := io.ReadAll(r.Body)
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			http.Error(w, "request entity too large", http.StatusRequestEntityTooLarge)
			return
		}
		http.Error(w, "failed to read request body", http.StatusBadRequest)
		return
	}

	respBytes, respond, err := h.cfg.Server.HandleMessage(r.Context(), body)
	if err != nil {
		resp := errorResponse(json.RawMessage("null"), ErrCodeInternalError, err.Error(), nil)
		respBytes, _ = json.Marshal(resp)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write(respBytes)
		return
	}

	if !respond {
		w.WriteHeader(http.StatusAccepted)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(respBytes)
}

func (h *HTTPServer) authorizeBearer(headerVal string) bool {
	expected := "Bearer " + h.cfg.Token
	if len(headerVal) != len(expected) {
		// Perform dummy constant-time compare to avoid early length timing leaks.
		_ = subtle.ConstantTimeCompare([]byte(headerVal), []byte(expected))
		return false
	}
	return subtle.ConstantTimeCompare([]byte(headerVal), []byte(expected)) == 1
}

func validateOriginHeader(r *http.Request) bool {
	origin := strings.TrimSpace(r.Header.Get("Origin"))
	if origin == "" {
		return true
	}
	if strings.EqualFold(origin, "null") {
		return false
	}
	parsed, err := url.Parse(origin)
	if err != nil || parsed.Scheme == "" || parsed.Host == "" {
		return false
	}
	return isLoopbackHost(parsed.Hostname())
}
