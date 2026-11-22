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

func TestFeedbackCLI_AttachesAccountTokenOnlyWhenAccountPrivacyEnabled(t *testing.T) {
	var seenAuths []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seenAuths = append(seenAuths, r.Header.Get("Authorization"))
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(feedback.SubmitResponse{
			IssueIID: 302,
			IssueURL: "https://gitlab.com/bherville/apps/mundus/-/issues/302",
			Title:    "[Bug Report] Attributed test",
			SubmittedAs: &feedback.SubmittedAuthor{
				Handle:       "cli_hero",
				GitLabLinked: true,
			},
		})
	}))
	defer srv.Close()

	tmp := t.TempDir()
	t.Setenv("HOME", tmp)
	t.Setenv("USERPROFILE", tmp)
	t.Setenv("XDG_CONFIG_HOME", tmp)
	t.Setenv("MUNDUS_SOCIAL_URL", srv.URL)
	viper.Reset()
	if err := store.InitViper(); err != nil {
		t.Fatalf("InitViper failed: %v", err)
	}

	ls, err := store.NewLocalStore()
	if err != nil {
		t.Fatalf("NewLocalStore: %v", err)
	}
	if err := ls.SaveConfig(store.Config{
		SetupComplete:        true,
		FeedbackEnabled:      true,
		MundusAccountEnabled: true,
		AccountSessionToken:  "cli-fb-tok",
	}); err != nil {
		t.Fatalf("SaveConfig: %v", err)
	}

	var outBuf, errBuf bytes.Buffer
	origOut, origErr := OutWriter, ErrWriter
	OutWriter = &outBuf
	ErrWriter = &errBuf
	defer func() {
		OutWriter = origOut
		ErrWriter = origErr
	}()

	rootCmd.SetArgs([]string{
		"feedback", "submit",
		"--category", "bug",
		"--title", "Attributed feedback test",
		"--description", "Should include Bearer token when account privacy is enabled.",
	})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("execute failed: %v", err)
	}
	if errBuf.String() != "" {
		t.Fatalf("unexpected stderr: %s", errBuf.String())
	}
	if !strings.Contains(outBuf.String(), "@cli_hero (GitLab linked)") {
		t.Errorf("expected @cli_hero (GitLab linked) in output, got:\n%s", outBuf.String())
	}

	// Disable mundus_account privacy toggle -> token must NOT be sent
	cfg, _ := ls.GetConfig()
	cfg.MundusAccountEnabled = false
	_ = ls.SaveConfig(cfg)

	outBuf.Reset()
	errBuf.Reset()
	rootCmd.SetArgs([]string{
		"feedback", "submit",
		"--category", "bug",
		"--title", "Unattributed feedback test",
		"--description", "Should omit Bearer token when account privacy is disabled.",
	})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("execute failed: %v", err)
	}
	if errBuf.String() != "" {
		t.Fatalf("unexpected stderr: %s", errBuf.String())
	}
	if len(seenAuths) != 2 || seenAuths[0] != "Bearer cli-fb-tok" || seenAuths[1] != "" {
		t.Errorf("unexpected Authorization headers sent: %#v", seenAuths)
	}
}
