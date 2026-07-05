package provider

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestGetProviderCacheDir(t *testing.T) {
	// Setup custom home/config dirs
	tmpDir, err := os.MkdirTemp("", "mundus_provider_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir) // Windows override
	t.Setenv("HOME", tmpDir)        // Unix/macOS override

	// Set custom environment variable to control UserConfigDir on Unix
	t.Setenv("XDG_CONFIG_HOME", tmpDir)

	dir := GetProviderCacheDir("test-provider")
	if !strings.Contains(dir, filepath.Join("Mundus", "providers", "test-provider", "cache")) {
		t.Errorf("Expected path to contain 'Mundus/providers/test-provider/cache', got %q", dir)
	}
}

func TestClearProviderCacheDir(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_provider_clear_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("XDG_CONFIG_HOME", tmpDir)

	dir := GetProviderCacheDir("test-clear")
	err = os.MkdirAll(dir, 0755)
	if err != nil {
		t.Fatal(err)
	}

	testFile := filepath.Join(dir, "dummy.txt")
	err = os.WriteFile(testFile, []byte("test"), 0644)
	if err != nil {
		t.Fatal(err)
	}

	// Verify file exists
	if _, err := os.Stat(testFile); os.IsNotExist(err) {
		t.Fatal("Expected dummy.txt to exist before clearing")
	}

	err = ClearProviderCacheDir("test-clear")
	if err != nil {
		t.Errorf("Expected nil error from ClearProviderCacheDir, got %v", err)
	}

	// Verify file and directory are deleted
	if _, err := os.Stat(testFile); !os.IsNotExist(err) {
		t.Error("Expected dummy.txt to be deleted")
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Error("Expected cache directory to be deleted")
	}
}
