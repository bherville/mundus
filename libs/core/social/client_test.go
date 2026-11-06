package social

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestClient_RegisterAndSearch(t *testing.T) {
	mux := http.NewServeMux()

	mux.HandleFunc("/api/v1/users/register", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		var req map[string]string
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(RegisterProfileResponse{
			User: UserProfile{
				ID:          "user-123",
				Handle:      req["handle"],
				DisplayName: req["display_name"],
				PrivacyMode: req["privacy_mode"],
				CreatedAt:   1234567890,
			},
			Token: "mock-bearer-token-123",
		})
	})

	mux.HandleFunc("/api/v1/users/search", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query().Get("q")
		if q == "" {
			http.Error(w, "missing query", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"users": []UserSearchResult{
				{
					ID:          "user-456",
					Handle:      "bob",
					DisplayName: "Bob Ross",
					PrivacyMode: "public",
					IsFriend:    false,
				},
			},
		})
	})

	mux.HandleFunc("/api/v1/social/share", func(w http.ResponseWriter, r *http.Request) {
		var req ShareRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(SocialNotification{
			ID:                "notif-1",
			SenderID:          "user-123",
			SenderHandle:      "alice",
			SenderDisplayName: "Alice",
			RecipientID:       req.RecipientID,
			Kind:              req.Kind,
			AddonID:           req.AddonID,
			AddonIDs:          req.AddonIDs,
			Message:           req.Message,
			Status:            "unread",
			CreatedAt:         1234567890,
			ExpiresAt:         1234567890 + 30*86400,
		})
	})

	server := httptest.NewServer(mux)
	defer server.Close()

	client := NewClient("")
	client.SetBaseURL(server.URL)

	// 1. Register Profile
	regRes, err := client.RegisterProfile("alice", "Alice", "alice@example.com", "public")
	if err != nil {
		t.Fatalf("RegisterProfile failed: %v", err)
	}
	if regRes.User.Handle != "alice" || regRes.Token != "mock-bearer-token-123" {
		t.Errorf("Unexpected register result: %+v", regRes)
	}

	// 2. Search Users
	results, err := client.SearchUsers("bob")
	if err != nil {
		t.Fatalf("SearchUsers failed: %v", err)
	}
	if len(results) != 1 || results[0].Handle != "bob" {
		t.Errorf("Unexpected search results: %+v", results)
	}

	// 3. Send Share
	notif, err := client.SendShare(ShareRequest{
		RecipientID: "user-456",
		Kind:        "addon",
		AddonID:     "12345",
		Message:     "Check this addon out!",
	})
	if err != nil {
		t.Fatalf("SendShare failed: %v", err)
	}
	if notif.ID != "notif-1" || notif.AddonID != "12345" {
		t.Errorf("Unexpected notification: %+v", notif)
	}

	// 4. Unauthorized callback handling
	var unauthorizedTriggered bool
	client.SetOnUnauthorized(func() {
		unauthorizedTriggered = true
	})

	mux.HandleFunc("/api/v1/users/me", func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, `{"error":"Unauthorized: Invalid token"}`, http.StatusUnauthorized)
	})

	_, err = client.GetMyProfile()
	if err == nil || err != ErrUnauthorized {
		t.Fatalf("Expected ErrUnauthorized, got %v", err)
	}
	if !unauthorizedTriggered {
		t.Errorf("Expected onUnauthorized callback to be called")
	}
}
