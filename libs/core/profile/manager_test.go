package profile

import (
	"os"
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type mockStorer struct {
	config  store.Config
	context string
	err     error
}

func (m *mockStorer) GetConfig() (store.Config, error) {
	return m.config, m.err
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

func TestManager_ListProfiles(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	// We might need to handle Windows USERPROFILE
	os.Setenv("USERPROFILE", tempDir)

	m := NewManager(&mockStorer{})

	// List without profiles
	profiles, err := m.ListProfiles()
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if len(profiles) != 0 {
		t.Fatalf("Expected empty profiles, got %d", len(profiles))
	}

	// Create a dummy manifest
	err = os.MkdirAll(filepath.Join(tempDir, ".mundus", "profiles"), 0755)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(tempDir, ".mundus", "profiles", "profiles.json"), []byte(`[{"id":"1","name":"Test","created_at":"2023-10-10T00:00:00Z"}]`), 0644)
	if err != nil {
		t.Fatal(err)
	}

	profiles, err = m.ListProfiles()
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if len(profiles) != 1 {
		t.Fatalf("Expected 1 profile, got %d", len(profiles))
	}
	if profiles[0].ID != "1" {
		t.Errorf("Expected ID '1', got %s", profiles[0].ID)
	}
}

func TestManager_DeleteProfile(t *testing.T) {
	tempDir := t.TempDir()
	os.Setenv("HOME", tempDir)
	os.Setenv("USERPROFILE", tempDir)

	m := NewManager(&mockStorer{})

	// Setup manifest with 1 profile
	err := os.MkdirAll(filepath.Join(tempDir, ".mundus", "profiles"), 0755)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(tempDir, ".mundus", "profiles", "profiles.json"), []byte(`[{"id":"1","name":"Test","created_at":"2023-10-10T00:00:00Z"}]`), 0644)
	if err != nil {
		t.Fatal(err)
	}
	// Setup profile file
	os.WriteFile(filepath.Join(tempDir, ".mundus", "profiles", "1.txt"), []byte("data"), 0644)

	err = m.DeleteProfile("1")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	profiles, _ := m.ListProfiles()
	if len(profiles) != 0 {
		t.Fatalf("Expected profile to be deleted")
	}
	
	if _, err := os.Stat(filepath.Join(tempDir, ".mundus", "profiles", "1.txt")); !os.IsNotExist(err) {
		t.Fatalf("Expected file to be deleted")
	}
}
