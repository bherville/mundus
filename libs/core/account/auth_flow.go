package account

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"time"
)

const defaultLoopbackTimeout = 3 * time.Minute

func generateState() (string, error) {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// LoginWithBrowser runs the loopback OAuth callback flow for Desktop/CLI browser sign-in.
func LoginWithBrowser(
	ctx context.Context,
	client *Client,
	provider string,
	openURL func(string) error,
) (*DesktopExchangeResponse, error) {
	if client == nil {
		return nil, errors.New("account client is required")
	}
	if openURL == nil {
		return nil, errors.New("browser opener is required")
	}

	state, err := generateState()
	if err != nil {
		return nil, fmt.Errorf("failed to generate state: %w", err)
	}

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, fmt.Errorf("failed to start local callback listener: %w", err)
	}
	defer listener.Close()

	port := listener.Addr().(*net.TCPAddr).Port
	redirectURI := fmt.Sprintf("http://127.0.0.1:%d/callback", port)

	startURL := client.buildURL("/api/v1/account/desktop-start") +
		"?provider=" + url.QueryEscape(provider) +
		"&redirect_uri=" + url.QueryEscape(redirectURI) +
		"&state=" + url.QueryEscape(state)

	code, err := awaitLoopbackCallback(ctx, listener, state, func() error {
		return openURL(startURL)
	})
	if err != nil {
		return nil, err
	}

	res, err := client.ExchangeDesktopCode(ctx, code, redirectURI)
	if err != nil {
		return nil, fmt.Errorf("failed to complete sign-in: %w", err)
	}
	return res, nil
}

// LinkProviderWithBrowser opens the browser to link an additional OAuth provider onto the active session.
func LinkProviderWithBrowser(
	ctx context.Context,
	client *Client,
	provider string,
	openURL func(string) error,
) (*DesktopExchangeResponse, error) {
	if client == nil {
		return nil, errors.New("account client is required")
	}
	if openURL == nil {
		return nil, errors.New("browser opener is required")
	}

	state, err := generateState()
	if err != nil {
		return nil, fmt.Errorf("failed to generate state: %w", err)
	}

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, fmt.Errorf("failed to start local callback listener: %w", err)
	}
	defer listener.Close()

	port := listener.Addr().(*net.TCPAddr).Port
	redirectURI := fmt.Sprintf("http://127.0.0.1:%d/callback", port)

	linkURL, err := client.CreateLinkIntent(ctx, provider, redirectURI, state)
	if err != nil {
		return nil, err
	}

	code, err := awaitLoopbackCallback(ctx, listener, state, func() error {
		return openURL(linkURL)
	})
	if err != nil {
		return nil, err
	}

	res, err := client.ExchangeDesktopCode(ctx, code, redirectURI)
	if err != nil {
		return nil, fmt.Errorf("failed to complete provider linking: %w", err)
	}
	return res, nil
}

func awaitLoopbackCallback(
	ctx context.Context,
	listener net.Listener,
	expectedState string,
	triggerBrowser func() error,
) (string, error) {
	codeCh := make(chan string, 1)
	errCh := make(chan error, 1)

	mux := http.NewServeMux()
	mux.HandleFunc("/callback", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if errParam := q.Get("error"); errParam != "" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = fmt.Fprint(w, "<html><body><h2>Mundus Account sign-in failed</h2><p>You can close this window and return to Mundus.</p></body></html>")
			select {
			case errCh <- fmt.Errorf("oauth error: %s", errParam):
			default:
			}
			return
		}
		if q.Get("state") != expectedState {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = fmt.Fprint(w, "<html><body><h2>Invalid state parameter</h2><p>Please retry sign-in from Mundus.</p></body></html>")
			select {
			case errCh <- errors.New("oauth state mismatch"):
			default:
			}
			return
		}
		code := q.Get("code")
		if code == "" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = fmt.Fprint(w, "<html><body><h2>Missing authorization code</h2></body></html>")
			select {
			case errCh <- errors.New("missing authorization code"):
			default:
			}
			return
		}

		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = fmt.Fprint(w, "<html><body style=\"font-family:sans-serif;background:#0f1117;color:#f3f4f6;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;\"><div style=\"text-align:center\"><h2>Mundus Account Connected</h2><p>You can close this window and return to Mundus.</p></div></body></html>")
		select {
		case codeCh <- code:
		default:
		}
	})

	srv := &http.Server{Handler: mux}
	go func() {
		if err := srv.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
			select {
			case errCh <- err:
			default:
			}
		}
	}()
	defer srv.Close()

	if err := triggerBrowser(); err != nil {
		return "", fmt.Errorf("failed to open browser: %w", err)
	}

	timeoutCtx, cancel := context.WithTimeout(ctx, defaultLoopbackTimeout)
	defer cancel()

	select {
	case code := <-codeCh:
		return code, nil
	case err := <-errCh:
		return "", err
	case <-timeoutCtx.Done():
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		return "", errors.New("sign-in timed out waiting for browser callback")
	}
}

// LoginWithDeviceFlow runs RFC 8628 Device Authorization Flow for headless CLI environments.
func LoginWithDeviceFlow(
	ctx context.Context,
	client *Client,
	clientID string,
	onPrompt func(DeviceCodeResponse),
) (string, *AccountSession, error) {
	if client == nil {
		return "", nil, errors.New("account client is required")
	}
	if clientID == "" {
		clientID = "mundus-cli"
	}

	dc, err := client.RequestDeviceCode(ctx, clientID)
	if err != nil {
		return "", nil, err
	}
	if onPrompt != nil {
		onPrompt(*dc)
	}

	interval := time.Duration(dc.Interval) * time.Second
	if client.devicePollInterval > 0 {
		interval = client.devicePollInterval
	} else if interval <= 0 {
		interval = 5 * time.Second
	}
	expiresAt := time.Now().Add(time.Duration(dc.ExpiresIn) * time.Second)
	if dc.ExpiresIn <= 0 {
		expiresAt = time.Now().Add(15 * time.Minute)
	}

	for {
		if time.Now().After(expiresAt) {
			return "", nil, errors.New("device authorization code expired")
		}

		select {
		case <-ctx.Done():
			return "", nil, ctx.Err()
		case <-time.After(interval):
		}

		tokResp, _, err := client.PollDeviceToken(ctx, dc.DeviceCode, clientID)
		if err != nil {
			return "", nil, err
		}
		if tokResp.AccessToken != "" {
			client.SetToken(tokResp.AccessToken)
			sess, err := client.GetSession(ctx)
			if err != nil {
				return tokResp.AccessToken, nil, nil
			}
			return tokResp.AccessToken, sess, nil
		}

		switch tokResp.Error {
		case "authorization_pending":
			continue
		case "slow_down":
			interval += 5 * time.Second
			continue
		case "access_denied":
			return "", nil, errors.New("device authorization denied by user")
		case "expired_token":
			return "", nil, errors.New("device authorization code expired")
		case "":
			continue
		default:
			if tokResp.ErrorDescription != "" {
				return "", nil, errors.New(tokResp.ErrorDescription)
			}
			return "", nil, fmt.Errorf("device login failed: %s", tokResp.Error)
		}
	}
}
