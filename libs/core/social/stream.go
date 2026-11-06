package social

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/buildconfig"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

// StreamManager maintains a persistent SSE stream connection to the social notification endpoint.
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
		err := sm.connectAndStream(ctx, baseURL, token, onEvent)
		if err != nil {
			logger.Debugf("Social stream disconnected: %v. Reconnecting in %v...", err, backoff)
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

func (sm *StreamManager) connectAndStream(ctx context.Context, baseURL, token string, onEvent func(StreamEvent)) error {
	var fullURL string
	rel := "api/social/notifications/stream"
	if strings.HasSuffix(baseURL, "/api") {
		fullURL = fmt.Sprintf("%s/social/notifications/stream", baseURL)
	} else {
		fullURL = fmt.Sprintf("%s/%s", baseURL, rel)
	}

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
