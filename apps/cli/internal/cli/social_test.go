package cli

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/social"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestSocialCLI_Commands(t *testing.T) {
	// Setup mock social HTTP server
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")

		switch {
		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/users/register"):
			json.NewEncoder(w).Encode(social.RegisterProfileResponse{
				User: social.UserProfile{
					ID:          "user-1",
					Handle:      "tester",
					DisplayName: "Tester",
					PrivacyMode: "public",
				},
				Token: "test-token-123",
			})

		case r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, "/users/me"):
			json.NewEncoder(w).Encode(social.UserProfile{
				ID:          "user-1",
				Handle:      "tester",
				DisplayName: "Tester",
				PrivacyMode: "public",
			})

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/users/recover/request"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true,"message":"Code sent"}`))

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/users/recover/verify"):
			json.NewEncoder(w).Encode(social.RegisterProfileResponse{
				User: social.UserProfile{
					ID:            "user-recovered",
					Handle:        "recovered_hero",
					DisplayName:   "Recovered Hero",
					Email:         "hero@tamriel.org",
					EmailVerified: true,
					PrivacyMode:   "public",
				},
				Token: "new-recovered-token-123456",
			})

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/users/verify-email/request"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/users/verify-email/confirm"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodGet && strings.Contains(r.URL.Path, "/users/search"):
			json.NewEncoder(w).Encode(map[string]interface{}{
				"users": []social.UserSearchResult{
					{
						ID:          "user-2",
						Handle:      "alice",
						DisplayName: "Alice",
						PrivacyMode: "public",
					},
				},
			})

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/social/share"):
			json.NewEncoder(w).Encode(social.SocialNotification{
				ID:                "notif-1",
				SenderID:          "user-1",
				SenderHandle:      "tester",
				SenderDisplayName: "Tester",
				RecipientID:       "user-2",
				Kind:              "addon",
				AddonID:           "1234",
				Message:           "Check this out!",
				CreatedAt:         1700000000,
			})

		case r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, "/social/notifications"):
			json.NewEncoder(w).Encode(map[string]interface{}{
				"notifications": []social.SocialNotification{
					{
						ID:                "notif-1",
						SenderID:          "user-2",
						SenderHandle:      "alice",
						SenderDisplayName: "Alice",
						RecipientID:       "user-1",
						Kind:              "addon",
						AddonID:           "1234",
						Message:           "Awesome addon",
						Status:            "unread",
						CreatedAt:         1700000000,
					},
				},
			})

		case r.Method == http.MethodDelete && strings.Contains(r.URL.Path, "/social/notifications/"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, "/social/friends"):
			json.NewEncoder(w).Encode(social.FriendsOverview{
				Friends: []social.UserSearchResult{
					{
						ID:          "user-2",
						Handle:      "alice",
						DisplayName: "Alice",
						IsFriend:    true,
					},
				},
				IncomingRequests: []social.FriendRequest{
					{
						UserID:      "user-3",
						Handle:      "bob",
						DisplayName: "Bob",
						CreatedAt:   1700000000,
					},
				},
				OutgoingRequests: []social.FriendRequest{},
				BlockedUsers: []social.UserSearchResult{
					{
						ID:          "user-4",
						Handle:      "spammer",
						DisplayName: "Spammer User",
					},
				},
			})

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/social/friends/request"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/social/friends/respond"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodDelete && strings.Contains(r.URL.Path, "/social/friends/"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/social/blocks"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		case r.Method == http.MethodDelete && strings.Contains(r.URL.Path, "/social/blocks/"):
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"success":true}`))

		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	// Environment setup
	tmpDir, err := os.MkdirTemp("", "cli_social_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("MUNDUS_SOCIAL_URL", server.URL)

	viper.Reset()

	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)
	OutWriter = buf
	ErrWriter = buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()
	OutWriter = buf
	ErrWriter = buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()

	// 1. Test register
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "register", "tester", "--display-name", "Tester"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social register failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Successfully registered @tester") {
		t.Errorf("unexpected register output: %s", buf.String())
	}

	// 2. Test profile
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "profile"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social profile failed: %v", err)
	}
	if !strings.Contains(buf.String(), "@tester") {
		t.Errorf("unexpected profile output: %s", buf.String())
	}

	// 3. Test search
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "search", "alice"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social search failed: %v", err)
	}
	if !strings.Contains(buf.String(), "@alice") {
		t.Errorf("unexpected search output: %s", buf.String())
	}

	// 4. Test share
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "share", "user-2", "1234", "--message", "Check this out!"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social share failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Successfully shared") {
		t.Errorf("unexpected share output: %s", buf.String())
	}

	// 5. Test inbox list
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "inbox"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social inbox failed: %v", err)
	}
	if !strings.Contains(buf.String(), "notif-1") {
		t.Errorf("unexpected inbox output: %s", buf.String())
	}

	// 6. Test inbox delete
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "inbox", "delete", "notif-1"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social inbox delete failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Notification notif-1 deleted") {
		t.Errorf("unexpected inbox delete output: %s", buf.String())
	}

	// 7. Test friends list
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "friends"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social friends failed: %v", err)
	}
	if !strings.Contains(buf.String(), "@alice") || !strings.Contains(buf.String(), "@bob") {
		t.Errorf("unexpected friends output: %s", buf.String())
	}

	// 8. Test friends request
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "friends", "request", "user-2"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social friends request failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Friend request sent to user-2") {
		t.Errorf("unexpected friends request output: %s", buf.String())
	}

	// 9. Test friends accept
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "friends", "accept", "user-3"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social friends accept failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Accepted friend request from user-3") {
		t.Errorf("unexpected friends accept output: %s", buf.String())
	}

	// 10. Test friends decline
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "friends", "decline", "user-3"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social friends decline failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Declined friend request from user-3") {
		t.Errorf("unexpected friends decline output: %s", buf.String())
	}

	// 11. Test friends remove
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "friends", "remove", "user-2"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social friends remove failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Removed friend user-2") {
		t.Errorf("unexpected friends remove output: %s", buf.String())
	}

	// 12. Test blocks list
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "blocks"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social blocks failed: %v", err)
	}
	if !strings.Contains(buf.String(), "@spammer") {
		t.Errorf("unexpected blocks output: %s", buf.String())
	}

	// 13. Test block user
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "block", "user-4"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social block failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Successfully blocked user user-4") {
		t.Errorf("unexpected block output: %s", buf.String())
	}

	// 14. Test unblock user
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "unblock", "user-4"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social unblock failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Successfully unblocked user user-4") {
		t.Errorf("unexpected unblock output: %s", buf.String())
	}

	// 15. Test export recovery key
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "key", "export"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social key export failed: %v", err)
	}
	exportedKey := strings.TrimSpace(buf.String())
	if !strings.HasPrefix(exportedKey, "mundus-key-v1:") {
		t.Errorf("expected key to start with mundus-key-v1:, got: %s", exportedKey)
	}

	// 16. Test import recovery key
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "key", "import", exportedKey})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social key import failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Successfully imported social account @tester") {
		t.Errorf("unexpected key import output: %s", buf.String())
	}

	// 17. Test request recovery code
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "recover", "request", "@recovered_hero"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social recover request failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Recovery code requested") {
		t.Errorf("unexpected recover request output: %s", buf.String())
	}

	// 18. Test verify recovery code
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "recover", "verify", "@recovered_hero", "123456"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social recover verify failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Successfully recovered account @recovered_hero") {
		t.Errorf("unexpected recover verify output: %s", buf.String())
	}

	// 19. Test verify email request, resend, and confirm
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "verify-email", "request"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social verify-email request failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Verification code sent") {
		t.Errorf("unexpected verify-email request output: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"social", "verify-email", "resend"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social verify-email resend failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Verification code resent") {
		t.Errorf("unexpected verify-email resend output: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"social", "verify-email", "confirm", "654321"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("social verify-email confirm failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Email address successfully verified") {
		t.Errorf("unexpected verify-email confirm output: %s", buf.String())
	}
}

func TestSocialCLI_DisabledPrivacy(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "cli_social_disabled_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	viper.Reset()

	// Pre-create config with SocialEnabled: false and a dummy token
	st, err := store.NewLocalStore()
	if err != nil {
		t.Fatal(err)
	}
	cfg, _ := st.GetConfig()
	cfg.SocialEnabled = false
	cfg.SocialToken = "dummy"
	_ = st.SaveConfig(cfg)

	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)
	OutWriter = buf
	ErrWriter = buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()

	buf.Reset()
	rootCmd.SetArgs([]string{"social", "profile"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "service is disabled in privacy settings") {
		t.Errorf("expected disabled message, got: %s", buf.String())
	}

	// Test social logout clears local credentials
	cfg.SocialHandle = "testuser"
	cfg.SocialToken = "dummy-token"
	_ = st.SaveConfig(cfg)
	buf.Reset()
	rootCmd.SetArgs([]string{"social", "logout"})
	_ = rootCmd.Execute()
	cfg, _ = st.GetConfig()
	if cfg.SocialToken != "" || cfg.SocialHandle != "" {
		t.Errorf("expected social credentials cleared after logout")
	}
}
