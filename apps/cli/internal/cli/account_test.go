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
	"gitlab.com/bherville/mundus/libs/core/account"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestAccountCLI_StatusLinkUnlinkLogoutAndOptOut(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/api/v1/account/session":
			_ = json.NewEncoder(w).Encode(account.AccountSession{
				UserID:      "u-1",
				AuthUserID:  "ba-1",
				Handle:      "cli_warden",
				DisplayName: "CLI Warden",
				Email:       "warden@example.com",
				AuthMethod:  "better_auth",
				LinkedProviders: []account.LinkedProvider{
					{Provider: "google", AccountID: "g-1"},
					{Provider: "gitlab", AccountID: "gl-1"},
				},
			})
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/account/link-legacy":
			_ = json.NewEncoder(w).Encode(account.LinkLegacyResponse{
				Success:     true,
				UserID:      "u-legacy",
				Handle:      "legacy_warden",
				DisplayName: "Legacy Warden",
			})
		case r.Method == http.MethodDelete && r.URL.Path == "/api/v1/account/identities/gitlab":
			_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": true, "unlinked": "gitlab"})
		case r.Method == http.MethodPost && r.URL.Path == "/api/auth/sign-out":
			w.WriteHeader(http.StatusOK)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer server.Close()

	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("MUNDUS_ACCOUNT_URL", server.URL)
	viper.Reset()

	// Seed config with Mundus Account disabled -> opt-out blocks
	st, err := store.NewLocalStore()
	if err != nil {
		t.Fatal(err)
	}
	if err := st.SaveConfig(store.Config{
		MundusAccountEnabled: false,
		AccountSessionToken:  "cli-sess-tok",
		SocialToken:          "legacy-tok",
	}); err != nil {
		t.Fatal(err)
	}

	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)
	OutWriter = buf
	ErrWriter = buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()

	// 1. Privacy opt-out blocks status
	buf.Reset()
	rootCmd.SetArgs([]string{"account", "status"})
	_ = rootCmd.Execute()
	if !strings.Contains(buf.String(), "opted out") && !strings.Contains(buf.String(), "disabled") {
		t.Errorf("expected privacy opt-out error when mundus_account disabled, got: %s", buf.String())
	}

	// 2. Enable privacy toggle -> status succeeds
	cfg, _ := st.GetConfig()
	cfg.MundusAccountEnabled = true
	_ = st.SaveConfig(cfg)

	buf.Reset()
	rootCmd.SetArgs([]string{"account", "status"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("account status failed: %v", err)
	}
	if !strings.Contains(buf.String(), "@cli_warden") || !strings.Contains(buf.String(), "google, gitlab") {
		t.Errorf("unexpected account status output: %s", buf.String())
	}

	// 3. Link legacy handle
	buf.Reset()
	rootCmd.SetArgs([]string{"account", "link-handle"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("account link-handle failed: %v", err)
	}
	if !strings.Contains(buf.String(), "@legacy_warden") {
		t.Errorf("expected @legacy_warden in output, got: %s", buf.String())
	}

	// 4. Unlink gitlab provider
	buf.Reset()
	rootCmd.SetArgs([]string{"account", "unlink", "gitlab"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("account unlink failed: %v", err)
	}
	if !strings.Contains(buf.String(), "gitlab") {
		t.Errorf("expected gitlab in unlink output, got: %s", buf.String())
	}

	// 5. Logout clears token
	buf.Reset()
	rootCmd.SetArgs([]string{"account", "logout"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("account logout failed: %v", err)
	}
	after, _ := st.GetConfig()
	if after.AccountSessionToken != "" {
		t.Errorf("expected AccountSessionToken cleared after logout, got %q", after.AccountSessionToken)
	}
}

func TestAccountPrefsCLI(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/account/preferences" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		if r.Header.Get("Authorization") != "Bearer acc-tok-prefs" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		switch r.Method {
		case http.MethodGet:
			_ = json.NewEncoder(w).Encode(account.AccountPreferences{
				Timezone:   "UTC",
				TimeFormat: "12h",
			})
		case http.MethodPatch:
			var patch account.AccountPreferencesPatch
			_ = json.NewDecoder(r.Body).Decode(&patch)
			_ = json.NewEncoder(w).Encode(account.AccountPreferences{
				Timezone:   patch.Timezone,
				TimeFormat: patch.TimeFormat,
			})
		}
	}))
	defer ts.Close()

	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("MUNDUS_ACCOUNT_URL", ts.URL)
	viper.Reset()

	st, err := store.NewLocalStore()
	if err != nil {
		t.Fatal(err)
	}
	if err := st.SaveConfig(store.Config{
		MundusAccountEnabled: true,
		AccountSessionToken:  "acc-tok-prefs",
	}); err != nil {
		t.Fatal(err)
	}

	var buf bytes.Buffer
	rootCmd.SetOut(&buf)
	rootCmd.SetErr(&buf)
	OutWriter = &buf
	ErrWriter = &buf
	defer func() {
		OutWriter = os.Stdout
		ErrWriter = os.Stderr
	}()

	rootCmd.SetArgs([]string{"account", "prefs", "get"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("account prefs get failed: %v", err)
	}
	if !strings.Contains(buf.String(), "UTC") || !strings.Contains(buf.String(), "12h") {
		t.Errorf("unexpected prefs get output: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"account", "prefs", "set", "--timezone", "America/Chicago", "--time-format", "24h"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("account prefs set failed: %v", err)
	}
	if !strings.Contains(buf.String(), "America/Chicago") || !strings.Contains(buf.String(), "24h") {
		t.Errorf("unexpected prefs set output: %s", buf.String())
	}
}
