package mundus

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
)

// MundusProvider implements the AddonProvider interface for remote Mundus addons hosted on B2.
type MundusProvider struct {
	client *Client
}

// NewMundusProvider creates a new provider querying the remote registry.
func NewMundusProvider(keyID, appKey string) *MundusProvider {
	return &MundusProvider{
		client: NewClient(keyID, appKey),
	}
}

// Name returns the identifier for this provider.
func (p *MundusProvider) Name() string { return "mundus" }

// GetProviders returns list of available sub-providers.
func (p *MundusProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{
		{
			ID:   domain.ProviderMundus,
			Name: "Mundus",
		},
	}
}

// ClearCache invalidates any internally cached data.
func (p *MundusProvider) ClearCache() {
	p.client.ClearCache()
}

// cleanID strips the "mundus:" prefix if present and maps legacy/registry ID differences.
func cleanID(id string) string {
	if id == "mundus:profiler" || id == "profiler" || id == "mundus:mundus-profiler" || id == "mundus-profiler" {
		return "mundus-profiler"
	}
	if strings.HasPrefix(id, "mundus:") {
		return strings.TrimPrefix(id, "mundus:")
	}
	return id
}

// ensureMundusID ensures the ID starts with "mundus:" and maps registry IDs back to legacy format.
func ensureMundusID(id string) string {
	if id == "mundus-profiler" || id == "mundus:mundus-profiler" {
		return "mundus:profiler"
	}
	if !strings.HasPrefix(id, "mundus:") {
		return "mundus:" + id
	}
	return id
}

func (p *MundusProvider) indexToAddonMetadata(a RegistryAddon) domain.AddonMetadata {
	id := ensureMundusID(a.ID)
	return domain.AddonMetadata{
		ID:           id,
		Name:         a.Name,
		Author:       a.Author,
		Version:      a.LatestVersion,
		Description:  a.Description,
		Category:     a.Category,
		URL:          p.client.getURL(a.ManifestURL),
		ProviderName: "mundus",
		LastUpdated:  a.LastUpdated,
		Dependencies: []string{},
	}
}

func (p *MundusProvider) manifestToAddonMetadata(m *RegistryAddonManifest, vm *RegistryVersionManifest) domain.AddonMetadata {
	id := ensureMundusID(m.ID)
	
	var deps []string
	var structuredDeps []domain.AddonDependency
	
	changelog := ""
	var lastUpdated int64 = m.UpdatedAt

	if vm != nil {
		changelog = vm.Changelog
		lastUpdated = vm.ReleaseDate
		for _, d := range vm.Dependencies {
			providerName := d.Provider
			if providerName == "" {
				providerName = "esoui"
			}
			structuredDeps = append(structuredDeps, domain.AddonDependency{
				Name:               d.Name,
				Provider:           providerName,
				ID:                 d.ID,
				URL:                d.URL,
				VersionRequirement: d.VersionRequirement,
				Optional:           d.Optional,
			})
			deps = append(deps, d.Name)
		}
	}

	latestArchiveURL := ""
	sha256Str := ""
	if len(m.Versions) > 0 {
		latestArchiveURL = m.Versions[0].ArchiveURL
		sha256Str = m.Versions[0].SHA256
	}

	return domain.AddonMetadata{
		ID:             id,
		Name:           m.Name,
		Author:         m.Author,
		Version:        m.LatestVersion,
		Description:    m.Description,
		Category:       m.Category,
		DownloadURL:    p.client.getURL(latestArchiveURL),
		URL:            p.client.getURL(fmt.Sprintf("addons/%s/manifest.json", m.ID)),
		Dependencies:   deps,
		StructuredDeps: structuredDeps,
		SHA256:         sha256Str,
		ChangeLog:      changelog,
		ChangeLogURL:   p.client.getURL(fmt.Sprintf("addons/%s/versions/%s/manifest.json#changelog", m.ID, m.LatestVersion)),
		LastUpdated:    lastUpdated,
		ProviderName:   "mundus",
	}
}

// Search returns addons matching the query string from the registry.
func (p *MundusProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	idx, err := p.client.FetchIndex()
	if err != nil {
		return nil, err
	}

	query = strings.ToLower(query)
	var results []domain.AddonMetadata
	for _, a := range idx.Addons {
		if query == "" || strings.Contains(strings.ToLower(a.Name), query) || strings.Contains(strings.ToLower(a.ID), query) || strings.Contains(strings.ToLower(a.Description), query) {
			results = append(results, p.indexToAddonMetadata(a))
		}
	}
	return results, nil
}

