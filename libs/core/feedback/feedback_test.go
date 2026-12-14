package feedback

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

type mockChecker struct {
	enabled bool
}

func (m mockChecker) IsServiceEnabled(id privacy.ServiceID) bool {
	if id == privacy.ServiceFeedback {
		return m.enabled
	}
	return true
}

func TestBuildPreview_IncludesVersionDateTimeAndPlatform(t *testing.T) {
	fixedTime := time.Date(2026, 11, 19, 20, 45, 0, 0, time.UTC)
	req := TicketRequest{
		Category:           CategoryBug,
		Title:              "Companion scan fails on reload",
		Description:        "Opening the companion tab after reloadui does not refresh gear.",
		StepsToReproduce:   "1. Launch ESO\n2. Click Companion tab",
		ExpectedBehavior:   "Companion gear updates immediately.",
		IncludeVersionInfo: true,
		IncludeSystemInfo:  true,
		IncludeDiagnostics: false,
	}

	preview := BuildPreview(req, "0.65.3", fixedTime)

	if preview.AppVersion != "v0.65.3" {
		t.Fatalf("expected AppVersion v0.65.3, got %q", preview.AppVersion)
	}
	if preview.SubmittedAtISO != "2026-11-19T20:45:00Z" {
		t.Fatalf("expected UTC ISO timestamp, got %q", preview.SubmittedAtISO)
	}
	if !strings.Contains(preview.FormattedMarkdown, "**Mundus Version**: `v0.65.3`") {
		t.Errorf("expected version in markdown, got:\n%s", preview.FormattedMarkdown)
	}
	if !strings.Contains(preview.FormattedMarkdown, "**Date & Time (UTC)**: `2026-11-19T20:45:00Z`") {
		t.Errorf("expected UTC timestamp in markdown, got:\n%s", preview.FormattedMarkdown)
	}
	if !strings.Contains(preview.FormattedMarkdown, "**Platform**: `") {
		t.Errorf("expected platform in markdown, got:\n%s", preview.FormattedMarkdown)
	}
	if !strings.HasPrefix(preview.GitLabNewIssueURL, DefaultGitHubNewIssueBaseURL) {
		t.Errorf("expected GitHub new issue URL, got %q", preview.GitLabNewIssueURL)
	}
	if !strings.Contains(preview.GitLabNewIssueURL, "title=") || !strings.Contains(preview.GitLabNewIssueURL, "body=") {
		t.Errorf("expected title and body query params in URL, got %q", preview.GitLabNewIssueURL)
	}
	if len(preview.CapturedFields) != 5 {
		t.Errorf("expected 5 captured field disclosures, got %d", len(preview.CapturedFields))
	}
}

func TestBuildPreview_ExcludesLocalInfoWhenOptedOut(t *testing.T) {
	fixedTime := time.Date(2026, 11, 19, 20, 45, 0, 0, time.UTC)
	req := TicketRequest{
		Category:           CategorySuggestion,
		Title:              "Add dark gold theme variant",
		Description:        "Would love a higher contrast gold accent option in settings.",
		IncludeVersionInfo: false,
		IncludeSystemInfo:  false,
		IncludeDiagnostics: false,
		AppVersion:         "v0.65.3",
		OS:                 "linux",
		Arch:               "amd64",
		OSVersion:          "Fedora Linux 41",
		CPUModel:           "AMD Ryzen 9",
		CPUCores:           16,
		MemoryGB:           "32.0 GB",
		Display:            "2560x1440 (1x)",
		Diagnostics: &DiagnosticsSummary{
			TotalInstalled: 12,
		},
	}

	preview := BuildPreview(req, "0.65.3", fixedTime)

	if preview.AppVersion != "" || preview.SubmittedAtISO != "" || preview.SubmittedAtLocal != "" {
		t.Errorf("expected version/timestamp cleared when IncludeVersionInfo=false, got %+v", preview)
	}
	if preview.OS != "" || preview.Arch != "" || preview.OSVersion != "" || preview.CPUModel != "" || preview.CPUCores != 0 || preview.MemoryGB != "" || preview.Display != "" {
		t.Errorf("expected all OS/hardware fields cleared when IncludeSystemInfo=false, got %+v", preview)
	}
	if strings.Contains(preview.FormattedMarkdown, "v0.65.3") {
		t.Errorf("markdown should not contain version when opted out:\n%s", preview.FormattedMarkdown)
	}
	if strings.Contains(preview.FormattedMarkdown, "linux/amd64") || strings.Contains(preview.FormattedMarkdown, "AMD Ryzen") {
		t.Errorf("markdown should not contain OS/hardware when opted out:\n%s", preview.FormattedMarkdown)
	}
	if !strings.Contains(preview.FormattedMarkdown, "Omitted by user privacy preference") {
		t.Errorf("expected explicit omission notice in markdown:\n%s", preview.FormattedMarkdown)
	}
	for _, field := range preview.CapturedFields {
		if field.Included {
			t.Errorf("expected disclosure field %s to be marked Included=false", field.Key)
		}
	}
}

