package backup

import (
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type mockStorer struct {
	config  store.Config
	context string
}

func (m *mockStorer) GetConfig() (store.Config, error) {
	return m.config, nil
}

func (m *mockStorer) SaveConfig(config store.Config) error {
	return nil
}

func (m *mockStorer) GetActiveContext() string {
	return m.context
}

func (m *mockStorer) SetActiveContext(name string) error {
	return nil
}

func (m *mockStorer) ListInstalled() ([]domain.Addon, error) {
	return nil, nil
}

func (m *mockStorer) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	return nil
}

func (m *mockStorer) Remove(id string) error {
	return nil
}

func (m *mockStorer) UpdateAddonMetadata(addon domain.Addon) error {
	return nil
}

func TestManager_GetBackupPath(t *testing.T) {
	mock := &mockStorer{
		config: store.Config{
			BackupPath: "/tmp/backups",
		},
		context: "Live",
	}

	m := NewManager(mock)

	path, err := m.GetBackupPath()
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	expected := filepath.Join("/tmp/backups", "Live")
	if path != expected {
		t.Errorf("Expected path %s, got %s", expected, path)
	}
}

func TestManager_GetBackupPath_CloudProvider(t *testing.T) {
	mock := &mockStorer{
		config: store.Config{
			CloudProvider: "gdrive",
		},
		context: "Live",
	}

	m := NewManager(mock)

	_, err := m.GetBackupPath()
	if err == nil {
		t.Fatalf("Expected error for cloud provider, got nil")
	}
}
