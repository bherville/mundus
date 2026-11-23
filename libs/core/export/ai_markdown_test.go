package export

import (
	"strings"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

func TestAIMarkdownExporter_Metadata(t *testing.T) {
	exporter := &AIMarkdownExporter{}
	if exporter.Format() != FormatMarkdown {
		t.Errorf("expected format %q, got %q", FormatMarkdown, exporter.Format())
	}
	if exporter.Extension() != "*.md" {
		t.Errorf("expected extension *.md, got %q", exporter.Extension())
	}
	if exporter.DisplayName() != "AI Summary Markdown (*.md)" {
		t.Errorf("expected display name AI Summary Markdown (*.md), got %q", exporter.DisplayName())
	}
}

func TestAIMarkdownExporter_EmptyAddons(t *testing.T) {
	fixedTime := time.Date(2026, 11, 23, 15, 30, 0, 0, time.UTC)
	exporter := &AIMarkdownExporter{now: func() time.Time { return fixedTime }}

	data, err := exporter.Export(nil)
	if err != nil {
		t.Fatalf("Export failed: %v", err)
	}
	md := string(data)

	if !strings.Contains(md, "# Mundus Installed Addons — AI Summary") {
		t.Errorf("missing title in markdown:\n%s", md)
	}
	if !strings.Contains(md, "*Exported at: 2026-11-23T15:30:00Z*") {
		t.Errorf("missing timestamp in markdown:\n%s", md)
	}
	if !strings.Contains(md, "**Total Installed**: 0") {
		t.Errorf("missing total count in markdown:\n%s", md)
	}
	if !strings.Contains(md, "No addons are currently installed.") {
		t.Errorf("missing empty state message in markdown:\n%s", md)
	}
}

func TestAIMarkdownExporter_CompactSummarySanitizationAndSorting(t *testing.T) {
	fixedTime := time.Date(2026, 11, 23, 15, 30, 0, 0, time.UTC)
	exporter := &AIMarkdownExporter{now: func() time.Time { return fixedTime }}

	addons := []domain.Addon{
		{
			Metadata: domain.AddonMetadata{
				ID:           "44",
				ProviderName: "esoui",
				Name:         "|cFFAA00Zeta|r | Tool\nPro",
				Author:       "Alice`Dev | Team",
				Version:      "2.1.0",
				Category:     "Combat",
				Description:  "SECRET_LONG_DESCRIPTION_SHOULD_BE_OMITTED",
				ChangeLog:    "SECRET_LONG_CHANGELOG_ENTRY_12345",
				ChangeLogURL: "https://example.com/changelog",
				DownloadURL:  "https://example.com/download.zip",
				URL:          "https://example.com/addon",
				Dependencies: []string{"LibMediaProvider-1.0", "MissingRequiredLib"},
				StructuredDeps: []domain.AddonDependency{
					{Name: "LibMediaProvider-1.0", Optional: false},
					{Name: "MissingRequiredLib", Optional: false},
					{Name: "MissingOptionalLib", Optional: true},
				},
				Ignored: true,
			},
			Status:        domain.StatusUpdateReady,
			InstalledPath: `C:\Users\SecretUser\Documents\Elder Scrolls Online\live\AddOns\ZetaTool`,
			IsEnabled:     true,
			Tags:          []string{"essential", "role:dps"},
		},
		{
			Metadata: domain.AddonMetadata{
				Name:         "Alpha Unmanaged",
				Dependencies: []string{},
			},
			Status:        domain.StatusUnmanaged,
			InstalledPath: "/home/secretuser/ESO/AddOns/AlphaUnmanaged/",
			IsEnabled:     false,
		},
		{
			Metadata: domain.AddonMetadata{
				ID:           "mundus:lib-media",
				ProviderName: "mundus",
				Name:         "LibMediaProvider",
				Author:       "LibAuthor",
				Version:      "1.0",
				Category:     "Libraries",
				HasConflict:  true,
			},
			Status:        domain.StatusInstalled,
			InstalledPath: "/home/secretuser/ESO/AddOns/LibMediaProvider",
			IsEnabled:     true,
			IsLibrary:     true,
		},
	}

	data, err := exporter.Export(addons)
	if err != nil {
		t.Fatalf("Export failed: %v", err)
	}
	md := string(data)

	// Verify strict omissions of verbose fields and local OS paths
	forbidden := []string{
		"SECRET_LONG_DESCRIPTION_SHOULD_BE_OMITTED",
		"SECRET_LONG_CHANGELOG_ENTRY_12345",
		"https://example.com/changelog",
		"https://example.com/download.zip",
		"https://example.com/addon",
		"SecretUser",
		"secretuser",
		`C:\Users`,
		"/home/",
		"|cFFAA00",
		"|r",
	}
	for _, f := range forbidden {
		if strings.Contains(md, f) {
			t.Errorf("markdown should not contain %q, got:\n%s", f, md)
		}
	}

	// Verify overview counts
	if !strings.Contains(md, "**Total Installed**: 3 (2 enabled, 1 disabled)") {
		t.Errorf("unexpected total/enabled summary:\n%s", md)
	}
	if !strings.Contains(md, "**Breakdown**: 2 addons, 1 libraries") {
		t.Errorf("unexpected breakdown summary:\n%s", md)
	}
	if !strings.Contains(md, "**Status**: 2 managed, 1 update ready, 1 unmanaged, 1 conflicts, 1 ignored") {
		t.Errorf("unexpected status summary:\n%s", md)
	}

	// Verify Attention Needed highlights issues accurately
	if !strings.Contains(md, "**Conflicts (1)**: LibMediaProvider") {
		t.Errorf("expected conflict highlight in Attention Needed:\n%s", md)
	}
	if !strings.Contains(md, "**Unmanaged (1)**: Alpha Unmanaged (`AlphaUnmanaged`)") {
		t.Errorf("expected unmanaged highlight in Attention Needed:\n%s", md)
	}
	if !strings.Contains(md, "**Updates Ready (1)**: Zeta \\| Tool Pro (`ZetaTool`)") {
		// Note: Attention Needed uses inline escaping (no pipe escaping outside table cells)
		if !strings.Contains(md, "**Updates Ready (1)**: Zeta | Tool Pro (`ZetaTool`)") {
			t.Errorf("expected update ready highlight in Attention Needed:\n%s", md)
		}
	}
	if !strings.Contains(md, "**Ignored Updates (1)**: Zeta | Tool Pro (`ZetaTool`)") {
		t.Errorf("expected ignored highlight in Attention Needed:\n%s", md)
	}
	// LibMediaProvider-1.0 should be satisfied by LibMediaProvider, and MissingOptionalLib should NOT be flagged
	if !strings.Contains(md, "**Missing Required Dependencies (1)**: Zeta | Tool Pro (`ZetaTool`) (missing: MissingRequiredLib)") {
		t.Errorf("unexpected missing required dependencies line:\n%s", md)
	}

	// Verify Addons vs Libraries split and deterministic ordering (Alpha Unmanaged before Zeta Tool)
	if !strings.Contains(md, "## Addons (2)") || !strings.Contains(md, "## Libraries (1)") {
		t.Errorf("expected split Addons and Libraries sections:\n%s", md)
	}
	alphaIdx := strings.Index(md, "| Alpha Unmanaged |")
	zetaIdx := strings.Index(md, `| Zeta \| Tool Pro |`)
	if alphaIdx == -1 || zetaIdx == -1 || alphaIdx > zetaIdx {
		t.Errorf("expected Alpha Unmanaged to sort before Zeta Tool:\n%s", md)
	}

	// Verify escaping, tags, source/id deduplication, and optional dep label
	if !strings.Contains(md, `Alice\`+"`"+`Dev \| Team`) {
		t.Errorf("expected escaped backtick and pipe in author cell:\n%s", md)
	}
	if !strings.Contains(md, "esoui:44") {
		t.Errorf("expected esoui:44 source/id:\n%s", md)
	}
	if !strings.Contains(md, "| `LibMediaProvider` |") || !strings.Contains(md, "| mundus:lib-media |") {
		t.Errorf("expected deduplicated mundus:lib-media source/id and basename folder:\n%s", md)
	}
	if !strings.Contains(md, "essential, role:dps") {
		t.Errorf("expected tags in table:\n%s", md)
	}
	if !strings.Contains(md, "MissingOptionalLib (opt)") {
		t.Errorf("expected optional dependency marker in table:\n%s", md)
	}
}
