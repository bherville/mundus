package domain

import "regexp"

// AddonStatus represents the installation state of an addon.
type AddonStatus string

const (
	StatusInstalled   AddonStatus = "installed"
	StatusAvailable   AddonStatus = "available"
	StatusUpdateReady AddonStatus = "update_ready"
	StatusUnmanaged   AddonStatus = "Unmanaged"
	StatusConflict    AddonStatus = "Conflict"
)

// AddonMetadata represents addon information from any source (provider or local store).
// This is the single source of truth for addon metadata across all layers.
type AddonMetadata struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Author       string   `json:"author"`
	Version      string   `json:"version"`
	Description  string   `json:"description"`
	Category     string   `json:"category"`
	DownloadURL  string   `json:"download_url"`
	Dependencies []string `json:"dependencies"`
	ChangeLog    string   `json:"changelog,omitempty"`
	Ignored      bool     `json:"ignored,omitempty"`
	HasConflict  bool     `json:"has_conflict,omitempty"`
	Conflicts    []AddonMetadata `json:"conflicts,omitempty"`
}

// Addon represents an addon as tracked by the application.
// It combines remote metadata with local installation state.
type Addon struct {
	Metadata      AddonMetadata `json:"metadata"`
	Status        AddonStatus   `json:"status"`
	InstalledPath string        `json:"installed_path"`
	IsEnabled     bool          `json:"is_enabled"`
	LoadMetrics   *LoadMetrics  `json:"load_metrics,omitempty"`
}

// LoadMetrics contains profiling data for an addon.
type LoadMetrics struct {
	FolderSizeBytes int64  `json:"folder_size_bytes"`
	LuaFileCount    int    `json:"lua_file_count"`
	SVSizeBytes     int64  `json:"sv_size_bytes"`
	ImpactScore     int    `json:"impact_score"`
	ImpactLevel     string `json:"impact_level"` // "Low", "Medium", "High", "Very High"
	MeasuredLoadMs  *int64  `json:"measured_load_ms,omitempty"`
}

// DependencyNode represents a single addon and its dependency relationships.
type DependencyNode struct {
	Addon         Addon    `json:"addon"`
	DependentDirs []string `json:"dependent_dirs"`  // Folders of addons that depend on this one
	DependencyDirs []string `json:"dependency_dirs"` // Folders this addon depends on
}

// DependencyGraph represents the entire dependency tree and any orphaned libraries.
type DependencyGraph struct {
	Nodes   map[string]DependencyNode `json:"nodes"`   // Map of Addon Folder Name -> DependencyNode
	Orphans []Addon                   `json:"orphans"` // List of identified orphaned libraries
}

var esoColorRegex = regexp.MustCompile(`(?i)\|c[0-9a-f]{6}|\|r`)

// CleanString removes ESO color codes from text, keeping only the raw readable characters.
func CleanString(s string) string {
	return esoColorRegex.ReplaceAllString(s, "")
}
