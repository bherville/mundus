package store

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/spf13/viper"
)

func TestParseManifest(t *testing.T) {
	// Create a temporary directory and a dummy manifest file
	tmpDir, err := os.MkdirTemp("", "mundus_test")
	if err != nil {
		t.Fatalf("Failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	manifestPath := filepath.Join(tmpDir, "DummyAddon.txt")
	manifestContent := `## Title: Dummy Addon
## Version: 1.2.3
## Author: TestAuthor
## Description: A dummy addon for testing

-- Some lua code below that should be ignored
local dummy = 1
`
	if err := os.WriteFile(manifestPath, []byte(manifestContent), 0644); err != nil {
		t.Fatalf("Failed to write dummy manifest: %v", err)
	}

	info, err := ParseManifest(manifestPath)
	if err != nil {
		t.Fatalf("ParseManifest failed: %v", err)
	}

	if info.Title != "Dummy Addon" {
		t.Errorf("Expected Title 'Dummy Addon', got %q", info.Title)
	}
	if info.Version != "1.2.3" {
		t.Errorf("Expected Version '1.2.3', got %q", info.Version)
	}
	if info.Author != "TestAuthor" {
		t.Errorf("Expected Author 'TestAuthor', got %q", info.Author)
	}
	if info.Description != "A dummy addon for testing" {
		t.Errorf("Expected Description 'A dummy addon for testing', got %q", info.Description)
	}
}

func TestConfigSaveLoad(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test_config")
	if err != nil {
		t.Fatalf("Failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	configPath := filepath.Join(tmpDir, "config.json")
	store := &LocalStore{
		configPath: configPath,
	}

	viper.Reset()
	viper.SetConfigFile(configPath)
	viper.SetDefault("active_backend", "esoui")

	// Should return default if missing
	cfg, err := store.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed on missing file: %v", err)
	}
	if cfg.ActiveBackend != "esoui" {
		t.Errorf("Expected default active backend to be 'esoui', got %q", cfg.ActiveBackend)
	}

	// Save custom config
	cfg.AddonPath = "/test/path"
	cfg.APIKeys["esoui"] = "test-token"
	
	if err := store.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	// Load and verify
	loadedCfg, err := store.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed on existing file: %v", err)
	}
	if loadedCfg.AddonPath != "/test/path" {
		t.Errorf("Expected AddonPath '/test/path', got %q", loadedCfg.AddonPath)
	}
	if loadedCfg.APIKeys["esoui"] != "test-token" {
		t.Errorf("Expected API key 'test-token', got %q", loadedCfg.APIKeys["esoui"])
	}
}

func TestContextManagement(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test_context")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	configPath := filepath.Join(tmpDir, "config.json")
	store := &LocalStore{
		configPath: configPath,
	}

	viper.Reset()
	viper.SetConfigFile(configPath)

	cfg, _ := store.GetConfig()
	if cfg.Contexts == nil {
		cfg.Contexts = make(map[string]Context)
	}
	cfg.Contexts["TestCtx"] = Context{Name: "TestCtx", AddonPath: filepath.Join(tmpDir, "AddOns")}
	store.SaveConfig(cfg)

	err = store.SetActiveContext("TestCtx")
	if err != nil {
		t.Fatalf("Failed to set context: %v", err)
	}

	if store.GetActiveContext() != "TestCtx" {
		t.Errorf("Expected active context 'TestCtx', got %q", store.GetActiveContext())
	}
	
	if store.addonPath != filepath.Join(tmpDir, "AddOns") {
		t.Errorf("Expected addonPath %q, got %q", filepath.Join(tmpDir, "AddOns"), store.addonPath)
	}

	err = store.SetActiveContext("NonExistent")
	if err == nil {
		t.Errorf("Expected error setting non-existent context")
	}
}

func TestLocalStore_ListInstalled(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test_list")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	store := &LocalStore{
		addonPath: addonDir,
	}

	// Create unmanaged addon
	unmanagedDir := filepath.Join(addonDir, "DummyUnmanaged")
	os.MkdirAll(unmanagedDir, 0755)
	os.WriteFile(filepath.Join(unmanagedDir, "DummyUnmanaged.txt"), []byte("## Title: Dummy Unmanaged\n## Version: 1.0"), 0644)

	// Create managed addon
	managedDir := filepath.Join(addonDir, "DummyManaged")
	os.MkdirAll(managedDir, 0755)
	os.WriteFile(filepath.Join(managedDir, "mundus.json"), []byte(`{"id":"123","name":"Dummy Managed","version":"2.0"}`), 0644)

	addons, err := store.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}

	if len(addons) != 2 {
		t.Fatalf("Expected 2 addons, got %d", len(addons))
	}

	var managedFound, unmanagedFound bool
	for _, a := range addons {
		if a.Metadata.Name == "Dummy Managed" {
			managedFound = true
			if a.Status != "installed" {
				t.Errorf("Expected managed addon status 'installed', got %q", a.Status)
			}
		} else if a.Metadata.Name == "Dummy Unmanaged" {
			unmanagedFound = true
			if a.Status != "Unmanaged" {
				t.Errorf("Expected unmanaged addon status 'Unmanaged', got %q", a.Status)
			}
		}
	}

	if !managedFound || !unmanagedFound {
		t.Errorf("Did not find both managed and unmanaged addons")
	}
}

