package esoui

import (
	"gitlab.com/bherville/mundus/libs/core/domain"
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

// ClearCache clears the underlying client cache.
func (p *ESOUIProvider) ClearCache() {
	p.client.ClearCache()
}

// Search queries the ESOUI API filelist.
func (p *ESOUIProvider) Search(query string) ([]domain.AddonMetadata, error) {
	apiAddons, err := p.client.Search(query)
	if err != nil {
		return nil, err
	}
	
	var results []domain.AddonMetadata
	for _, a := range apiAddons {
		results = append(results, a.ToAddonMetadata())
	}
	return results, nil
}

// GetAddon retrieves full metadata for a specific addon. It checks the cached filelist catalog first, falling back to the details API if not found.
func (p *ESOUIProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	if list, err := p.client.GetFileList(); err == nil {
		for _, a := range list {
			if a.UIID == id {
				return a.ToAddonMetadata(), nil
			}
		}
	}

	apiAddon, err := p.client.GetDetails(id)
	if err != nil {
		return domain.AddonMetadata{}, err
	}
	return apiAddon.ToAddonMetadata(), nil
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

	// Create a map for O(1) lookups
	addonMap := make(map[string]APIAddon)
	for _, a := range list {
		addonMap[a.UIID] = a
	}

	total := len(installed)
	for i, local := range installed {
		if onProgress != nil {
			onProgress(i+1, total, local.Metadata.Name)
		}
		
		// Only check managed addons
		if local.Metadata.ID == "" {
			continue
		}

		remote, exists := addonMap[local.Metadata.ID]
		if !exists {
			continue
		}

		if IsNewerVersion(remote.UIVersion, local.Metadata.Version) {
			updates = append(updates, remote.ToAddonMetadata())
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

	for _, remote := range list {
		if remote.UIID == local.Metadata.ID {
			if IsNewerVersion(remote.UIVersion, local.Metadata.Version) {
				meta := remote.ToAddonMetadata()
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

// GetCatalog retrieves all available addons from the ESOUI filelist API.
func (p *ESOUIProvider) GetCatalog() ([]domain.AddonMetadata, error) {
	list, err := p.client.GetFileList()
	if err != nil {
		return nil, err
	}
	var results []domain.AddonMetadata
	for _, a := range list {
		results = append(results, a.ToAddonMetadata())
	}
	return results, nil
}
