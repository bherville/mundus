package provider

import "github.com/mundus-app/mundus/internal/domain"

// AddonProvider is the interface that all addon backends must implement.
// No other layer in the application imports a concrete provider type.
type AddonProvider interface {
	// Name returns a human-readable identifier for this backend.
	Name() string

	// Search returns addons matching the query string.
	Search(query string) ([]domain.AddonMetadata, error)

	// GetAddon returns full metadata for a single addon by ID.
	GetAddon(id string) (domain.AddonMetadata, error)

	// Download fetches the raw addon archive bytes for installation.
	Download(id string) ([]byte, error)

	// GetUpdates checks a list of installed addons and returns
	// metadata for any that have newer versions available.
	GetUpdates(installed []domain.Addon) ([]domain.AddonMetadata, error)
}