// GetAddon returns metadata for a single addon by ID.
func (p *MundusProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	addonID := cleanID(id)
	m, err := p.client.FetchAddonManifest(addonID)
	if err != nil {
		return domain.AddonMetadata{}, err
	}

	// Fetch full version details for latest version to populate dependencies/changelog
	var vm *RegistryVersionManifest
	if len(m.Versions) > 0 {
		vm, _ = p.client.FetchVersionManifest(m.Versions[0].ManifestURL)
	}

	return p.manifestToAddonMetadata(m, vm), nil
}

// Download fetches the ZIP archive and validates its SHA-256 checksum.
func (p *MundusProvider) Download(id string) ([]byte, error) {
	addonID := cleanID(id)
	m, err := p.client.FetchAddonManifest(addonID)
	if err != nil {
		return nil, err
	}

	if len(m.Versions) == 0 {
		return nil, fmt.Errorf("no versions available for addon: %s", id)
	}

	latestVersion := m.Versions[0]
	data, err := p.client.Download(latestVersion.ArchiveURL)
	if err != nil {
		return nil, err
	}

	// Verify SHA-256 checksum
	hash := sha256.Sum256(data)
	hashStr := hex.EncodeToString(hash[:])
	if !strings.EqualFold(hashStr, latestVersion.SHA256) {
		logger.Errorf("SHA-256 verification failed for addon %s. Expected: %s, Got: %s", id, latestVersion.SHA256, hashStr)
		return nil, fmt.Errorf("SHA-256 verification failed for downloaded archive")
	}

	logger.Infof("SHA-256 verified successfully for addon %s: %s", id, hashStr)
	return data, nil
}

// GetUpdates checks an installed list against remote registry.
func (p *MundusProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	idx, err := p.client.FetchIndex()
	if err != nil {
		return nil, err
	}

	addonMap := make(map[string]RegistryAddon)
	for _, a := range idx.Addons {
		addonMap[ensureMundusID(a.ID)] = a
	}

	var updates []domain.AddonMetadata
	total := len(installed)
	for i, local := range installed {
		if onProgress != nil {
			onProgress(i+1, total, local.Metadata.Name)
		}
		if remote, ok := addonMap[local.Metadata.ID]; ok {
			if local.Metadata.Version != remote.LatestVersion {
				// Fetch full details
				meta, err := p.GetAddon(remote.ID)
				if err == nil {
					updates = append(updates, meta)
				}
			}
		}
	}
	return updates, nil
}

// CheckUpdate checks a single installed addon against registry.
func (p *MundusProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	addonID := cleanID(local.Metadata.ID)
	m, err := p.client.FetchAddonManifest(addonID)
	if err != nil {
		return nil, err
	}

	if local.Metadata.Version != m.LatestVersion {
		meta, err := p.GetAddon(addonID)
		if err == nil {
			return &meta, nil
		}
	}
	return nil, nil
}

// GetChangeLog returns the changelog text.
func (p *MundusProvider) GetChangeLog(id string) (string, error) {
	meta, err := p.GetAddon(id)
	if err != nil {
		return "", err
	}
	return meta.ChangeLog, nil
}

// GetCatalog retrieves the entire catalog of addons.
func (p *MundusProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	idx, err := p.client.FetchIndex()
	if err != nil {
		return nil, err
	}

	var results []domain.AddonMetadata
	for _, a := range idx.Addons {
		results = append(results, p.indexToAddonMetadata(a))
	}
	return results, nil
}

// GetCategories returns all available categories from index.
func (p *MundusProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	idx, err := p.client.FetchIndex()
	if err != nil {
		return []domain.Category{{ID: "Utility", Name: "Utility"}}, nil
	}

	seen := make(map[string]bool)
	var categories []domain.Category
	for _, a := range idx.Addons {
		cat := a.Category
		if cat == "" {
			cat = "Utility"
		}
		if !seen[cat] {
			seen[cat] = true
			categories = append(categories, domain.Category{ID: cat, Name: cat})
		}
	}
	return categories, nil
}