func TestSummarizeDiagnostics_RedactsHomePaths(t *testing.T) {
	bundle := &domain.DiagnosticsBundle{
		SystemInfo: domain.DiagnosticSystemInfo{
			TotalInstalled: 15,
			TotalEnabled:   10,
		},
		TotalScore: 120,
		ErrorLogs: []domain.ErrorLogEntry{
			{
				SuspectedAddon: "MyAddon",
				Count:          3,
				Message:        `bad argument in /home/alice/Documents/ESO/MyAddon.lua and C:\Users\Alice\SavedVariables\Test.lua`,
			},
		},
	}

	summary := SummarizeDiagnostics(bundle)
	if summary == nil || len(summary.RecentErrors) != 1 {
		t.Fatalf("expected 1 summarized error, got %+v", summary)
	}
	if strings.Contains(summary.RecentErrors[0], "alice") || strings.Contains(summary.RecentErrors[0], "Alice") {
		t.Errorf("expected user path PII to be redacted, got %q", summary.RecentErrors[0])
	}
	if !strings.Contains(summary.RecentErrors[0], "/home/<user>") || !strings.Contains(summary.RecentErrors[0], `C:\Users\<user>`) {
		t.Errorf("expected redacted placeholders, got %q", summary.RecentErrors[0])
	}
}

func TestClientSubmit_RespectsPrivacyGuardAndStripsOptedOutMetadata(t *testing.T) {
	var received TicketRequest
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/feedback" {
			t.Fatalf("unexpected path: %s", r.URL.Path)
		}
		if err := json.NewDecoder(r.Body).Decode(&received); err != nil {
			t.Fatalf("failed to decode request: %v", err)
		}
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(SubmitResponse{
			IssueIID: 42,
			IssueURL: "https://github.com/bherville/mundus/issues/42",
			Title:    "[Bug Report] Test issue",
		})
	}))
	defer server.Close()

	client := NewClient()
	client.SetBaseURL(server.URL)

	// 1. Blocked when privacy service is disabled
	client.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, mockChecker{enabled: false}, privacy.ServiceFeedback))
	_, err := client.Submit(context.Background(), TicketRequest{
		Category:    CategoryBug,
		Title:       "Test bug title",
		Description: "Detailed bug description with enough length.",
	})
	if !errors.Is(err, privacy.ErrServiceOptedOut) {
		t.Fatalf("expected ErrServiceOptedOut when feedback service is disabled, got %v", err)
	}

	// 2. Succeeds when enabled, and omits local system/version info when flags are false
	client.SetTransport(privacy.NewGuardedTransport(http.DefaultTransport, mockChecker{enabled: true}, privacy.ServiceFeedback))
	resp, err := client.Submit(context.Background(), TicketRequest{
		Category:           CategoryIssue,
		Title:              "Need help configuring backups",
		Description:        "Detailed issue description submitted without local system info.",
		IncludeVersionInfo: false,
		IncludeSystemInfo:  false,
		IncludeDiagnostics: false,
		AppVersion:         "v0.65.3",
		OS:                 "linux",
		Arch:               "amd64",
	})
	if err != nil {
		t.Fatalf("unexpected submit error: %v", err)
	}
	if resp.IssueIID != 42 {
		t.Errorf("expected IssueIID 42, got %d", resp.IssueIID)
	}
	if received.AppVersion != "" || received.OS != "" || received.Arch != "" || received.CPUModel != "" || received.CPUCores != 0 || received.MemoryGB != "" || received.Display != "" || received.Diagnostics != nil {
		t.Errorf("expected opted-out local fields to be stripped before network send, got %+v", received)
	}
}

func TestDetectHardwareInfo_PopulatesCPUAndPlatform(t *testing.T) {
	hw := DetectHardwareInfo()
	if hw.OS == "" || hw.Arch == "" || hw.CPUCores <= 0 {
		t.Fatalf("expected non-empty OS, Arch, and CPUCores > 0, got %+v", hw)
	}
	summary := hw.FormatSummary()
	if !strings.Contains(summary, hw.OS) || !strings.Contains(summary, "cores") {
		t.Errorf("expected hardware summary to include OS and cores, got %q", summary)
	}
}

func TestClient_SubmitWithAuthTokenParsesSubmittedAs(t *testing.T) {
	var authHeader string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader = r.Header.Get("Authorization")
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(SubmitResponse{
			IssueIID: 77,
			IssueURL: "https://github.com/bherville/mundus/issues/77",
			Title:    "[Bug Report] Test",
			SubmittedAs: &SubmittedAuthor{
				Handle:       "vestige",
				GitLabLinked: true,
			},
		})
	}))
	defer srv.Close()

	c := NewClient()
	c.SetBaseURL(srv.URL)
	c.SetAuthToken("sess-tok-77")

	resp, err := c.Submit(context.Background(), TicketRequest{
		Category:    CategoryBug,
		Title:       "Test attributed feedback",
		Description: "Detailed description of the feedback ticket.",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if authHeader != "Bearer sess-tok-77" {
		t.Errorf("expected Bearer sess-tok-77, got %q", authHeader)
	}
	if resp.SubmittedAs == nil || resp.SubmittedAs.Handle != "vestige" || !resp.SubmittedAs.GitLabLinked {
		t.Errorf("unexpected SubmittedAs: %+v", resp.SubmittedAs)
	}
}
