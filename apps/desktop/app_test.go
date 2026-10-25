package main

import (
	"strings"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestApp_GetVersion(t *testing.T) {
	app := &App{}
	version := app.GetVersion()
	if version == "" {
		t.Error("Expected non-empty version")
	}
}

func TestApp_GetAppChangelog(t *testing.T) {
	app := &App{}
	changelog, err := app.GetAppChangelog()
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}
	if !strings.Contains(changelog, "desktop-backend") && !strings.Contains(changelog, "##") {
		t.Errorf("Expected desktop changelog content, got: %q", changelog[:min(len(changelog), 100)])
	}
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

type mockStore struct {
	cfg       store.Config
	installed []domain.Addon
}

func (m *mockStore) ListInstalled() ([]domain.Addon, error) {
	return m.installed, nil
}
func (m *mockStore) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	return nil
}
func (m *mockStore) Remove(id string) error {
	return nil
}
func (m *mockStore) UpdateAddonMetadata(addon domain.Addon) error {
	return nil
}
func (m *mockStore) GetConfig() (store.Config, error) {
	return m.cfg, nil
}
func (m *mockStore) SaveConfig(cfg store.Config) error {
	m.cfg = cfg
	return nil
}
func (m *mockStore) GetActiveContext() string {
	return "Live"
}
func (m *mockStore) SetActiveContext(name string) error {
	return nil
}

type mockProvider struct{}

func (m *mockProvider) Name() string { return "mock" }
func (m *mockProvider) GetProviders() []domain.ProviderInfo { return nil }
func (m *mockProvider) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) GetAddon(id string) (domain.AddonMetadata, error) {
	return domain.AddonMetadata{}, nil
}
func (m *mockProvider) Download(id string) ([]byte, error) {
	return nil, nil
}
func (m *mockProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) CheckUpdate(local domain.Addon) (*domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) GetChangeLog(id string) (string, error) {
	return "", nil
}
func (m *mockProvider) ClearCache() {}
func (m *mockProvider) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	return nil, nil
}
func (m *mockProvider) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	return nil, nil
}

func TestGetAddonShareLinks_DirectWhenShortenerDisabled(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			ShareShortenerEnabled: false,
		},
	}

	app := &App{
		storer: mock,
	}

	links, err := app.GetAddonShareLinks("1234")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	expectedWeb := "https://apps.bherville.com/mundus/s/a/1234"
	if links.Web != expectedWeb {
		t.Errorf("expected direct web link %q, got %q", expectedWeb, links.Web)
	}

	expectedURI := "mundus://install/1234"
	if links.URI != expectedURI {
		t.Errorf("expected URI %q, got %q", expectedURI, links.URI)
	}
}

func TestGetInstalledShareLinks_DirectWhenShortenerDisabled(t *testing.T) {
	mock := &mockStore{
		cfg: store.Config{
			ShareShortenerEnabled: false,
		},
		installed: []domain.Addon{
			{
				Metadata: domain.AddonMetadata{
					ID:   "100",
					Name: "Addon A",
				},
			},
			{
				Metadata: domain.AddonMetadata{
					ID:   "200",
					Name: "Addon B",
				},
			},
		},
	}

	addonMgr := manager.New(&mockProvider{}, mock)
	app := &App{
		storer: mock,
		addonm: addonMgr,
	}

	links, err := app.GetInstalledShareLinks()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if !strings.HasPrefix(links.Web, "https://apps.bherville.com/mundus/s/l?") {
		t.Errorf("expected direct web link starting with https://apps.bherville.com/mundus/s/l?, got %q", links.Web)
	}
	if !strings.Contains(links.Web, "ids=100%2C200") && !strings.Contains(links.Web, "ids=100,200") {
		t.Errorf("expected addon ids in query param, got %q", links.Web)
	}
	if !strings.HasPrefix(links.URI, "mundus://import?") {
		t.Errorf("expected URI starting with mundus://import?, got %q", links.URI)
	}
	if links.Count != 2 {
		t.Errorf("expected Count = 2, got %d", links.Count)
	}
}
