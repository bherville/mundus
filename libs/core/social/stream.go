package social

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"gitlab.com/bherville/mundus/libs/core/buildconfig"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

// ErrStreamUnauthorized indicates that the social stream returned 401 Unauthorized or closed due to revocation.
var ErrStreamUnauthorized = errors.New("social stream unauthorized")

// StreamManager maintains a persistent real-time connection (WebSocket with SSE fallback)
// to the social notification hub.
type StreamManager struct {
	token      string
	baseURL    string
	onEvent    func(StreamEvent)
	cancelFunc context.CancelFunc
	mu         sync.Mutex
	running    bool
}

// NewStreamManager creates a new StreamManager instance.
func NewStreamManager(token string, onEvent func(StreamEvent)) *StreamManager {
	return &StreamManager{
		token:   token,
		baseURL: strings.TrimRight(buildconfig.GetSocialBaseURL(), "/"),
		onEvent: onEvent,
	}
}

// SetToken updates the token and reconnects if currently running.
func (sm *StreamManager) SetToken(token string) {
	sm.mu.Lock()
	sm.token = token
	wasRunning := sm.running
	sm.mu.Unlock()

	if wasRunning {
		sm.Stop()
		sm.Start()
	}
}

// SetBaseURL overrides the base URL.
func (sm *StreamManager) SetBaseURL(url string) {
	sm.mu.Lock()
	sm.baseURL = strings.TrimRight(url, "/")
	sm.mu.Unlock()
}

// Start begins listening to the real-time notification stream.
func (sm *StreamManager) Start() {
	sm.mu.Lock()
	if sm.running || sm.token == "" {
		sm.mu.Unlock()
		return
	}
	ctx, cancel := context.WithCancel(context.Background())
	sm.cancelFunc = cancel
	sm.running = true
	baseURL := sm.baseURL
	token := sm.token
	onEvent := sm.onEvent
	sm.mu.Unlock()

	go sm.runLoop(ctx, baseURL, token, onEvent)
}

// Stop terminates the real-time notification stream.
func (sm *StreamManager) Stop() {
	sm.mu.Lock()
	defer sm.mu.Unlock()

	if !sm.running {
		return
	}
	if sm.cancelFunc != nil {
		sm.cancelFunc()
		sm.cancelFunc = nil
	}
	sm.running = false
}

func (sm *StreamManager) runLoop(ctx context.Context, baseURL, token string, onEvent func(StreamEvent)) {
	backoff := 1 * time.Second
	maxBackoff := 30 * time.Second

	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		connectedAt := time.Now()
		// Primary transport: WebSocket with automatic client ACK
		err := sm.connectAndStreamWS(ctx, baseURL, token, onEvent)
		if errors.Is(err, ErrStreamUnauthorized) {
			logger.Warnf("Social stream received unauthorized (token revoked or account deleted). Stopping reconnect loop.")
			if onEvent != nil {
				onEvent(StreamEvent{Type: "account:deleted"})
			}
			sm.Stop()
			return
		}
		if err != nil {
			logger.Debugf("Social WebSocket failed (%v), attempting SSE fallback...", err)
			// Secondary fallback: Server-Sent Events (SSE)
			err = sm.connectAndStreamSSE(ctx, baseURL, token, onEvent)
			if errors.Is(err, ErrStreamUnauthorized) {
				logger.Warnf("Social stream SSE unauthorized. Stopping reconnect loop.")
				if onEvent != nil {
					onEvent(StreamEvent{Type: "account:deleted"})
				}
				sm.Stop()
				return
			}
			if err != nil {
				logger.Debugf("Social stream disconnected: %v. Reconnecting in %v...", err, backoff)
			}
		}

		if time.Since(connectedAt) > 5*time.Second {
			backoff = 1 * time.Second
		}

		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
			backoff *= 2
			if backoff > maxBackoff {
				backoff = maxBackoff
			}
		}
	}
}

func (sm *StreamManager) buildStreamURL(baseURL string) string {
	rel := "api/v1/social/notifications/stream"
	if strings.HasSuffix(baseURL, "/api") {
		return fmt.Sprintf("%s/v1/social/notifications/stream", baseURL)
	}
	return fmt.Sprintf("%s/%s", baseURL, rel)
}

func (sm *StreamManager) toWebSocketURL(httpURL string) string {
	if strings.HasPrefix(httpURL, "https://") {
		return "wss://" + strings.TrimPrefix(httpURL, "https://")
	}
	if strings.HasPrefix(httpURL, "http://") {
		return "ws://" + strings.TrimPrefix(httpURL, "http://")
	}
	return httpURL
}

func (sm *StreamManager) connectAndStreamWS(ctx context.Context, baseURL, token string, onEvent func(StreamEvent)) error {
	fullURL := sm.buildStreamURL(baseURL)
	wsURL := sm.toWebSocketURL(fullURL)

	headers := http.Header{}
	headers.Set("Authorization", "Bearer "+token)
	headers.Set("X-Mundus-Client", "mundus-desktop")

	dialer := websocket.DefaultDialer
	conn, resp, err := dialer.DialContext(ctx, wsURL, headers)
	if err != nil {
		if resp != nil {
			if resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden {
				return ErrStreamUnauthorized
			}
			return fmt.Errorf("websocket dial returned HTTP %d: %w", resp.StatusCode, err)
		}
		return err
	}
	defer conn.Close()

	// Goroutine to periodically send ping frames to keep connection alive
	done := make(chan struct{})
	defer close(done)

	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-done:
				return
			case <-ticker.C:
				_ = conn.WriteMessage(websocket.TextMessage, []byte("ping"))
			}
		}
	}()

	for {
		select {
		case <-ctx.Done():
			_ = conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, ""))
			return nil
		default:
		}

		_, message, readErr := conn.ReadMessage()
		if readErr != nil {
			if websocket.IsCloseError(readErr, 4001) {
				return ErrStreamUnauthorized
			}
			return readErr
		}

		msgStr := strings.TrimSpace(string(message))
		if msgStr == "pong" || msgStr == "" {
			continue
		}

		var ev StreamEvent
		if parseErr := json.Unmarshal(message, &ev); parseErr == nil {
			// Acknowledge receipt of event to the server so it's removed from outbox
			if ev.ID != "" {
				ackPayload, _ := json.Marshal(map[string]string{
					"type": "ack",
					"id":   ev.ID,
				})
				_ = conn.WriteMessage(websocket.TextMessage, ackPayload)
			}

			if onEvent != nil {
				onEvent(ev)
			}
		}
	}
}

func (sm *StreamManager) connectAndStreamSSE(ctx context.Context, baseURL, token string, onEvent func(StreamEvent)) error {
	fullURL := sm.buildStreamURL(baseURL)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fullURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "text/event-stream")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("X-Mundus-Client", "mundus-desktop")

	client := &http.Client{
		Timeout: 0, // No timeout for long-lived SSE stream
	}

	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden {
		return ErrStreamUnauthorized
	}
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("social stream returned HTTP %d", resp.StatusCode)
	}

	scanner := bufio.NewScanner(resp.Body)
	for scanner.Scan() {
		select {
		case <-ctx.Done():
			return nil
		default:
		}

		line := scanner.Text()
		if strings.HasPrefix(line, "data:") {
			data := strings.TrimSpace(strings.TrimPrefix(line, "data:"))
			if data == "" || data == "ping" {
				continue
			}
			var ev StreamEvent
			if err := json.Unmarshal([]byte(data), &ev); err == nil {
				if onEvent != nil {
					onEvent(ev)
				}
			}
		}
	}

	return scanner.Err()
}
