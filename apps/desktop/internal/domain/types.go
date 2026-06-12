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
}

var esoColorRegex = regexp.MustCompile(`(?i)\|c[0-9a-f]{6}|\|r`)

// CleanString removes ESO color codes from text, keeping only the raw readable characters.
func CleanString(s string) string {
	return esoColorRegex.ReplaceAllString(s, "")
}
