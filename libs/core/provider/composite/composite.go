package composite

import (
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/provider"
)

// CompositeProvider delegates to multiple providers based on ID prefix.
type CompositeProvider struct {
	providers []provider.AddonProvider
}

// New creates a new CompositeProvider wrapping the given providers.
func New(providers ...provider.AddonProvider) *CompositeProvider {
	return &CompositeProvider{
		providers: providers,
	}
}

// Name returns the identifier for this provider.
func (p *CompositeProvider) Name() string {
	return "composite"
}

// GetProviders returns list of available sub-providers.
func (p *CompositeProvider) GetProviders() []domain.ProviderInfo {
	var res []domain.ProviderInfo
	for _, child := range p.providers {
		res = append(res, child.GetProviders()...)
	}
	return res
}

// ClearCache clears the underlying cache of all wrapped providers.
func (p *CompositeProvider) ClearCache() {
	for _, child := range p.providers {
		child.ClearCache()
	}
}

// Search returns addons matching the query string by querying providers.
func (p *CompositeProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	var results []domain.AddonMetadata
	for _, child := range p.providers {
		if provider.ID != "" && child.Name() != string(provider.ID) {
			continue
		}
		addons, err := child.Search(query, provider)
		if err == nil {
			results = append(results, addons...)
		}
	}
	return results, nil
}

// getProviderForID returns the appropriate provider based on the addon ID prefix.
// If the ID contains a colon (e.g. "mundus:profiler"), it uses the prefix.
// Otherwise, it defaults to "esoui" unless it starts with "mundus-".
func (p *CompositeProvider) getProviderForID(id string) provider.AddonProvider {
	prefix := "esoui"
	if parts := strings.SplitN(id, ":", 2); len(parts) == 2 {
		prefix = parts[0]
	} else if strings.HasPrefix(strings.ToLower(id), "mundus-") {
		prefix = "mundus"
	}

	for _, child := range p.providers {
		if child.Name() == prefix {
			return child
		}
	}
	return nil
}

// GetAddon retrieves full metadata for a specific addon by ID.
func (p *CompositeProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	child := p.getProviderForID(id)
	if child != nil {
		return child.GetAddon(id)
	}
	return domain.AddonMetadata{}, nil
}

// Download fetches the raw addon archive bytes.
func (p *CompositeProvider) Download(id string) ([]byte, error) {
	child := p.getProviderForID(id)
	if child != nil {
		return child.Download(id)
	}
	return nil, nil
}

// GetUpdates checks an installed list against remote versions.
func (p *CompositeProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	// Group installed addons by provider
	grouped := make(map[provider.AddonProvider][]domain.Addon)
	for _, addon := range installed {
		if addon.Metadata.ID == "" {
			continue // Unmanaged
		}
		child := p.getProviderForID(addon.Metadata.ID)
		if child != nil {
			grouped[child] = append(grouped[child], addon)
		}
	}

	var allUpdates []domain.AddonMetadata
	for child, addons := range grouped {
		updates, err := child.GetUpdates(addons, onProgress)
		if err == nil {
			allUpdates = append(allUpdates, updates...)
		}
	}
	return allUpdates, nil
}

// CheckUpdate checks a single installed addon against remote version.
func (p *CompositeProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	if local.Metadata.ID == "" {
		return nil, nil
	}
	child := p.getProviderForID(local.Metadata.ID)
	if child != nil {
		return child.CheckUpdate(local)
	}
	return nil, nil
}

// GetChangeLog fetches the changelog text for a specific addon by ID.
func (p *CompositeProvider) GetChangeLog(id string) (string, error) {
	child := p.getProviderForID(id)
	if child != nil {
		return child.GetChangeLog(id)
	}
	return "", nil
}

// GetCatalog retrieves and merges catalogs from child providers.
func (p *CompositeProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	var results []domain.AddonMetadata
	for _, child := range p.providers {
		if provider.ID != "" && child.Name() != string(provider.ID) {
			continue
		}
		addons, err := child.GetCatalog(provider)
		if err == nil {
			results = append(results, addons...)
		}
	}
	return results, nil
}

// GetCategories fetches and merges categories from child providers.
func (p *CompositeProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	var results []domain.Category
	seen := make(map[string]bool)
	for _, child := range p.providers {
		if provider.ID != "" && child.Name() != string(provider.ID) {
			continue
		}
		cats, err := child.GetCategories(provider)
		if err == nil {
			for _, c := range cats {
				if !seen[c.ID] {
					seen[c.ID] = true
					results = append(results, c)
				}
			}
		}
	}
	return results, nil
}
