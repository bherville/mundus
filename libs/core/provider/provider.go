package provider

import (
	"os"
	"path/filepath"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

// AddonProvider is the interface that all addon backends must implement.
// No other layer in the application imports a concrete provider type.
type AddonProvider interface {
	// Name returns a human-readable identifier for this backend.
	Name() string

	// GetProviders returns list of available sub-providers.
	GetProviders() []domain.ProviderInfo

	// Search returns addons matching the query string.
	Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error)

	// GetAddon returns full metadata for a single addon by ID.
	GetAddon(id string) (domain.AddonMetadata, error)

	// Download fetches the raw addon archive bytes for installation.
	Download(id string) ([]byte, error)

	// GetUpdates checks an installed list against remote versions and returns all updates.
	// This is the bulk version.
	GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error)

	// CheckUpdate checks a single installed addon against its remote version.
	// Returns a pointer to the new metadata if an update is available, or nil if none.
	CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error)

	// GetChangeLog fetches the changelog text for a specific addon by ID.
	GetChangeLog(id string) (string, error)

	// ClearCache invalidates any internally cached data.
	ClearCache()

	// GetCatalog fetches all available addons from the provider.
	GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error)
	
	// GetCategories fetches all available categories from the provider.
	GetCategories(provider domain.ProviderInfo) ([]domain.Category, error)
}

// GetProviderCacheDir returns the disk cache directory for a given provider name.
// e.g. %APPDATA%/Mundus/providers/PROVIDER_NAME/cache on Windows, or ~/.config/Mundus/providers/PROVIDER_NAME/cache on Unix.
func GetProviderCacheDir(providerName string) string {
	configDir, err := os.UserConfigDir()
	if err != nil {
		configDir = "."
	}
	return filepath.Join(configDir, "Mundus", "providers", providerName, "cache")
}

// ClearProviderCacheDir deletes all files in the provider's disk cache.
func ClearProviderCacheDir(providerName string) error {
	dir := GetProviderCacheDir(providerName)
	return os.RemoveAll(dir)
}

