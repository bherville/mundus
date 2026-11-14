package esoui

import (
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/search"
)

// ESOUIProvider implements the AddonProvider interface for ESOUI.com
type ESOUIProvider struct {
	client *Client
}

// NewESOUIProvider creates a new provider. We no longer use API tokens.
func NewESOUIProvider() *ESOUIProvider {
	return &ESOUIProvider{
		client: NewClient(),
	}
}

// Name returns the identifier for this provider.
func (p *ESOUIProvider) Name() string {
	return "esoui"
}

// GetProviders returns list of available sub-providers.
func (p *ESOUIProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{
		{
			ID:   domain.ProviderESOUI,
			Name: "ESOUI",
		},
	}
}

// ClearCache clears the underlying client cache.
func (p *ESOUIProvider) ClearCache() {
	p.client.ClearCache()
}

func (p *ESOUIProvider) mapCategory(meta *domain.AddonMetadata, catMap map[string]string) {
	if catMap != nil {
		if name, ok := catMap[meta.Category]; ok {
			meta.Category = name
		}
		for i := range meta.Conflicts {
			p.mapCategory(&meta.Conflicts[i], catMap)
		}
	}
}

// Search returns addons matching the query string from ESOUI.
func (p *ESOUIProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	catalog, err := p.GetCatalog(provider)
	if err != nil {
		return nil, err
	}
	return search.FilterAndRankCatalog(catalog, query, search.SearchContext{
		SelectedProviderID: string(provider.ID),
	}), nil
}

// GetAddon retrieves full metadata for a specific addon by querying the details API.
func (p *ESOUIProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	catMap, _ := p.client.GetCategoryMap()

	apiAddon, err := p.client.GetDetails(id)
	if err != nil {
		return domain.AddonMetadata{}, err
	}
	meta := apiAddon.ToAddonMetadata()
	p.mapCategory(&meta, catMap)

	// Fetch screenshots from the landing page
	screenshots, err := p.client.GetScreenshots(id)
	if err != nil {
		logger.Warnf("Failed to fetch screenshots for addon %s: %v", id, err)
	} else {
		meta.Screenshots = screenshots
	}

	return meta, nil
}

// Download fetches the raw addon archive bytes by scraping landing.php.
func (p *ESOUIProvider) Download(id string) ([]byte, error) {
	return p.client.Download(id)
}

// GetUpdates checks an installed list against remote versions using the global filelist cache.
func (p *ESOUIProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	var updates []domain.AddonMetadata

	list, err := p.client.GetFileList()
	if err != nil {
		return nil, err
	}

	catMap, _ := p.client.GetCategoryMap()

	// Create a map for O(1) lookups
	addonMap := make(map[string]APIAddon)
	for _, a := range list {
		addonMap[a.UIID] = a
	}

	total := len(installed)
	seenUpdateIDs := make(map[string]bool)
	for i, local := range installed {
		if onProgress != nil {
			onProgress(i+1, total, local.Metadata.Name)
		}
		
		// Only check managed addons
		if local.Metadata.ID == "" {
			continue
		}

		cleanID := cleanESOUIID(local.Metadata.ID)
		if seenUpdateIDs[cleanID] {
			continue
		}

		remote, exists := addonMap[cleanID]
		if !exists {
			continue
		}

		if IsNewerVersion(remote.UIVersion, local.Metadata.Version) {
			meta := remote.ToAddonMetadata()
			p.mapCategory(&meta, catMap)
			updates = append(updates, meta)
			seenUpdateIDs[cleanID] = true
		}
	}

	return updates, nil
}

// CheckUpdate checks a single installed addon against remote version.
func (p *ESOUIProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	if local.Metadata.ID == "" {
		return nil, nil // Unmanaged
	}

	list, err := p.client.GetFileList()
	if err != nil {
		return nil, err
	}

	catMap, _ := p.client.GetCategoryMap()

	localID := cleanESOUIID(local.Metadata.ID)
	for _, remote := range list {
		if remote.UIID == localID {
			if IsNewerVersion(remote.UIVersion, local.Metadata.Version) {
				meta := remote.ToAddonMetadata()
				p.mapCategory(&meta, catMap)
				return &meta, nil
			}
			return nil, nil
		}
	}

	return nil, nil
}

// GetChangeLog fetches the changelog text for a specific addon by ID.
func (p *ESOUIProvider) GetChangeLog(id string) (string, error) {
	apiAddon, err := p.client.GetDetails(id)
	if err != nil {
		return "", err
	}

	changeLog := apiAddon.UIChangeLog
	if changeLog == "" || changeLog == "None" {
		return "", nil
	}

	return changeLog, nil
}

// GetCatalog returns all available addons.
func (p *ESOUIProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	list, err := p.client.GetFileList()
	if err != nil {
		return nil, err
	}
	catMap, _ := p.client.GetCategoryMap()
	var results []domain.AddonMetadata
	for _, a := range list {
		meta := a.ToAddonMetadata()
		p.mapCategory(&meta, catMap)
		results = append(results, meta)
	}
	return results, nil
}

// GetCategories fetches and maps ESOUI categories.
func (p *ESOUIProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	apiCats, err := p.client.GetCategoryList()
	if err != nil {
		return nil, err
	}

	var results []domain.Category
	for _, c := range apiCats {
		results = append(results, domain.Category{
			ID:   c.ID,
			Name: strings.TrimSpace(c.Title),
		})
	}
	return results, nil
}
