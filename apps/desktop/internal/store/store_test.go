package store

import (
	"os"
	"path/filepath"
	"testing"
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
