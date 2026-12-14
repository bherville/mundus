package feedback

import (
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

const (
	DefaultGitHubNewIssueBaseURL = "https://github.com/bherville/mundus/issues/new"
	DefaultGitLabNewIssueBaseURL = DefaultGitHubNewIssueBaseURL
)

var (
	unixHomePathRegex    = regexp.MustCompile(`/(?:home|Users)/[^/\s"']+`)
	windowsUserPathRegex = regexp.MustCompile(`(?i)[A-Z]:\\Users\\[^\\\s"']+`)
)

// Categories returns the canonical list of feedback dropdown options.
func Categories() []CategoryOption {
	return []CategoryOption{
		{
			ID:          CategoryBug,
			Label:       "Bug Report",
			Description: "Something in Mundus is broken, crashing, or behaving unexpectedly.",
			GitLabLabel: "bug",
		},
		{
			ID:          CategoryIssue,
			Label:       "Issue / Troubleshooting",
			Description: "Need help with addon setup, scopes, backups, or configuration.",
			GitLabLabel: "support",
		},
		{
			ID:          CategorySuggestion,
			Label:       "Feature Suggestion",
			Description: "Propose a new capability, integration, or workflow addition.",
			GitLabLabel: "feature",
		},
		{
			ID:          CategoryUIUX,
			Label:       "UI / UX Improvement",
			Description: "Visual polish, layout, readability, accessibility, or usability feedback.",
			GitLabLabel: "enhancement",
		},
		{
			ID:          CategoryOther,
			Label:       "Other Feedback",
			Description: "General comments, documentation feedback, or questions.",
			GitLabLabel: "user-feedback",
		},
	}
}

// GetCategory returns the CategoryOption for the given Category ID, defaulting to CategoryOther if unknown.
func GetCategory(cat Category) (CategoryOption, bool) {
	for _, opt := range Categories() {
		if opt.ID == cat {
			return opt, true
		}
	}
	return CategoryOption{}, false
}

// IsValidCategory reports whether cat is a recognized feedback category.
func IsValidCategory(cat Category) bool {
	_, ok := GetCategory(cat)
	return ok
}

// NormalizeVersion ensures Mundus version strings have a consistent v-prefix unless "dev" or "unknown".
func NormalizeVersion(v string) string {
	v = strings.TrimSpace(v)
	if v == "" {
		return "unknown"
	}
	if v == "dev" || v == "unknown" {
		return v
	}
	if !strings.HasPrefix(v, "v") && !strings.HasPrefix(v, "V") {
		return "v" + v
	}
	return "v" + strings.TrimPrefix(strings.TrimPrefix(v, "v"), "V")
}

// MetadataFlagsForMode resolves default per-ticket inclusion booleans from the configured privacy mode.
func MetadataFlagsForMode(mode string) (includeVersionInfo bool, includeSystemInfo bool, includeDiagnostics bool) {
	switch mode {
	case "none":
		return false, false, false
	case "version_only":
		return true, false, false
	default: // "standard"
		return true, true, false
	}
}

// RedactPathPII replaces OS user home directories in diagnostic strings with placeholders.
func RedactPathPII(input string) string {
	out := unixHomePathRegex.ReplaceAllString(input, "/home/<user>")
	out = windowsUserPathRegex.ReplaceAllString(out, `C:\Users\<user>`)
	return out
}

// SummarizeDiagnostics creates a redacted DiagnosticsSummary from a full DiagnosticsBundle.
func SummarizeDiagnostics(bundle *domain.DiagnosticsBundle) *DiagnosticsSummary {
	if bundle == nil {
		return nil
	}
	summary := &DiagnosticsSummary{
		TotalInstalled:     bundle.SystemInfo.TotalInstalled,
		TotalEnabled:       bundle.SystemInfo.TotalEnabled,
		TotalImpactScore:   bundle.TotalScore,
		ErrorLogCount:      len(bundle.ErrorLogs),
		HookCollisionCount: len(bundle.HookCollisions),
		ProfilerInstalled:  bundle.SystemInfo.ProfilerInstalled,
		ReporterInstalled:  bundle.SystemInfo.ReporterInstalled,
		InspectorInstalled: bundle.SystemInfo.InspectorInstalled,
	}

	maxErrors := 3
	if len(bundle.ErrorLogs) < maxErrors {
		maxErrors = len(bundle.ErrorLogs)
	}
	for i := 0; i < maxErrors; i++ {
		entry := bundle.ErrorLogs[i]
		addon := strings.TrimSpace(entry.SuspectedAddon)
		if addon == "" {
			addon = "Unknown"
		}
		firstLine := strings.Split(strings.TrimSpace(entry.Message), "\n")[0]
		firstLine = RedactPathPII(firstLine)
		if len(firstLine) > 140 {
			firstLine = firstLine[:137] + "..."
		}
		summary.RecentErrors = append(summary.RecentErrors, fmt.Sprintf("%s (x%d): %s", addon, entry.Count, firstLine))
	}

	return summary
}

// SanitizeAndPopulate populates or explicitly strips metadata fields according to the user's capture toggles.
func SanitizeAndPopulate(req *TicketRequest, appVersion string, now time.Time) {
	if req == nil {
		return
	}
	if !IsValidCategory(req.Category) {
		req.Category = CategoryOther
	}

	if req.IncludeVersionInfo {
		if strings.TrimSpace(req.AppVersion) == "" {
			req.AppVersion = NormalizeVersion(appVersion)
		} else {
			req.AppVersion = NormalizeVersion(req.AppVersion)
		}
		if strings.TrimSpace(req.SubmittedAtISO) == "" {
			req.SubmittedAtISO = now.UTC().Format(time.RFC3339)
		}
		if strings.TrimSpace(req.SubmittedAtLocal) == "" {
			req.SubmittedAtLocal = now.Format("2006-01-02 15:04:05 MST")
		}
	} else {
		req.AppVersion = ""
		req.SubmittedAtISO = ""
		req.SubmittedAtLocal = ""
	}

	if req.IncludeSystemInfo {
		hw := DetectHardwareInfo()
		if strings.TrimSpace(req.OS) == "" {
			req.OS = hw.OS
		}
		if strings.TrimSpace(req.Arch) == "" {
			req.Arch = hw.Arch
		}
		if strings.TrimSpace(req.OSVersion) == "" {
			req.OSVersion = hw.OSVersion
		}
		if strings.TrimSpace(req.CPUModel) == "" {
			req.CPUModel = hw.CPUModel
		}
		if req.CPUCores <= 0 {
			req.CPUCores = hw.CPUCores
		}
		if strings.TrimSpace(req.MemoryGB) == "" {
			req.MemoryGB = hw.MemoryGB
		}
		req.Display = strings.TrimSpace(req.Display)
	} else {
		req.OS = ""
		req.Arch = ""
		req.OSVersion = ""
		req.CPUModel = ""
		req.CPUCores = 0
		req.MemoryGB = ""
		req.Display = ""
	}

	if !req.IncludeDiagnostics {
		req.Diagnostics = nil
	} else if req.Diagnostics != nil {
		for i, errLine := range req.Diagnostics.RecentErrors {
			req.Diagnostics.RecentErrors[i] = RedactPathPII(errLine)
		}
	}
}

// BuildPreview generates formatted Markdown, labels, captured field disclosures, and a pre-filled GitLab URL.
func BuildPreview(req TicketRequest, detectedVersion string, now time.Time) TicketPreview {
	// Capture baseline candidate values for transparent disclosure before sanitizing
	hw := DetectHardwareInfo()
	candVersion := NormalizeVersion(detectedVersion)
	candLocal := now.Format("2006-01-02 15:04:05 MST")
	candISO := now.UTC().Format(time.RFC3339)

	if strings.TrimSpace(req.AppVersion) != "" {
		candVersion = NormalizeVersion(req.AppVersion)
	}
	if strings.TrimSpace(req.SubmittedAtLocal) != "" {
		candLocal = req.SubmittedAtLocal
	}
	if strings.TrimSpace(req.SubmittedAtISO) != "" {
		candISO = req.SubmittedAtISO
	}
	if strings.TrimSpace(req.OS) != "" {
		hw.OS = req.OS
	}
	if strings.TrimSpace(req.Arch) != "" {
		hw.Arch = req.Arch
	}
	if strings.TrimSpace(req.OSVersion) != "" {
		hw.OSVersion = req.OSVersion
	}
	if strings.TrimSpace(req.CPUModel) != "" {
		hw.CPUModel = req.CPUModel
	}
	if req.CPUCores > 0 {
		hw.CPUCores = req.CPUCores
	}
	if strings.TrimSpace(req.MemoryGB) != "" {
		hw.MemoryGB = req.MemoryGB
	}
	if strings.TrimSpace(req.Display) != "" {
		hw.Display = strings.TrimSpace(req.Display)
	}

	SanitizeAndPopulate(&req, candVersion, now)

	catOpt, ok := GetCategory(req.Category)
	if !ok {
		catOpt = CategoryOption{
			ID:          CategoryOther,
			Label:       "Other Feedback",
			GitLabLabel: "user-feedback",
		}
	}

	labels := []string{"user-feedback"}
	if catOpt.GitLabLabel != "" && catOpt.GitLabLabel != "user-feedback" {
		labels = append(labels, catOpt.GitLabLabel)
	}

	diagValue := "None attached"
	if req.Diagnostics != nil {
		diagValue = fmt.Sprintf(
			"%d installed (%d enabled), Impact Score: %d, Lua Errors: %d, Hook Collisions: %d",
			req.Diagnostics.TotalInstalled,
			req.Diagnostics.TotalEnabled,
			req.Diagnostics.TotalImpactScore,
			req.Diagnostics.ErrorLogCount,
			req.Diagnostics.HookCollisionCount,
		)
	} else if req.IncludeDiagnostics {
		diagValue = "Summary pending / 0 addons scanned"
	}

	disclosures := []CapturedFieldDisclosure{
		{
			Key:      "app_version",
			Label:    "Mundus Version",
			Value:    candVersion,
			Included: req.IncludeVersionInfo,
			Category: "version",
		},
		{
			Key:      "submitted_at_local",
			Label:    "Date & Time (Local)",
			Value:    candLocal,
			Included: req.IncludeVersionInfo,
			Category: "version",
		},
		{
			Key:      "submitted_at_iso",
			Label:    "Date & Time (UTC)",
			Value:    candISO,
			Included: req.IncludeVersionInfo,
			Category: "version",
		},
		{
			Key:      "platform",
			Label:    "Platform & Hardware Specs",
			Value:    hw.FormatSummary(),
			Included: req.IncludeSystemInfo,
			Category: "system",
		},
		{
			Key:      "diagnostics",
			Label:    "Redacted Diagnostic Summary",
			Value:    diagValue,
			Included: req.IncludeDiagnostics,
			Category: "diagnostics",
		},
	}

	cleanTitle := strings.TrimSpace(req.Title)
	formattedTitle := fmt.Sprintf("[%s] %s", catOpt.Label, cleanTitle)
	if cleanTitle == "" {
		formattedTitle = fmt.Sprintf("[%s] Feedback", catOpt.Label)
	}

	var md strings.Builder
	md.WriteString("## Feedback Details\n\n")
	md.WriteString(fmt.Sprintf("- **Category**: %s (`%s`)\n", catOpt.Label, catOpt.ID))
	if req.IncludeVersionInfo {
		md.WriteString(fmt.Sprintf("- **Mundus Version**: `%s`\n", req.AppVersion))
		md.WriteString(fmt.Sprintf("- **Date & Time (Local)**: `%s`\n", req.SubmittedAtLocal))
		md.WriteString(fmt.Sprintf("- **Date & Time (UTC)**: `%s`\n", req.SubmittedAtISO))
	} else {
		md.WriteString("- **Version & Timestamp**: *Omitted by user privacy preference*\n")
	}
	if req.IncludeSystemInfo {
		platformVal := fmt.Sprintf("%s/%s", req.OS, req.Arch)
		if req.OSVersion != "" {
			platformVal = fmt.Sprintf("%s (%s)", platformVal, req.OSVersion)
		}
		md.WriteString(fmt.Sprintf("- **Platform**: `%s`\n", platformVal))
		if req.CPUModel != "" && req.CPUCores > 0 {
			md.WriteString(fmt.Sprintf("- **CPU**: `%s (%d logical cores)`\n", req.CPUModel, req.CPUCores))
		} else if req.CPUCores > 0 {
			md.WriteString(fmt.Sprintf("- **CPU**: `%d logical cores`\n", req.CPUCores))
		}
		if req.MemoryGB != "" {
			md.WriteString(fmt.Sprintf("- **Memory**: `%s`\n", req.MemoryGB))
		}
		if req.Display != "" {
			md.WriteString(fmt.Sprintf("- **Display**: `%s`\n", req.Display))
		}
	} else {
		md.WriteString("- **Platform & Hardware**: *Omitted by user privacy preference*\n")
	}
	if handle := strings.TrimSpace(req.ContactHandle); handle != "" {
		md.WriteString(fmt.Sprintf("- **Contact / Handle**: `%s`\n", handle))
	}
	md.WriteString("\n")

	md.WriteString("### Description\n\n")
	if desc := strings.TrimSpace(req.Description); desc != "" {
		md.WriteString(desc)
	} else {
		md.WriteString("*(No description provided yet)*")
	}
	md.WriteString("\n")

	if steps := strings.TrimSpace(req.StepsToReproduce); steps != "" {
		md.WriteString("\n### Steps to Reproduce\n\n")
		md.WriteString(steps)
		md.WriteString("\n")
	}

	if expected := strings.TrimSpace(req.ExpectedBehavior); expected != "" {
		md.WriteString("\n### Expected Behavior\n\n")
		md.WriteString(expected)
		md.WriteString("\n")
	}

	if req.IncludeDiagnostics && req.Diagnostics != nil {
		md.WriteString("\n### Diagnostic Summary (Redacted)\n\n")
		md.WriteString(fmt.Sprintf("- **Installed Addons**: %d (%d enabled)\n", req.Diagnostics.TotalInstalled, req.Diagnostics.TotalEnabled))
		md.WriteString(fmt.Sprintf("- **Total Load Impact Score**: %d\n", req.Diagnostics.TotalImpactScore))
		md.WriteString(fmt.Sprintf("- **Lua Error Logs**: %d recorded\n", req.Diagnostics.ErrorLogCount))
		md.WriteString(fmt.Sprintf("- **Hook Collisions**: %d recorded\n", req.Diagnostics.HookCollisionCount))
		md.WriteString(fmt.Sprintf("- **Companion Addons**: Profiler=%t, Reporter=%t, Inspector=%t\n",
			req.Diagnostics.ProfilerInstalled,
			req.Diagnostics.ReporterInstalled,
			req.Diagnostics.InspectorInstalled,
		))
		if len(req.Diagnostics.RecentErrors) > 0 {
			md.WriteString("- **Recent Error Previews**:\n")
			for _, errLine := range req.Diagnostics.RecentErrors {
				md.WriteString(fmt.Sprintf("  - `%s`\n", errLine))
			}
		}
	}

	markdown := md.String()
	params := url.Values{}
	params.Set("title", formattedTitle)
	params.Set("body", markdown)
	if len(labels) > 0 {
		params.Set("labels", strings.Join(labels, ","))
	}
	issueURL := DefaultGitHubNewIssueBaseURL + "?" + params.Encode()

	return TicketPreview{
		FormattedTitle:    formattedTitle,
		FormattedMarkdown: markdown,
		GitLabNewIssueURL: issueURL,
		Labels:            labels,
		CapturedFields:    disclosures,
		AppVersion:        req.AppVersion,
		SubmittedAtISO:    req.SubmittedAtISO,
		SubmittedAtLocal:  req.SubmittedAtLocal,
		OS:                req.OS,
		Arch:              req.Arch,
		OSVersion:         req.OSVersion,
		CPUModel:          req.CPUModel,
		CPUCores:          req.CPUCores,
		MemoryGB:          req.MemoryGB,
		Display:           req.Display,
	}
}
