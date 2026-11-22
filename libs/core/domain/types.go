package domain

import (
	"time"

	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

// AddonStatus represents the installation state of an addon.
type AddonStatus string

const (
	StatusInstalled   AddonStatus = "installed"
	StatusAvailable   AddonStatus = "available"
	StatusUpdateReady AddonStatus = "update_ready"
	StatusUnmanaged   AddonStatus = "Unmanaged"
	StatusConflict    AddonStatus = "Conflict"
)

// AddonDependency represents structured dependency information.
type AddonDependency struct {
	Name               string `json:"name"`
	Provider           string `json:"provider,omitempty"` // e.g. "esoui", "mundus"
	ID                 string `json:"id,omitempty"`       // e.g. "7", "mundus:core-lib"
	URL                string `json:"url,omitempty"`
	VersionRequirement string `json:"version_requirement,omitempty"` // e.g. ">=1.0.0", "^2.0.0", "~>1.2.0"
	Optional           bool   `json:"optional,omitempty"`
}

// AddonScreenshot represents a preview screenshot image for an addon.
type AddonScreenshot struct {
	URL          string `json:"url"`
	ThumbnailURL string `json:"thumbnail_url"`
	Title        string `json:"title,omitempty"`
}

// AddonMetadata represents addon information from any source (provider or local store).
// This is the single source of truth for addon metadata across all layers.
type AddonMetadata struct {
	ID             string            `json:"id"`
	Name           string            `json:"name"`
	Author         string            `json:"author"`
	Version        string            `json:"version"`
	Description    string            `json:"description"`
	Category       string            `json:"category"`
	DownloadURL    string            `json:"download_url"`
	URL            string            `json:"url"`
	Dependencies   []string          `json:"dependencies"`
	StructuredDeps []AddonDependency `json:"structured_deps,omitempty"`
	SHA256         string            `json:"sha256,omitempty"`
	ChangeLog      string            `json:"changelog,omitempty"`
	ChangeLogURL   string            `json:"changelog_url"`
	Ignored        bool              `json:"ignored,omitempty"`
	HasConflict    bool              `json:"has_conflict,omitempty"`
	Conflicts      []AddonMetadata   `json:"conflicts,omitempty"`
	LastUpdated    int64             `json:"last_updated,omitempty"`
	ProviderName   string            `json:"provider_name,omitempty"`
	InstallDate    int64             `json:"install_date,omitempty"`
	Tags           []string          `json:"tags,omitempty"`
	Screenshots    []AddonScreenshot `json:"screenshots,omitempty"`
}

// Category represents an addon category.
type Category struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// ProviderID represents a strongly-typed identifier for an addon provider.
type ProviderID string

const (
	ProviderESOUI  ProviderID = "esoui"
	ProviderMundus ProviderID = "mundus"
)

// ProviderInfo represents addon provider information.
type ProviderInfo struct {
	ID        ProviderID `json:"id"`
	Name      string     `json:"name"`
	IsDefault bool       `json:"is_default"`
}

// FollowedAuthor represents an author that the user follows.
type FollowedAuthor struct {
	Provider string `json:"provider"` // e.g. "esoui", "mundus"
	Name     string `json:"name"`
}

// AuthorLink represents a mapping between author identities across different providers.
type AuthorLink struct {
	ID      string           `json:"id"`      // Unique ID for the linked group
	Alias   string           `json:"alias"`   // Display name for the linked author
	Authors []FollowedAuthor `json:"authors"` // The linked author identities
}

// Addon represents an addon as tracked by the application.
// It combines remote metadata with local installation state.
type Addon struct {
	Metadata      AddonMetadata `json:"metadata"`
	Status        AddonStatus   `json:"status"`
	InstalledPath string        `json:"installed_path"`
	IsEnabled     bool          `json:"is_enabled"`
	IsLibrary     bool          `json:"is_library,omitempty"`
	ManifestName  string        `json:"manifest_name,omitempty"`
	Tags          []string      `json:"tags,omitempty"`
	SourceTags    []string      `json:"source_tags,omitempty"`
	LoadMetrics   *LoadMetrics  `json:"load_metrics,omitempty"`
}

// LoadMetrics contains profiling data for an addon.
type LoadMetrics struct {
	FolderSizeBytes int64  `json:"folder_size_bytes"`
	LuaFileCount    int    `json:"lua_file_count"`
	SVSizeBytes     int64  `json:"sv_size_bytes"`
	ImpactScore     int    `json:"impact_score"`
	ImpactLevel     string `json:"impact_level"` // "Low", "Medium", "High", "Very High"
	MeasuredLoadMs  *int64 `json:"measured_load_ms,omitempty"`
}

// DependencyNode represents a single addon and its dependency relationships.
type DependencyNode struct {
	Addon          Addon    `json:"addon"`
	DependentDirs  []string `json:"dependent_dirs"`  // Folders of addons that depend on this one
	DependencyDirs []string `json:"dependency_dirs"` // Folders this addon depends on
}

// DependencyGraph represents the entire dependency tree and any orphaned libraries.
type DependencyGraph struct {
	Nodes   map[string]DependencyNode `json:"nodes"`   // Map of Addon Folder Name -> DependencyNode
	Orphans []Addon                   `json:"orphans"` // List of identified orphaned libraries
}

// CleanString removes ESO color codes from text, keeping only the raw readable characters.
func CleanString(s string) string {
	return esoparse.CleanString(s)
}

// NormalizeDependencyName returns the canonical form of an addon/dependency name
// for matching purposes.
//
// ESO addon manifests frequently declare dependencies using the library's
// embedded API version, for example "## DependsOn: LibMediaProvider-1.0", while
// the library is actually installed in a folder named "LibMediaProvider"
// (without the suffix). Comparing the raw strings causes the dependency to be
// reported as permanently "missing", and any manual link fails to "stick"
// because the next scan re-derives the same mismatched name.
//
// This helper strips a single trailing API-version suffix so that
// "LibMediaProvider-1.0" and "LibMediaProvider" compare as equal. Libraries
// whose folders legitimately include the suffix (e.g. "LibAddonMenu-2.0") still
// match, because callers should compare both the raw and normalized forms.
func NormalizeDependencyName(name string) string {
	return esoparse.NormalizeDependencyName(name)
}

// ErrorLogEntry represents an in-game Lua error captured by MundusReporter.
type ErrorLogEntry struct {
	Message        string `json:"message"`
	Timestamp      int64  `json:"timestamp"`
	Count          int    `json:"count"`
	SuspectedAddon string `json:"suspected_addon,omitempty"`
}

// HookCaller represents an addon calling a ZO hook function.
type HookCaller struct {
	Addon     string `json:"addon"`
	Line      string `json:"line"`
	Count     int    `json:"count"`
	Timestamp int64  `json:"timestamp"`
}

// HookCollision represents hook information and conflicts captured by MundusInspector.
type HookCollision struct {
	Target  string       `json:"target"`
	Type    string       `json:"type"` // e.g. "PreHook", "PostHook", "SecurePostHook"
	Callers []HookCaller `json:"callers"`
}

// CharacterScope represents an individual character discovered in AddOnSettings or SavedVariables.
type CharacterScope struct {
	Key         string `json:"key" mapstructure:"key"`                   // Unique key used in UI, e.g. "char:NA Megaserver-Valmorian"
	Server      string `json:"server" mapstructure:"server"`             // e.g. "NA Megaserver", "EU Megaserver", "PTS"
	Name        string `json:"name" mapstructure:"name"`                 // Character name
	AccountName string `json:"account_name" mapstructure:"account_name"` // e.g. "@AccountName"
	IsCustom    bool   `json:"is_custom,omitempty" mapstructure:"is_custom"`
	IsHidden    bool   `json:"is_hidden,omitempty" mapstructure:"is_hidden"`
}

// AccountScope represents an ESO account with associated characters.
type AccountScope struct {
	Key        string           `json:"key" mapstructure:"key"`               // Unique key, e.g. "account:@AccountName"
	Name       string           `json:"name" mapstructure:"name"`             // "@AccountName"
	Characters []CharacterScope `json:"characters" mapstructure:"characters"` // Characters belonging to this account
	IsCustom   bool             `json:"is_custom,omitempty" mapstructure:"is_custom"`
	IsHidden   bool             `json:"is_hidden,omitempty" mapstructure:"is_hidden"`
}

// AddonScopes contains all discovered accounts and characters.
type AddonScopes struct {
	Accounts   []AccountScope   `json:"accounts"`
	Characters []CharacterScope `json:"characters"`
}

// DiagnosticSystemInfo provides environment context for diagnostics.
type DiagnosticSystemInfo struct {
	AddonPath          string `json:"addon_path,omitempty"`
	SavedVariablesPath string `json:"saved_variables_path,omitempty"`
	TotalInstalled     int    `json:"total_installed"`
	TotalEnabled       int    `json:"total_enabled"`
	ProfilerInstalled  bool   `json:"profiler_installed"`
	ReporterInstalled  bool   `json:"reporter_installed"`
	InspectorInstalled bool   `json:"inspector_installed"`
}

// RuntimeProfilerSettings holds user-configured !MundusProfiler runtime monitoring preferences.
type RuntimeProfilerSettings struct {
	Continuous       bool  `json:"continuous"`
	SpikeThresholdMs int64 `json:"spike_threshold_ms"`
	MaxStoredSpikes  int   `json:"max_stored_spikes"`
	TrendIntervalSec int   `json:"trend_interval_sec"`
}

// RuntimeSessionInfo summarizes a single runtime monitoring session.
type RuntimeSessionInfo struct {
	Mode             string  `json:"mode"`
	StartedAt        int64   `json:"started_at"`
	EndedAt          int64   `json:"ended_at"`
	SpikeThresholdMs int64   `json:"spike_threshold_ms"`
	TotalFrames      int64   `json:"total_frames"`
	SpikeFrames      int64   `json:"spike_frames"`
	AvgFrameMs       float64 `json:"avg_frame_ms"`
	MaxFrameMs       float64 `json:"max_frame_ms"`
}

// RuntimeEventMetric aggregates execution timings for a single event/callback within an addon.
type RuntimeEventMetric struct {
	EventName  string  `json:"event_name"`
	SourceType string  `json:"source_type"`
	TotalMs    float64 `json:"total_ms"`
	CallCount  int64   `json:"call_count"`
	AvgMs      float64 `json:"avg_ms"`
	MaxMs      float64 `json:"max_ms"`
	SpikeCount int     `json:"spike_count"`
}

// RuntimeAddonSummary aggregates ongoing runtime performance metrics for one addon.
type RuntimeAddonSummary struct {
	Addon      string               `json:"addon"`
	TotalMs    float64              `json:"total_ms"`
	CallCount  int64                `json:"call_count"`
	AvgMs      float64              `json:"avg_ms"`
	MaxMs      float64              `json:"max_ms"`
	SpikeCount int                  `json:"spike_count"`
	LastSeenAt int64                `json:"last_seen_at"`
	TopEvent   string               `json:"top_event,omitempty"`
	Events     []RuntimeEventMetric `json:"events,omitempty"`
}

// RuntimeSpikeContributor represents an addon event/callback slice captured during a frame spike.
type RuntimeSpikeContributor struct {
	Addon      string  `json:"addon"`
	SourceType string  `json:"source_type"`
	EventName  string  `json:"event_name"`
	DurationMs float64 `json:"duration_ms"`
	Calls      int     `json:"calls"`
}

// RuntimeEventSuspect represents an enabled addon whose Lua source registers or references a spike's triggering event.
type RuntimeEventSuspect struct {
	Addon       string   `json:"addon"`
	AddonFolder string   `json:"addon_folder"`
	Events      []string `json:"events"`
	MatchCount  int      `json:"match_count"`
	SampleFile  string   `json:"sample_file,omitempty"`
}

// RuntimeSpike captures a single frame stutter exceeding the configured threshold.
type RuntimeSpike struct {
	Timestamp       int64                     `json:"timestamp"`
	GameTimeMs      int64                     `json:"game_time_ms"`
	FrameMs         float64                   `json:"frame_ms"`
	AttributedMs    float64                   `json:"attributed_ms"`
	UnattributedMs  float64                   `json:"unattributed_ms"`
	GCDeltaKb       float64                   `json:"gc_delta_kb"`
	MemoryKb        float64                   `json:"memory_kb"`
	Zone            string                    `json:"zone"`
	InCombat        bool                      `json:"in_combat"`
	Contributors    []RuntimeSpikeContributor `json:"contributors,omitempty"`
	SuspectedAddons []RuntimeEventSuspect     `json:"suspected_addons,omitempty"`
}

// RuntimeTrendAddonSample identifies a top addon within a trend bucket.
type RuntimeTrendAddonSample struct {
	Addon      string  `json:"addon"`
	TotalMs    float64 `json:"total_ms"`
	SpikeCount int     `json:"spike_count"`
}

// RuntimeTrendPoint represents one rolling time-bucket sample of runtime performance.
type RuntimeTrendPoint struct {
	Timestamp  int64                     `json:"timestamp"`
	AvgFrameMs float64                   `json:"avg_frame_ms"`
	MaxFrameMs float64                   `json:"max_frame_ms"`
	SpikeCount int                       `json:"spike_count"`
	FrameCount int                       `json:"frame_count"`
	MemoryKb   float64                   `json:"memory_kb"`
	TopAddons  []RuntimeTrendAddonSample `json:"top_addons,omitempty"`
}

// RuntimePerformanceData contains aggregated !MundusProfiler runtime performance telemetry.
type RuntimePerformanceData struct {
	Settings        RuntimeProfilerSettings `json:"settings"`
	Sessions        []RuntimeSessionInfo    `json:"sessions,omitempty"`
	AddonSummaries  []RuntimeAddonSummary   `json:"addon_summaries,omitempty"`
	Spikes          []RuntimeSpike          `json:"spikes,omitempty"`
	Trends          []RuntimeTrendPoint     `json:"trends,omitempty"`
	TotalSpikes     int                     `json:"total_spikes"`
	WorstSpikeMs    float64                 `json:"worst_spike_ms"`
	AvgFrameMs      float64                 `json:"avg_frame_ms"`
	TopCulpritAddon string                  `json:"top_culprit_addon,omitempty"`
	LastUpdated     int64                   `json:"last_updated"`
}

// DiagnosticsBundle contains telemetry from all performance and diagnostic tabs.
type DiagnosticsBundle struct {
	ExportedAt         time.Time               `json:"exported_at"`
	SystemInfo         DiagnosticSystemInfo    `json:"system_info"`
	TotalScore         int                     `json:"total_impact_score"`
	LoadMetrics        map[string]LoadMetrics  `json:"load_metrics,omitempty"`
	ErrorLogs          []ErrorLogEntry         `json:"error_logs,omitempty"`
	HookCollisions     []HookCollision         `json:"hook_collisions,omitempty"`
	RuntimePerformance *RuntimePerformanceData `json:"runtime_performance,omitempty"`
}

// VendorWatchItem represents a user watchlist entry for rotating vendor inventory.
type VendorWatchItem struct {
	ID        string    `json:"id"`
	Pattern   string    `json:"pattern"` // Substring match or exact match on item/set name
	VendorID  string    `json:"vendor_id,omitempty"` // Optional vendor ID constraint
	CreatedAt time.Time `json:"created_at"`
}

// CharacterTags stores user-assigned tags (and legacy Role/Environment fields for migration) for an ESO character.
type CharacterTags struct {
	Tags         []string `json:"tags,omitempty" mapstructure:"tags"`
	TagsMigrated bool     `json:"tags_migrated,omitempty" mapstructure:"tags_migrated"`
	Role         string   `json:"role,omitempty" mapstructure:"role"`
	Environment  string   `json:"environment,omitempty" mapstructure:"environment"`
}

// CharacterAutoSwitchConfig configures optional, off-by-default automatic addon profile
// switching when a character's tags change.
type CharacterAutoSwitchConfig struct {
	Enabled               bool              `json:"enabled" mapstructure:"enabled"`
	Mappings              map[string]string `json:"mappings,omitempty" mapstructure:"mappings"`
	MigratedToProfileTags bool              `json:"migrated_to_profile_tags,omitempty" mapstructure:"migrated_to_profile_tags"`
}


