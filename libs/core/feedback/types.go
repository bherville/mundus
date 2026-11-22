package feedback

// Category represents the type of feedback ticket being submitted.
type Category string

const (
	CategoryBug        Category = "bug"
	CategoryIssue      Category = "issue"
	CategorySuggestion Category = "suggestion"
	CategoryUIUX       Category = "ui_ux"
	CategoryOther      Category = "other"
)

// CategoryOption describes a selectable feedback category for UI dropdowns and CLI help.
type CategoryOption struct {
	ID          Category `json:"id"`
	Label       string   `json:"label"`
	Description string   `json:"description"`
	GitLabLabel string   `json:"gitlab_label"`
}

// DiagnosticsSummary holds redacted, non-PII diagnostic metrics optionally attached to a ticket.
type DiagnosticsSummary struct {
	TotalInstalled     int      `json:"total_installed"`
	TotalEnabled       int      `json:"total_enabled"`
	TotalImpactScore   int      `json:"total_impact_score"`
	ErrorLogCount      int      `json:"error_log_count"`
	HookCollisionCount int      `json:"hook_collision_count"`
	ProfilerInstalled  bool     `json:"profiler_installed"`
	ReporterInstalled  bool     `json:"reporter_installed"`
	InspectorInstalled bool     `json:"inspector_installed"`
	RecentErrors       []string `json:"recent_errors,omitempty"`
}

// TicketRequest represents a user-authored feedback ticket and its explicit data capture flags.
type TicketRequest struct {
	Category           Category            `json:"category"`
	Title              string              `json:"title"`
	Description        string              `json:"description"`
	StepsToReproduce   string              `json:"steps_to_reproduce,omitempty"`
	ExpectedBehavior   string              `json:"expected_behavior,omitempty"`
	ContactHandle      string              `json:"contact_handle,omitempty"`
	IncludeVersionInfo bool                `json:"include_version_info"`
	IncludeSystemInfo  bool                `json:"include_system_info"`
	IncludeDiagnostics bool                `json:"include_diagnostics"`
	AppVersion         string              `json:"app_version,omitempty"`
	SubmittedAtISO     string              `json:"submitted_at_iso,omitempty"`
	SubmittedAtLocal   string              `json:"submitted_at_local,omitempty"`
	OS                 string              `json:"os,omitempty"`
	Arch               string              `json:"arch,omitempty"`
	OSVersion          string              `json:"os_version,omitempty"`
	CPUModel           string              `json:"cpu_model,omitempty"`
	CPUCores           int                 `json:"cpu_cores,omitempty"`
	MemoryGB           string              `json:"memory_gb,omitempty"`
	Display            string              `json:"display,omitempty"`
	Diagnostics        *DiagnosticsSummary `json:"diagnostics,omitempty"`
}

// CapturedFieldDisclosure explains a single metadata field and whether it will be submitted.
type CapturedFieldDisclosure struct {
	Key      string `json:"key"`
	Label    string `json:"label"`
	Value    string `json:"value"`
	Included bool   `json:"included"`
	Category string `json:"category"` // "version", "system", "diagnostics"
}

// TicketPreview contains the formatted ticket body, browser URL, and transparent capture disclosure.
type TicketPreview struct {
	FormattedTitle    string                    `json:"formatted_title"`
	FormattedMarkdown string                    `json:"formatted_markdown"`
	GitLabNewIssueURL string                    `json:"gitlab_new_issue_url"`
	Labels            []string                  `json:"labels"`
	CapturedFields    []CapturedFieldDisclosure `json:"captured_fields"`
	AppVersion        string                    `json:"app_version,omitempty"`
	SubmittedAtISO    string                    `json:"submitted_at_iso,omitempty"`
	SubmittedAtLocal  string                    `json:"submitted_at_local,omitempty"`
	OS                string                    `json:"os,omitempty"`
	Arch              string                    `json:"arch,omitempty"`
	OSVersion         string                    `json:"os_version,omitempty"`
	CPUModel          string                    `json:"cpu_model,omitempty"`
	CPUCores          int                       `json:"cpu_cores,omitempty"`
	MemoryGB          string                    `json:"memory_gb,omitempty"`
	Display           string                    `json:"display,omitempty"`
}

// SubmittedAuthor describes the authenticated Mundus Account / linked GitLab identity attached to a ticket.
type SubmittedAuthor struct {
	Handle         string `json:"handle"`
	GitLabLinked   bool   `json:"gitlab_linked"`
	GitLabUsername string `json:"gitlab_username,omitempty"`
}

// SubmitResponse is returned by the feedback relay when a ticket is created on GitLab.
type SubmitResponse struct {
	IssueIID    int              `json:"issue_iid"`
	IssueURL    string           `json:"issue_url"`
	Title       string           `json:"title"`
	SubmittedAs *SubmittedAuthor `json:"submitted_as,omitempty"`
}

// DefaultsResponse provides initial metadata, categories, and privacy-derived defaults to the UI.
type DefaultsResponse struct {
	AppVersion           string           `json:"app_version"`
	SubmittedAtISO       string           `json:"submitted_at_iso"`
	SubmittedAtLocal     string           `json:"submitted_at_local"`
	OS                   string           `json:"os"`
	Arch                 string           `json:"arch"`
	OSVersion            string           `json:"os_version,omitempty"`
	CPUModel             string           `json:"cpu_model,omitempty"`
	CPUCores             int              `json:"cpu_cores,omitempty"`
	MemoryGB             string           `json:"memory_gb,omitempty"`
	Categories           []CategoryOption `json:"categories"`
	FeedbackEnabled      bool             `json:"feedback_enabled"`
	FeedbackMetadataMode string           `json:"feedback_metadata_mode"`
	IncludeVersionInfo   bool             `json:"include_version_info"`
	IncludeSystemInfo    bool             `json:"include_system_info"`
	IncludeDiagnostics   bool             `json:"include_diagnostics"`
	ContactHandle        string           `json:"contact_handle,omitempty"`
	AccountHandle        string           `json:"account_handle,omitempty"`
	GitLabLinked         bool             `json:"gitlab_linked"`
}
