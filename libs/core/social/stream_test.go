package social

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestStreamManager_WebSocketWithAck(t *testing.T) {
	upgrader := websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool { return true },
	}

	ackReceived := make(chan string, 1)

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer test-token" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			t.Errorf("upgrade error: %v", err)
			return
		}
		defer conn.Close()

		// Send an event with an ID
		event := StreamEvent{
			ID:        "evt-12345",
			Type:      "friend:request",
			Timestamp: time.Now().UnixMilli(),
		}
		eventBytes, _ := json.Marshal(event)
		if err := conn.WriteMessage(websocket.TextMessage, eventBytes); err != nil {
			t.Errorf("write error: %v", err)
			return
		}

		// Read response from client (expecting ACK)
		for {
			_, msg, err := conn.ReadMessage()
			if err != nil {
				return
			}
			var ack struct {
				Type string `json:"type"`
				ID   string `json:"id"`
			}
			if err := json.Unmarshal(msg, &ack); err == nil && ack.Type == "ack" {
				ackReceived <- ack.ID
				return
			}
		}
	}))
	defer server.Close()

	eventReceived := make(chan StreamEvent, 1)
	sm := NewStreamManager("test-token", func(ev StreamEvent) {
		eventReceived <- ev
	})
	sm.SetBaseURL(server.URL)

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	go sm.connectAndStreamWS(ctx, server.URL, "test-token", func(ev StreamEvent) {
		eventReceived <- ev
	})

	select {
	case ev := <-eventReceived:
		if ev.ID != "evt-12345" || ev.Type != "friend:request" {
			t.Errorf("unexpected event received: %+v", ev)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for event on client")
	}

	select {
	case ackID := <-ackReceived:
		if ackID != "evt-12345" {
			t.Errorf("unexpected ack ID received: %s", ackID)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for ACK on server")
	}
}

func TestStreamManager_SSEFallback(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)
		w.(http.Flusher).Flush()

		event := StreamEvent{
			ID:   "evt-sse-1",
			Type: "share:received",
		}
		eventBytes, _ := json.Marshal(event)
		w.Write([]byte("data: " + string(eventBytes) + "\n\n"))
		w.(http.Flusher).Flush()
	}))
	defer server.Close()

	eventReceived := make(chan StreamEvent, 1)
	sm := NewStreamManager("test-token", func(ev StreamEvent) {
		eventReceived <- ev
	})

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	go sm.connectAndStreamSSE(ctx, server.URL, "test-token", func(ev StreamEvent) {
		eventReceived <- ev
	})

	select {
	case ev := <-eventReceived:
		if ev.ID != "evt-sse-1" || ev.Type != "share:received" {
			t.Errorf("unexpected SSE event: %+v", ev)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for SSE event")
	}
}
