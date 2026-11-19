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
	"gitlab.com/bherville/mundus/libs/core/feedback"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestFeedbackCLI_CategoriesPreviewAndSubmit(t *testing.T) {
	var received feedback.TicketRequest
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasSuffix(r.URL.Path, "/api/v1/feedback") {
			http.NotFound(w, r)
			return
		}
		if err := json.NewDecoder(r.Body).Decode(&received); err != nil {
			t.Fatalf("failed to decode payload: %v", err)
		}
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(feedback.SubmitResponse{
			IssueIID: 301,
			IssueURL: "https://gitlab.com/bherville/apps/mundus/-/issues/301",
			Title:    "[Bug Report] CLI feedback test",
		})
	}))
	defer server.Close()

	origURL := os.Getenv("MUNDUS_SOCIAL_URL")
	os.Setenv("MUNDUS_SOCIAL_URL", server.URL)
	defer os.Setenv("MUNDUS_SOCIAL_URL", origURL)

	tmpHome := t.TempDir()
	origHome := os.Getenv("HOME")
	origXDG := os.Getenv("XDG_CONFIG_HOME")
	os.Setenv("HOME", tmpHome)
	os.Setenv("XDG_CONFIG_HOME", tmpHome)
	defer func() {
		os.Setenv("HOME", origHome)
		os.Setenv("XDG_CONFIG_HOME", origXDG)
	}()

	viper.Reset()
	if err := store.InitViper(); err != nil {
		t.Fatalf("InitViper failed: %v", err)
	}
	ls, err := store.NewLocalStore()
	if err != nil {
		t.Fatalf("NewLocalStore failed: %v", err)
	}
	if err := ls.SaveConfig(store.Config{
		SetupComplete:        true,
		FeedbackEnabled:      true,
		FeedbackMetadataMode: "standard",
	}); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	origOut := OutWriter
	origErr := ErrWriter
	defer func() {
		OutWriter = origOut
		ErrWriter = origErr
	}()

	runCLI := func(args ...string) (string, string) {
		var outBuf, errBuf bytes.Buffer
		OutWriter = &outBuf
		ErrWriter = &errBuf
		// Reset flags between invocations
		fbNoSystemInfo = false
		fbNoVersionInfo = false
		fbIncludeDiagnostics = false
		fbOpenURL = false
		rootCmd.SetArgs(args)
		_ = rootCmd.Execute()
		return outBuf.String(), errBuf.String()
	}

	// 1. Categories command
	out, errOut := runCLI("feedback", "categories", "-o", "table")
	if errOut != "" {
		t.Fatalf("unexpected stderr on categories: %s", errOut)
	}
	if !strings.Contains(out, "Bug Report") || !strings.Contains(out, "Feature Suggestion") {
		t.Errorf("expected feedback categories in output, got:\n%s", out)
	}

	// 2. Preview with --no-system-info
	out, errOut = runCLI(
		"feedback", "preview",
		"--category", "suggestion",
		"--title", "Add feedback command",
		"--description", "Testing CLI preview with system info excluded.",
		"--no-system-info",
	)
	if errOut != "" {
		t.Fatalf("unexpected stderr on preview: %s", errOut)
	}
	if !strings.Contains(out, "NOT CAPTURED") || !strings.Contains(out, "INCLUDED") {
		t.Errorf("expected Captured Information Disclosure table in preview output, got:\n%s", out)
	}

	// 3. Submit with --no-system-info and --no-version-info
	out, errOut = runCLI(
		"feedback", "submit",
		"--category", "bug",
		"--title", "CLI feedback test",
		"--description", "Detailed description submitted without local metadata.",
		"--no-system-info",
		"--no-version-info",
	)
	if errOut != "" {
		t.Fatalf("unexpected stderr on submit: %s", errOut)
	}
	if !strings.Contains(out, "#301") {
		t.Errorf("expected issue #301 in submit output, got:\n%s", out)
	}
	if received.AppVersion != "" || received.OS != "" || received.Arch != "" {
		t.Errorf("expected local info omitted when --no-system-info and --no-version-info passed, got %+v", received)
	}

	// 4. Privacy opt-out blocks submit
	cfg, _ := ls.GetConfig()
	cfg.FeedbackEnabled = false
	_ = ls.SaveConfig(cfg)

	_, errOut = runCLI(
		"feedback", "submit",
		"--category", "bug",
		"--title", "Should be blocked",
		"--description", "Should fail when feedback_enabled is false.",
	)
	if !strings.Contains(errOut, "disabled in privacy settings") {
		t.Errorf("expected privacy opt-out error in stderr, got: %q", errOut)
	}
}
