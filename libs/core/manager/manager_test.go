package manager_test

import (
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/manager"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// MockProvider implements the AddonProvider interface for testing.
type MockProvider struct {
	addons  map[string]domain.AddonMetadata
	updates map[string]domain.AddonMetadata
}

func (m *MockProvider) Name() string { return "mock" }
func (m *MockProvider) Search(q string) ([]domain.AddonMetadata, error) { return nil, nil }
func (m *MockProvider) GetAddon(id string) (domain.AddonMetadata, error) { return m.addons[id], nil }
func (m *MockProvider) Download(id string) ([]byte, error) { return []byte("mock-zip"), nil }
func (m *MockProvider) GetUpdates(installed []domain.Addon, onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	var result []domain.AddonMetadata
	for _, inst := range installed {
		if update, ok := m.updates[inst.Metadata.ID]; ok {
			result = append(result, update)
		}
	}
	return result, nil
}
func (m *MockProvider) CheckUpdate(addon domain.Addon) (*domain.AddonMetadata, error) { return nil, nil }
func (m *MockProvider) GetChangeLog(id string) (string, error) { return "", nil }
func (m *MockProvider) ClearCache() {}

// MockStore implements the LocalStorer interface for testing.
type MockStore struct {
	installed []domain.Addon
	installedCount int
}

func (m *MockStore) ListInstalled() ([]domain.Addon, error) { return m.installed, nil }
func (m *MockStore) Install(meta domain.AddonMetadata, bytes []byte) error {
	m.installedCount++
	return nil
}
func (m *MockStore) Remove(id string) error { return nil }
func (m *MockStore) GetConfig() (store.Config, error) { return store.Config{}, nil }
func (m *MockStore) SaveConfig(cfg store.Config) error { return nil }
func (m *MockStore) UpdateAddonMetadata(addon domain.Addon) error { return nil }
func (m *MockStore) GetActiveContext() string { return "Default" }
func (m *MockStore) SetActiveContext(name string) error { return nil }

func TestManagerInstall(t *testing.T) {
	provider := &MockProvider{
		addons: map[string]domain.AddonMetadata{
			"1": {ID: "1", Name: "Mock Addon"},
		},
	}
	store := &MockStore{}

	mgr := manager.New(provider, store)

	_, err := mgr.Install("1")
	if err != nil {
		t.Fatalf("Failed to install: %v", err)
	}
	
	if store.installedCount != 1 {
		t.Errorf("Expected 1 addon installed, got %d", store.installedCount)
	}
}

func TestManagerGetDependents(t *testing.T) {
	provider := &MockProvider{}
	store := &MockStore{
		installed: []domain.Addon{
			{Metadata: domain.AddonMetadata{ID: "1", Name: "Addon A", Dependencies: []string{"LibAddonMenu-2.0"}}},
			{Metadata: domain.AddonMetadata{ID: "2", Name: "Addon B", Dependencies: []string{"LibCustomMenu", "LibAddonMenu-2.0"}}},
			{Metadata: domain.AddonMetadata{ID: "3", Name: "Addon C", Dependencies: []string{"LibGPS"}}},
		},
	}

	mgr := manager.New(provider, store)
	
	deps, err := mgr.GetDependents("libaddonmenu-2.0")
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}

	if len(deps) != 2 {
		t.Errorf("Expected 2 dependents, got %d", len(deps))
	}
}
