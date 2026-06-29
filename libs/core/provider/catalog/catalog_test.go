package catalog_test

import (
	"errors"
	"testing"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/provider/catalog"
)

type mockProvider struct {
	getCatalogCalls int
	catalogData     []domain.AddonMetadata
	catalogErr      error
}

func (m *mockProvider) Name() string { return "mock" }
func (m *mockProvider) GetProviders() []domain.ProviderInfo {
	return []domain.ProviderInfo{{ID: "mock", Name: "Mock Provider"}}
}
func (m *mockProvider) Search(q string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) { return nil, nil }
func (m *mockProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	return domain.AddonMetadata{ID: id, Name: "Fallback"}, nil
}
func (m *mockProvider) Download(id string) ([]byte, error) { return nil, nil }
func (m *mockProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) CheckUpdate(addon domain.Addon) (*domain.AddonMetadata, error) { return nil, nil }
func (m *mockProvider) GetChangeLog(id string) (string, error)                     { return "", nil }
func (m *mockProvider) ClearCache()                                                {}
func (m *mockProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	m.getCatalogCalls++
	if m.catalogErr != nil {
		return nil, m.catalogErr
	}
	return m.catalogData, nil
}
func (m *mockProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

func TestCatalogCache_GetCatalog(t *testing.T) {
	mockData := []domain.AddonMetadata{
		{ID: "1", Name: "Addon One"},
		{ID: "2", Name: "Addon Two"},
	}
	underlying := &mockProvider{catalogData: mockData}
	cache := catalog.New(underlying, 100*time.Millisecond)

	// First call should fetch
	cat, err := cache.GetCatalog(domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(cat) != 2 || cat[0].Name != "Addon One" {
		t.Errorf("unexpected catalog content: %v", cat)
	}
	if underlying.getCatalogCalls != 1 {
		t.Errorf("expected 1 call to GetCatalog, got %d", underlying.getCatalogCalls)
	}

	// Second call should be cached
	cat, err = cache.GetCatalog(domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if underlying.getCatalogCalls != 1 {
		t.Errorf("expected still 1 call to GetCatalog, got %d", underlying.getCatalogCalls)
	}

	// Wait for TTL expiration
	time.Sleep(150 * time.Millisecond)

	// Third call should fetch again
	cat, err = cache.GetCatalog(domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if underlying.getCatalogCalls != 2 {
		t.Errorf("expected 2 calls to GetCatalog after TTL, got %d", underlying.getCatalogCalls)
	}
}

func TestCatalogCache_GetAddon(t *testing.T) {
	mockData := []domain.AddonMetadata{
		{ID: "1", Name: "Addon One"},
	}
	underlying := &mockProvider{catalogData: mockData}
	cache := catalog.New(underlying, 1*time.Hour)

	// Get addon should always fallback to underlying
	addon, err := cache.GetAddon("1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if addon.Name != "Fallback" {
		t.Errorf("expected 'Fallback', got '%s'", addon.Name)
	}
}

func TestCatalogCache_Search(t *testing.T) {
	mockData := []domain.AddonMetadata{
		{ID: "1", Name: "Awesome Addon"},
		{ID: "2", Name: "Boring Library"},
	}
	underlying := &mockProvider{catalogData: mockData}
	cache := catalog.New(underlying, 1*time.Hour)

	results, err := cache.Search("awesome", domain.ProviderInfo{})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(results) != 1 || results[0].ID != "1" {
		t.Errorf("expected 1 result (Awesome Addon), got %v", results)
	}
}

func TestCatalogCache_FetchErrorFallback(t *testing.T) {
	underlying := &mockProvider{catalogErr: errors.New("network error")}
	cache := catalog.New(underlying, 1*time.Hour)

	_, err := cache.GetCatalog(domain.ProviderInfo{})
	if err == nil {
		t.Error("expected error, got nil")
	}

	// GetAddon should fall back to underlying's GetAddon on catalog fetch error
	addon, err := cache.GetAddon("555")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if addon.Name != "Fallback" {
		t.Errorf("expected fallback even on catalog fetch error, got '%s'", addon.Name)
	}
}

func TestCatalogCache_Delegation(t *testing.T) {
	mockData := []domain.AddonMetadata{{ID: "1", Name: "Addon"}}
	underlying := &mockProvider{catalogData: mockData}
	cache := catalog.New(underlying, 1*time.Hour)

	if cache.Name() != "catalog-cache" {
		t.Errorf("Expected Name 'catalog-cache', got %q", cache.Name())
	}

	_, _ = cache.Download("1")
	_, _ = cache.GetUpdates(nil, nil)
	_, _ = cache.CheckUpdate(domain.Addon{})
	_, _ = cache.GetChangeLog("1")
	cache.ClearCache()
}
