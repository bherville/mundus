package composite

import (
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

type mockProvider struct {
	name          string
	searchQuery   string
	searchResults []domain.AddonMetadata
	addonID       string
	addonResult   domain.AddonMetadata
	downloadData  []byte
	updates       []domain.AddonMetadata
	changelog     string
	catalog       []domain.AddonMetadata
	cacheCleared  bool
}

func (m *mockProvider) Name() string { return m.name }
func (m *mockProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{{ID: domain.ProviderID(m.name), Name: m.name}}
}
func (m *mockProvider) ClearCache()  { m.cacheCleared = true }
func (m *mockProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	m.searchQuery = query
	return m.searchResults, nil
}
func (m *mockProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	m.addonID = id
	return m.addonResult, nil
}
func (m *mockProvider) Download(id string) ([]byte, error) {
	m.addonID = id
	return m.downloadData, nil
}
func (m *mockProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	return m.updates, nil
}
func (m *mockProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	if len(m.updates) > 0 {
		return &m.updates[0], nil
	}
	return nil, nil
}
func (m *mockProvider) GetChangeLog(id string) (string, error) {
	m.addonID = id
	return m.changelog, nil
}
func (m *mockProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return m.catalog, nil
}
func (m *mockProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

func TestCompositeProvider(t *testing.T) {
	mEsoui := &mockProvider{
		name:          "esoui",
		searchResults: []domain.AddonMetadata{{ID: "1", Name: "ESOUI Addon"}},
		addonResult:   domain.AddonMetadata{ID: "1", Name: "ESOUI Addon"},
		downloadData:  []byte("esoui-bytes"),
		changelog:     "ESOUI Changelog",
		catalog:       []domain.AddonMetadata{{ID: "1", Name: "ESOUI Addon"}},
	}

	mMundus := &mockProvider{
		name:          "mundus",
		searchResults: []domain.AddonMetadata{{ID: "mundus:2", Name: "Mundus Addon"}},
		addonResult:   domain.AddonMetadata{ID: "mundus:2", Name: "Mundus Addon"},
		downloadData:  []byte("mundus-bytes"),
		changelog:     "Mundus Changelog",
		catalog:       []domain.AddonMetadata{{ID: "mundus:2", Name: "Mundus Addon"}},
	}

	comp := New(mEsoui, mMundus)

	if comp.Name() != "composite" {
		t.Errorf("Expected Name 'composite', got %q", comp.Name())
	}

	// 1. ClearCache
	comp.ClearCache()
	if !mEsoui.cacheCleared || !mMundus.cacheCleared {
		t.Error("Expected ClearCache to propagate to all children")
	}

	// 2. Search
	addons, err := comp.Search("test", domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}
	if len(addons) != 2 {
		t.Errorf("Expected 2 search results, got %d", len(addons))
	}
	if mEsoui.searchQuery != "test" || mMundus.searchQuery != "test" {
		t.Error("Expected Search query to propagate to all children")
	}

	// 2a. Search with provider filter
	mEsoui.searchQuery = ""
	mMundus.searchQuery = ""
	addons, err = comp.Search("test", domain.ProviderInfo{ID: domain.ProviderID("mundus")})
	if err != nil {
		t.Fatal(err)
	}
	if len(addons) != 1 || addons[0].ID != "mundus:2" {
		t.Errorf("Expected 1 filtered search result, got %d", len(addons))
	}
	if mEsoui.searchQuery != "" {
		t.Error("Expected esoui provider to be skipped")
	}
	if mMundus.searchQuery != "test" {
		t.Error("Expected mundus provider to be searched")
	}

	// 3. GetAddon (with prefix delegating to mundus)
	meta, err := comp.GetAddon("mundus:2")
	if err != nil {
		t.Fatal(err)
	}
	if meta.Name != "Mundus Addon" {
		t.Errorf("Expected 'Mundus Addon', got %q", meta.Name)
	}

	// GetAddon (no prefix defaulting to esoui)
	meta2, err := comp.GetAddon("1")
	if err != nil {
		t.Fatal(err)
	}
	if meta2.Name != "ESOUI Addon" {
		t.Errorf("Expected 'ESOUI Addon', got %q", meta2.Name)
	}

	// GetAddon non-existent provider prefix
	meta3, err := comp.GetAddon("unknown:3")
	if err != nil {
		t.Fatal(err)
	}
	if meta3.ID != "" {
		t.Errorf("Expected empty meta, got %v", meta3)
	}

	// 4. Download
	dlData, err := comp.Download("mundus:2")
	if err != nil {
		t.Fatal(err)
	}
	if string(dlData) != "mundus-bytes" {
		t.Errorf("Expected 'mundus-bytes', got %q", string(dlData))
	}

	// 5. GetUpdates
	mEsoui.updates = []domain.AddonMetadata{{ID: "1", Version: "2.0"}}
	mMundus.updates = []domain.AddonMetadata{{ID: "mundus:2", Version: "3.0"}}
	installed := []domain.Addon{
		{Metadata: domain.AddonMetadata{ID: "1"}},
		{Metadata: domain.AddonMetadata{ID: "mundus:2"}},
		{Metadata: domain.AddonMetadata{ID: ""}}, // unmanaged
	}
	updates, err := comp.GetUpdates(installed, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(updates) != 2 {
		t.Errorf("Expected 2 updates, got %d", len(updates))
	}

	// 6. CheckUpdate
	up, err := comp.CheckUpdate(domain.Addon{Metadata: domain.AddonMetadata{ID: "mundus:2"}})
	if err != nil || up == nil || up.Version != "3.0" {
		t.Errorf("Expected update version 3.0, got %v", up)
	}

	// CheckUpdate unmanaged
	upUnmanaged, err := comp.CheckUpdate(domain.Addon{Metadata: domain.AddonMetadata{ID: ""}})
	if err != nil || upUnmanaged != nil {
		t.Errorf("Expected nil update for unmanaged, got %v", upUnmanaged)
	}

	// CheckUpdate unknown provider
	upUnknown, err := comp.CheckUpdate(domain.Addon{Metadata: domain.AddonMetadata{ID: "unknown:5"}})
	if err != nil || upUnknown != nil {
		t.Errorf("Expected nil update for unknown provider, got %v", upUnknown)
	}

	// 7. GetChangeLog
	cl, err := comp.GetChangeLog("mundus:2")
	if err != nil || cl != "Mundus Changelog" {
		t.Errorf("Expected 'Mundus Changelog', got %q, err: %v", cl, err)
	}

	// 8. GetCatalog
	catalog, err := comp.GetCatalog(domain.ProviderInfo{})
	if err != nil {
		t.Fatal(err)
	}
	if len(catalog) != 2 {
		t.Errorf("Expected 2 catalog items, got %d", len(catalog))
	}
}
