package store

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

func TestParseDependsOnField(t *testing.T) {
	cases := []struct {
		name     string
		input    string
		expected []string
	}{
		{
			name:     "empty string",
			input:    "",
			expected: nil,
		},
		{
			name:     "single dependency no constraint",
			input:    "LibAddonMenu-2.0",
			expected: []string{"LibAddonMenu-2.0"},
		},
		{
			name:     "multiple dependencies",
			input:    "LibAddonMenu-2.0 LibMediaProvider-1.0 LibCustomMenu",
			expected: []string{"LibAddonMenu-2.0", "LibMediaProvider-1.0", "LibCustomMenu"},
		},
		{
			name:     "strips >= version constraint",
			input:    "LibAddonMenu-2.0>=31",
			expected: []string{"LibAddonMenu-2.0"},
		},
		{
			name:     "strips <= version constraint",
			input:    "LibFoo<=10",
			expected: []string{"LibFoo"},
		},
		{
			name:     "strips == version constraint",
			input:    "LibBar==5",
			expected: []string{"LibBar"},
		},
		{
			name:     "mixed constraints and plain names",
			input:    "LibAddonMenu-2.0>=31 DariansUtilities LibMediaProvider-1.0",
			expected: []string{"LibAddonMenu-2.0", "DariansUtilities", "LibMediaProvider-1.0"},
		},
		{
			name:     "extra whitespace is ignored",
			input:    "  LibFoo   LibBar  ",
			expected: []string{"LibFoo", "LibBar"},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := ParseDependsOnField(tc.input)
			if len(got) != len(tc.expected) {
				t.Fatalf("ParseDependsOnField(%q) = %v, want %v", tc.input, got, tc.expected)
			}
			for i := range got {
				if got[i] != tc.expected[i] {
					t.Errorf("ParseDependsOnField(%q)[%d] = %q, want %q", tc.input, i, got[i], tc.expected[i])
				}
			}
		})
	}
}

func TestListInstalled_BundledDepsFiltered(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test_bundled")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	s := &LocalStore{addonPath: addonDir}

	// CombatMetronome: managed addon that bundles helpers at different depths.
	mainDir := filepath.Join(addonDir, "CombatMetronome")
	os.MkdirAll(mainDir, 0755)
	os.WriteFile(filepath.Join(mainDir, "mundus.json"), []byte(`{"id":"2373","name":"Combat Metronome"}`), 0644)
	os.WriteFile(filepath.Join(mainDir, "CombatMetronome.txt"), []byte(
		"## Title: Combat Metronome\n## DependsOn: DariansUtilities LibAddonMenu-2.0 LibCInteraction LibReallyMissing\n",
	), 0644)
	// DariansUtilities is a direct sub-folder (one level deep).
	os.MkdirAll(filepath.Join(mainDir, "DariansUtilities"), 0755)
	// LibCInteraction is nested deeper under a libs/ sub-directory.
	os.MkdirAll(filepath.Join(mainDir, "libs", "LibCInteraction"), 0755)

	// LibAddonMenu-2.0 is a separately installed top-level library.
	libDir := filepath.Join(addonDir, "LibAddonMenu-2.0")
	os.MkdirAll(libDir, 0755)
	os.WriteFile(filepath.Join(libDir, "LibAddonMenu-2.0.txt"), []byte("## Title: LibAddonMenu-2.0\n"), 0644)

	// LibReallyMissing is declared but not present anywhere — it should survive.

	addons, err := s.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}

	var main *domain.AddonMetadata
	for i := range addons {
		if addons[i].Metadata.ID == "2373" {
			main = &addons[i].Metadata
			break
		}
	}
	if main == nil {
		t.Fatal("CombatMetronome not found in installed list")
	}

	depSet := make(map[string]bool)
	for _, d := range main.Dependencies {
		depSet[d] = true
	}

	// Direct bundled sub-folder — must be filtered.
	if depSet["DariansUtilities"] {
		t.Error("DariansUtilities should have been filtered (direct bundled sub-folder)")
	}
	// Deeply nested bundled library — must be filtered.
	if depSet["LibCInteraction"] {
		t.Error("LibCInteraction should have been filtered (nested bundled sub-folder)")
	}
	// Top-level installed library — must NOT be filtered (kept to build the dependency graph).
	if !depSet["LibAddonMenu-2.0"] {
		t.Error("LibAddonMenu-2.0 should NOT have been filtered (installed top-level folder)")
	}
	// Genuinely missing dependency — must survive.
	if !depSet["LibReallyMissing"] {
		t.Error("LibReallyMissing should remain as it is not installed anywhere")
	}
}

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

func TestLocalStore_InstallRemoveUpdate(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "store_install_remove")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	s := &LocalStore{
		addonPath: addonDir,
	}

	zipBytes := createMockZip(map[string]string{
		"DummyAddon/DummyAddon.txt": "## Title: Dummy Addon\n## Version: 1.0\n",
		"DummyAddon/DummyAddon.lua": "local a = 1",
	})

	metadata := domain.AddonMetadata{
		ID:      "999",
		Name:    "Dummy Addon",
		Version: "1.0",
	}

	// Install
	err = s.Install(metadata, zipBytes)
	if err != nil {
		t.Fatalf("Install failed: %v", err)
	}

	// Verify mundus.json
	metaPath := filepath.Join(addonDir, "DummyAddon", "mundus.json")
	if _, err := os.Stat(metaPath); os.IsNotExist(err) {
		t.Error("Expected mundus.json to be created")
	}

	// Update Addon Metadata
	metadata.Version = "2.0"
	err = s.UpdateAddonMetadata(domain.Addon{
		Metadata:      metadata,
		InstalledPath: filepath.Join(addonDir, "DummyAddon"),
	})
	if err != nil {
		t.Fatalf("UpdateAddonMetadata failed: %v", err)
	}

	// Verify update
	data, _ := os.ReadFile(metaPath)
	var loadedMeta domain.AddonMetadata
	json.Unmarshal(data, &loadedMeta)
	if loadedMeta.Version != "2.0" {
		t.Errorf("Expected updated version '2.0', got %q", loadedMeta.Version)
	}

	// Remove
	err = s.Remove("999")
	if err != nil {
		t.Fatalf("Remove failed: %v", err)
	}

	// Verify directory is deleted
	if _, err := os.Stat(filepath.Join(addonDir, "DummyAddon")); !os.IsNotExist(err) {
		t.Error("Expected DummyAddon directory to be deleted")
	}
}

func TestLocalStore_ZipSlip(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "zip_slip")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	s := &LocalStore{
		addonPath: tmpDir,
	}

	zipBytes := createMockZip(map[string]string{
		"../outside.txt": "evil content",
	})

	err = s.Install(domain.AddonMetadata{ID: "1"}, zipBytes)
	if err == nil {
		t.Error("Expected Install to fail with ZipSlip path traversal error, got nil")
	}
}

func TestLocalStore_NewLocalStore_And_Detection(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "new_store_detect")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("AppData", filepath.Join(tmpDir, ".config")) // Added for Windows os.UserConfigDir() compatibility

	// Create expected folder structure for detection
	// We handle linux candidates
	liveAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "AddOns")
	os.MkdirAll(liveAddonDir, 0755)

	ptsAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "pts", "AddOns")
	os.MkdirAll(ptsAddonDir, 0755)

	// Create expected config dir
	configDir := filepath.Join(tmpDir, ".config")
	os.MkdirAll(configDir, 0755)

	// Test NewLocalStore (which does auto-detection)
	s, err := NewLocalStore()
	if err != nil {
		t.Fatalf("NewLocalStore failed: %v", err)
	}

	if s.GetActiveContext() != "Live" {
		t.Errorf("Expected default active context 'Live', got %q", s.GetActiveContext())
	}

	// Test SetActiveContext with exact match
	err = s.SetActiveContext("Live")
	if err != nil {
		t.Errorf("SetActiveContext Live failed: %v", err)
	}

	// Manually add PTS context to config
	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatal(err)
	}
	cfg.Contexts["PTS"] = Context{Name: "PTS", AddonPath: ptsAddonDir}
	err = s.SaveConfig(cfg)
	if err != nil {
		t.Fatal(err)
	}

	// Test SetActiveContext case-insensitive fallback
	err = s.SetActiveContext("pts")
	if err != nil {
		t.Errorf("SetActiveContext pts failed: %v", err)
	}
	if s.GetActiveContext() != "pts" {
		t.Errorf("Expected active context 'pts', got %q", s.GetActiveContext())
	}

	// Test SetActiveContext not found error
	err = s.SetActiveContext("NonExistentContext")
	if err == nil {
		t.Error("Expected SetActiveContext to fail with not found error, got nil")
	}

	// Test GetConfig / SaveConfig
	cfg, err = s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}
	cfg.CatalogCacheTTL = 60
	cfg.LastSeenAppVersion = "0.39.2"
	cfg.SuppressedPrompts["whats_new"] = true
	err = s.SaveConfig(cfg)
	if err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	// Verify persistence of LastSeenAppVersion and SuppressedPrompts
	cfgReloaded, err := s.GetConfig()
	if err != nil {
		t.Fatalf("Reloading config failed: %v", err)
	}
	if cfgReloaded.LastSeenAppVersion != "0.39.2" {
		t.Errorf("Expected LastSeenAppVersion '0.39.2', got %q", cfgReloaded.LastSeenAppVersion)
	}
	if !cfgReloaded.SuppressedPrompts["whats_new"] {
		t.Errorf("Expected SuppressedPrompts['whats_new'] to be true")
	}

	// Test ProfileLinks case preservation (preventing Viper lowercasing bug)
	cfgReloaded.ProfileLinks = map[string]string{
		"char:NA Megaserver-SuperHealer": "prof-123",
		"account:@MyESOAccount":         "prof-456",
	}
	if err := s.SaveConfig(cfgReloaded); err != nil {
		t.Fatalf("SaveConfig with ProfileLinks failed: %v", err)
	}
	cfgWithLinks, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after saving ProfileLinks failed: %v", err)
	}
	if cfgWithLinks.ProfileLinks["char:NA Megaserver-SuperHealer"] != "prof-123" {
		t.Errorf("Expected exact case 'char:NA Megaserver-SuperHealer' to be preserved, got map: %+v", cfgWithLinks.ProfileLinks)
	}
	if cfgWithLinks.ProfileLinks["account:@MyESOAccount"] != "prof-456" {
		t.Errorf("Expected exact case 'account:@MyESOAccount' to be preserved, got map: %+v", cfgWithLinks.ProfileLinks)
	}
}

func TestLocalStore_GetAvailableDrives(t *testing.T) {
	drives := GetAvailableDrives()
	if len(drives) == 0 {
		t.Error("Expected at least one drive/root path")
	}
}

func TestInitViper(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "viper_init_migration")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)
	t.Setenv("AppData", filepath.Join(tmpDir, ".config")) // Added for Windows os.UserConfigDir() compatibility

	// 1. Create old config dir and files for migration
	oldDir := filepath.Join(tmpDir, ".mundus")
	os.MkdirAll(oldDir, 0755)
	os.WriteFile(filepath.Join(oldDir, "config.json"), []byte(`{"active_backend":"esoui"}`), 0644)
	os.WriteFile(filepath.Join(oldDir, "mundus.db"), []byte(`db-data`), 0644)

	// Reset viper global instance
	viper.Reset()

	// 2. Call InitViper
	err = InitViper()
	if err != nil {
		t.Fatalf("InitViper failed: %v", err)
	}

	// 3. Verify migration
	newConfigPath := filepath.Join(tmpDir, ".config", "Mundus", "config.json")
	if _, err := os.Stat(newConfigPath); os.IsNotExist(err) {
		t.Error("Expected config.json to be migrated to config directory")
	}

	newDbPath := filepath.Join(tmpDir, ".config", "Mundus", "mundus.db")
	if _, err := os.Stat(newDbPath); os.IsNotExist(err) {
		t.Error("Expected mundus.db to be migrated to config directory")
	}

	// Verify defaults
	if val := viper.GetString("active_backend"); val != "esoui" {
		t.Errorf("Expected active_backend 'esoui', got %q", val)
	}
}

func createMockZip(files map[string]string) []byte {
	var buf bytes.Buffer
	w := zip.NewWriter(&buf)
	for name, content := range files {
		f, _ := w.Create(name)
		f.Write([]byte(content))
	}
	w.Close()
	return buf.Bytes()
}

func TestPrivacyConfigDefaultsAndPersistence(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "privacy_config_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	configPath := filepath.Join(tmpDir, "config.json")
	s := &LocalStore{configPath: configPath}

	// 1. Missing file -> check defaults
	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig on missing file failed: %v", err)
	}
	if !cfg.ShareShortenerEnabled {
		t.Errorf("Expected default ShareShortenerEnabled = true, got false")
	}
	if !cfg.LoadRemoteMedia {
		t.Errorf("Expected default LoadRemoteMedia = true, got false")
	}
	if !cfg.AutoCheckAddonUpdates {
		t.Errorf("Expected default AutoCheckAddonUpdates = true, got false")
	}
	if !cfg.AutoCheckUpdates {
		t.Errorf("Expected default AutoCheckUpdates = true, got false")
	}

	// 2. Explicitly disable privacy settings and save
	cfg.ShareShortenerEnabled = false
	cfg.LoadRemoteMedia = false
	cfg.AutoCheckAddonUpdates = false
	cfg.AutoCheckUpdates = false

	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	// 3. Read back and verify persistence
	loaded, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after save failed: %v", err)
	}
	if loaded.ShareShortenerEnabled {
		t.Errorf("Expected loaded ShareShortenerEnabled = false, got true")
	}
	if loaded.LoadRemoteMedia {
		t.Errorf("Expected loaded LoadRemoteMedia = false, got true")
	}
	if loaded.AutoCheckAddonUpdates {
		t.Errorf("Expected loaded AutoCheckAddonUpdates = false, got true")
	}
	if loaded.AutoCheckUpdates {
		t.Errorf("Expected loaded AutoCheckUpdates = false, got true")
	}
}

func TestConcurrentConfigAccess(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	s := &LocalStore{
		basePath:   tmpDir,
		configPath: filepath.Join(tmpDir, "config.json"),
		addonPath:  addonDir,
	}

	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("Initial GetConfig failed: %v", err)
	}
	cfg.Contexts["Live"] = Context{Name: "Live", AddonPath: addonDir}
	cfg.DefaultContext = "Live"
	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("Initial SaveConfig failed: %v", err)
	}

	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func(id int) {
			defer wg.Done()
			for j := 0; j < 25; j++ {
				c, err := s.GetConfig()
				if err != nil {
					t.Errorf("GetConfig failed: %v", err)
					return
				}
				_ = s.GetActiveContext()
				if id == 0 && j%5 == 0 {
					c.LastSeenAppVersion = "0.41.0"
					_ = s.SaveConfig(c)
				}
				if id == 1 && j%7 == 0 {
					_ = s.SetActiveContext("Live")
				}
			}
		}(i)
	}
	wg.Wait()
}

// TestConfig_PrivacyServicesReflectionParity automatically enforces that every registered
// privacy service in libs/core/privacy/registry.go has a corresponding boolean field on
// store.Config with matching json/mapstructure tags and responds to opt-in/opt-out toggles.
func TestConfig_PrivacyServicesReflectionParity(t *testing.T) {
	cfgType := reflect.TypeOf(Config{})

	for _, svc := range privacy.AllServices() {
		var matchedField *reflect.StructField
		for i := 0; i < cfgType.NumField(); i++ {
			sf := cfgType.Field(i)
			jsonTag := strings.Split(sf.Tag.Get("json"), ",")[0]
			mapTag := strings.Split(sf.Tag.Get("mapstructure"), ",")[0]
			if jsonTag == svc.ConfigKey && mapTag == svc.ConfigKey {
				matchedField = &sf
				break
			}
		}

		if matchedField == nil {
			t.Fatalf("privacy service %q (ConfigKey=%q) does not have a matching field on store.Config with json:%q and mapstructure:%q tags",
				svc.ID, svc.ConfigKey, svc.ConfigKey, svc.ConfigKey)
		}

		if matchedField.Type.Kind() != reflect.Bool {
			t.Fatalf("privacy service %q field %s on store.Config must be a bool, got %s",
				svc.ID, matchedField.Name, matchedField.Type.Kind())
		}

		// Verify toggling true -> enabled, false -> disabled
		var cfg Config
		val := reflect.ValueOf(&cfg).Elem().FieldByName(matchedField.Name)

		val.SetBool(true)
		if !cfg.IsServiceEnabled(svc.ID) {
			t.Errorf("Config.IsServiceEnabled(%q) returned false when %s=true", svc.ID, matchedField.Name)
		}
		if !privacy.IsEnabled(cfg, svc.ID) {
			t.Errorf("privacy.IsEnabled(cfg, %q) returned false when %s=true", svc.ID, matchedField.Name)
		}

		val.SetBool(false)
		if cfg.IsServiceEnabled(svc.ID) {
			t.Errorf("Config.IsServiceEnabled(%q) returned true when %s=false", svc.ID, matchedField.Name)
		}
		if privacy.IsEnabled(cfg, svc.ID) {
			t.Errorf("privacy.IsEnabled(cfg, %q) returned true when %s=false", svc.ID, matchedField.Name)
		}
	}
}

func TestLocalStore_MultiDirectoryInstallAndRemove(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test_multidir")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	if err := os.MkdirAll(addonDir, 0755); err != nil {
		t.Fatal(err)
	}

	s := &LocalStore{addonPath: addonDir}

	zipBytes := createMockZip(map[string]string{
		"SuperAddon/SuperAddon.txt": "## Title: Super Addon\n## Version: 1.0.0\n",
		"SuperAddon_Module1/Module1.txt": "## Title: Super Addon Module 1\n## Version: 1.0.0\n",
		"SuperAddon_Lib/LibSuper.txt": "## Title: LibSuper\n## Version: 1.0.0\n",
	})

	meta := domain.AddonMetadata{
		ID:      "4321",
		Name:    "Super Addon",
		Version: "1.0.0",
		Author:  "Tester",
	}

	if err := s.Install(meta, zipBytes); err != nil {
		t.Fatalf("Install failed: %v", err)
	}

	// Only SuperAddon (the primary dir) should have mundus.json with ID 4321
	primaryMetaPath := filepath.Join(addonDir, "SuperAddon", "mundus.json")
	if _, err := os.Stat(primaryMetaPath); os.IsNotExist(err) {
		t.Errorf("Expected primary directory to have mundus.json, but did not exist")
	}

	moduleMetaPath := filepath.Join(addonDir, "SuperAddon_Module1", "mundus.json")
	if _, err := os.Stat(moduleMetaPath); !os.IsNotExist(err) {
		t.Errorf("Expected secondary directory SuperAddon_Module1 not to have mundus.json")
	}

	libMetaPath := filepath.Join(addonDir, "SuperAddon_Lib", "mundus.json")
	if _, err := os.Stat(libMetaPath); !os.IsNotExist(err) {
		t.Errorf("Expected secondary directory SuperAddon_Lib not to have mundus.json")
	}

	installed, err := s.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}

	// Verify only 1 addon has ID "4321"
	var matchedCount int
	for _, a := range installed {
		if a.Metadata.ID == "4321" {
			matchedCount++
			if a.Metadata.Name != "Super Addon" {
				t.Errorf("Expected primary addon name 'Super Addon', got %q", a.Metadata.Name)
			}
		}
	}
	if matchedCount != 1 {
		t.Errorf("Expected exactly 1 addon with ID '4321', found %d", matchedCount)
	}

	// Test Remove removes matching addon
	if err := s.Remove("4321"); err != nil {
		t.Fatalf("Remove failed: %v", err)
	}

	if _, err := os.Stat(filepath.Join(addonDir, "SuperAddon")); !os.IsNotExist(err) {
		t.Errorf("Expected SuperAddon directory to be deleted on Remove")
	}
}

func TestListInstalled_CompanionAddonSelfHealing(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	// Create !MundusProfiler with a local .txt manifest and a corrupted/conflict mundus.json
	profilerDir := filepath.Join(addonDir, "!MundusProfiler")
	os.MkdirAll(profilerDir, 0755)
	manifestContent := "## Title: Mundus Profiler\n## Author: Bherville\n## Version: 0.30.6\n## Description: Captures real addon load times.\nMundusProfiler.lua\n"
	os.WriteFile(filepath.Join(profilerDir, "!MundusProfiler.txt"), []byte(manifestContent), 0644)
	corruptedMeta := `{"name":"Mundus Profiler","has_conflict":true,"conflicts":[]}`
	os.WriteFile(filepath.Join(profilerDir, "mundus.json"), []byte(corruptedMeta), 0644)

	s := &LocalStore{
		basePath:  tmpDir,
		addonPath: addonDir,
	}

	installed, err := s.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}

	if len(installed) != 1 {
		t.Fatalf("Expected 1 installed addon, got %d", len(installed))
	}

	addon := installed[0]
	if addon.Status != domain.StatusInstalled {
		t.Errorf("Expected StatusInstalled, got %s", addon.Status)
	}
	if addon.Metadata.ID != "mundus:mundus-profiler" {
		t.Errorf("Expected ID 'mundus:mundus-profiler', got %s", addon.Metadata.ID)
	}
	if addon.Metadata.Author != "Bherville" {
		t.Errorf("Expected Author 'Bherville', got %s", addon.Metadata.Author)
	}
	if addon.Metadata.Version != "0.30.6" {
		t.Errorf("Expected Version '0.30.6', got %s", addon.Metadata.Version)
	}
	if addon.Metadata.ProviderName != "mundus" {
		t.Errorf("Expected ProviderName 'mundus', got %s", addon.Metadata.ProviderName)
	}
	if addon.Metadata.HasConflict {
		t.Errorf("Expected HasConflict false after self healing")
	}

	// Verify repaired mundus.json on disk
	data, err := os.ReadFile(filepath.Join(profilerDir, "mundus.json"))
	if err != nil {
		t.Fatalf("Failed to read repaired mundus.json: %v", err)
	}
	var repaired domain.AddonMetadata
	if err := json.Unmarshal(data, &repaired); err != nil {
		t.Fatalf("Failed to unmarshal repaired mundus.json: %v", err)
	}
	if repaired.Author != "Bherville" || repaired.ID != "mundus:mundus-profiler" {
		t.Errorf("Repaired mundus.json invalid: %+v", repaired)
	}
}

func TestListInstalled_BackfillManifestMetadataForConflictedAddon(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	customDir := filepath.Join(addonDir, "CustomAddon")
	os.MkdirAll(customDir, 0755)
	manifestContent := "## Title: Custom Addon\n## Author: CoolDev\n## Version: 1.2.3\n## Description: A helpful addon.\nCustomAddon.lua\n"
	os.WriteFile(filepath.Join(customDir, "CustomAddon.txt"), []byte(manifestContent), 0644)
	conflictedMeta := `{"name":"Custom Addon","has_conflict":true,"conflicts":[{"id":"999","name":"Custom Addon","author":"CoolDev"}]}`
	os.WriteFile(filepath.Join(customDir, "mundus.json"), []byte(conflictedMeta), 0644)

	s := &LocalStore{
		basePath:  tmpDir,
		addonPath: addonDir,
	}

	installed, err := s.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}

	if len(installed) != 1 {
		t.Fatalf("Expected 1 installed addon, got %d", len(installed))
	}

	addon := installed[0]
	if addon.Status != domain.StatusConflict {
		t.Errorf("Expected StatusConflict, got %s", addon.Status)
	}
	if addon.Metadata.Author != "CoolDev" {
		t.Errorf("Expected Author backfilled to 'CoolDev', got %q", addon.Metadata.Author)
	}
	if addon.Metadata.Version != "1.2.3" {
		t.Errorf("Expected Version backfilled to '1.2.3', got %q", addon.Metadata.Version)
	}
	if addon.Metadata.Description != "A helpful addon." {
		t.Errorf("Expected Description backfilled, got %q", addon.Metadata.Description)
	}
}

func TestListInstalled_DeduplicatesDuplicateAddonIDs(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	// Simulate Work Item #100: three folders with mundus.json pointing to ID "4095"
	// 1. EsoHubScanner
	scannerDir := filepath.Join(addonDir, "EsoHubScanner")
	os.MkdirAll(scannerDir, 0755)
	os.WriteFile(filepath.Join(scannerDir, "EsoHubScanner.txt"), []byte("## Title: ESO-Hub Scanner\n## Version: 1.0.0\n## Author: Woeler\n"), 0644)
	os.WriteFile(filepath.Join(scannerDir, "mundus.json"), []byte(`{"id":"4095","name":"ESO-Hub Trading","version":"1.0.0","install_date":100}`), 0644)

	// 2. EsoTradingHub
	tradingDir := filepath.Join(addonDir, "EsoTradingHub")
	os.MkdirAll(tradingDir, 0755)
	os.WriteFile(filepath.Join(tradingDir, "EsoTradingHub.txt"), []byte("## Title: ESO-Hub.com Trading Hub\n## Version: 0.2.7\n## Author: Woeler\n"), 0644)
	os.WriteFile(filepath.Join(tradingDir, "mundus.json"), []byte(`{"id":"4095","name":"ESO-Hub Trading","version":"0.2.7","install_date":200}`), 0644)

	// 3. LibEsoHubPrices (canonical)
	libDir := filepath.Join(addonDir, "LibEsoHubPrices")
	os.MkdirAll(libDir, 0755)
	os.WriteFile(filepath.Join(libDir, "LibEsoHubPrices.txt"), []byte("## Title: LibEsoHubPrices\n## Version: 2026.11.09\n## Author: Woeler\n"), 0644)
	os.WriteFile(filepath.Join(libDir, "mundus.json"), []byte(`{"id":"4095","name":"ESO-Hub Trading","version":"2026.11.09","install_date":300}`), 0644)

	s := &LocalStore{
		basePath:  tmpDir,
		addonPath: addonDir,
	}

	installed, err := s.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}

	if len(installed) != 3 {
		t.Fatalf("Expected 3 addons returned, got %d", len(installed))
	}

	// Verify only 1 addon is managed with ID "4095" and has newest install_date / canonical
	managedCount := 0
	unmanagedCount := 0
	for _, a := range installed {
		if a.Metadata.ID == "4095" {
			managedCount++
			if a.Status != domain.StatusInstalled {
				t.Errorf("Expected managed addon to have status installed, got %v", a.Status)
			}
			if filepath.Base(a.InstalledPath) != "LibEsoHubPrices" {
				t.Errorf("Expected LibEsoHubPrices to win deduplication, got %s", filepath.Base(a.InstalledPath))
			}
		} else {
			unmanagedCount++
			if a.Status != domain.StatusUnmanaged {
				t.Errorf("Expected non-winner to be Unmanaged, got %v", a.Status)
			}
		}
	}

	if managedCount != 1 {
		t.Errorf("Expected exactly 1 managed addon with ID 4095, got %d", managedCount)
	}
	if unmanagedCount != 2 {
		t.Errorf("Expected exactly 2 unmanaged addons, got %d", unmanagedCount)
	}

	// Verify erroneous mundus.json files were deleted on disk
	if _, err := os.Stat(filepath.Join(scannerDir, "mundus.json")); !os.IsNotExist(err) {
		t.Errorf("Expected EsoHubScanner/mundus.json to be deleted")
	}
	if _, err := os.Stat(filepath.Join(tradingDir, "mundus.json")); !os.IsNotExist(err) {
		t.Errorf("Expected EsoTradingHub/mundus.json to be deleted")
	}
	if _, err := os.Stat(filepath.Join(libDir, "mundus.json")); err != nil {
		t.Errorf("Expected LibEsoHubPrices/mundus.json to still exist: %v", err)
	}
}

func TestInstall_CleansUpExistingMundusJsonForSameID(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	os.MkdirAll(addonDir, 0755)

	// An existing wrongly-linked folder
	wrongDir := filepath.Join(addonDir, "OldWrongFolder")
	os.MkdirAll(wrongDir, 0755)
	os.WriteFile(filepath.Join(wrongDir, "mundus.json"), []byte(`{"id":"4095","name":"ESO-Hub Trading"}`), 0644)

	s := &LocalStore{
		basePath:  tmpDir,
		addonPath: addonDir,
	}

	// Create zip with LibEsoHubPrices
	buf := new(bytes.Buffer)
	zw := zip.NewWriter(buf)
	f, _ := zw.Create("LibEsoHubPrices/LibEsoHubPrices.txt")
	f.Write([]byte("## Title: LibEsoHubPrices\n"))
	zw.Close()

	err := s.Install(domain.AddonMetadata{
		ID:   "4095",
		Name: "ESO-Hub Trading",
	}, buf.Bytes())
	if err != nil {
		t.Fatalf("Install failed: %v", err)
	}

	// OldWrongFolder/mundus.json should be removed
	if _, err := os.Stat(filepath.Join(wrongDir, "mundus.json")); !os.IsNotExist(err) {
		t.Errorf("Expected OldWrongFolder/mundus.json to be removed")
	}

	// LibEsoHubPrices/mundus.json should exist
	if _, err := os.Stat(filepath.Join(addonDir, "LibEsoHubPrices", "mundus.json")); err != nil {
		t.Errorf("Expected LibEsoHubPrices/mundus.json to exist: %v", err)
	}
}

func TestListInstalled_DetectsMundusAdvisorWithoutMundusJson(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	advisorDir := filepath.Join(addonDir, "MundusAdvisor")
	if err := os.MkdirAll(advisorDir, 0755); err != nil {
		t.Fatal(err)
	}

	manifest := "## Title: Mundus Advisor\n## Author: Bherville\n## Version: 0.0.1\n"
	if err := os.WriteFile(filepath.Join(advisorDir, "MundusAdvisor.txt"), []byte(manifest), 0644); err != nil {
		t.Fatal(err)
	}

	s := &LocalStore{
		basePath:  tmpDir,
		addonPath: addonDir,
	}

	installed, err := s.ListInstalled()
	if err != nil {
		t.Fatalf("ListInstalled failed: %v", err)
	}
	if len(installed) != 1 {
		t.Fatalf("Expected 1 installed addon, got %d", len(installed))
	}

	addon := installed[0]
	if addon.Status != domain.StatusInstalled {
		t.Errorf("Expected StatusInstalled, got %s", addon.Status)
	}
	if addon.Metadata.ID != "mundus:mundus-advisor" {
		t.Errorf("Expected ID 'mundus:mundus-advisor', got %q", addon.Metadata.ID)
	}
	if addon.Metadata.Version != "0.0.1" {
		t.Errorf("Expected Version '0.0.1', got %q", addon.Metadata.Version)
	}
	if addon.Metadata.ProviderName != "mundus" {
		t.Errorf("Expected ProviderName 'mundus', got %q", addon.Metadata.ProviderName)
	}
}

func TestLocalStore_HiddenScopesAndCustomAccountsPersistence(t *testing.T) {
	tmpDir := t.TempDir()
	configPath := filepath.Join(tmpDir, "config.json")

	viper.Reset()
	s1 := &LocalStore{configPath: configPath}

	cfg, err := s1.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}

	cfg.HiddenScopes = []string{
		"char:NA Megaserver-RetiredOne",
		"char:NA Megaserver-RetiredTwo",
		"account:@OldAcc",
	}
	cfg.CustomAccounts = []domain.AccountScope{
		{
			Key:      "account:@CustomAcc",
			Name:     "@CustomAcc",
			IsCustom: true,
			IsHidden: true,
			Characters: []domain.CharacterScope{
				{
					Key:         "char:EU Megaserver-CustomChar",
					Server:      "EU Megaserver",
					Name:        "CustomChar",
					AccountName: "@CustomAcc",
					IsCustom:    true,
					IsHidden:    false,
				},
			},
		},
	}

	if err := s1.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	// Simulate full app restart with a fresh LocalStore and reset Viper state
	viper.Reset()
	s2 := &LocalStore{configPath: configPath}
	reloaded, err := s2.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after restart failed: %v", err)
	}

	if !reflect.DeepEqual(reloaded.HiddenScopes, cfg.HiddenScopes) {
		t.Fatalf("HiddenScopes mismatch after restart: got %v, want %v", reloaded.HiddenScopes, cfg.HiddenScopes)
	}
	if len(reloaded.CustomAccounts) != 1 ||
		!reloaded.CustomAccounts[0].IsCustom ||
		!reloaded.CustomAccounts[0].IsHidden ||
		len(reloaded.CustomAccounts[0].Characters) != 1 ||
		reloaded.CustomAccounts[0].Characters[0].AccountName != "@CustomAcc" ||
		!reloaded.CustomAccounts[0].Characters[0].IsCustom {
		t.Fatalf("CustomAccounts did not round-trip accurately: %+v", reloaded.CustomAccounts)
	}

	// Clear hidden scopes and verify both immediate GetConfig and fresh store reload reflect empty slice
	reloaded.HiddenScopes = []string{}
	if err := s2.SaveConfig(reloaded); err != nil {
		t.Fatalf("SaveConfig clearing HiddenScopes failed: %v", err)
	}

	immediate, err := s2.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after clearing failed: %v", err)
	}
	if len(immediate.HiddenScopes) != 0 {
		t.Fatalf("Expected empty HiddenScopes immediately after clear, got %v", immediate.HiddenScopes)
	}

	viper.Reset()
	s3 := &LocalStore{configPath: configPath}
	afterClearRestart, err := s3.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after restart following clear failed: %v", err)
	}
	if len(afterClearRestart.HiddenScopes) != 0 {
		t.Fatalf("Expected empty HiddenScopes after restart following clear, got %v", afterClearRestart.HiddenScopes)
	}
}

func TestConfig_AcknowledgedPrivacyServicesRoundTrip(t *testing.T) {
	tmpDir := t.TempDir()
	s := &LocalStore{configPath: filepath.Join(tmpDir, "config.json")}

	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("Initial GetConfig failed: %v", err)
	}
	cfg.SetupComplete = true
	cfg.AcknowledgedPrivacyServices = map[string]bool{
		"share_shortener": true,
		"app_updates":     true,
		"addon_updates":   true,
		"remote_media":    true,
		"weekly_vendors":  true,
		"social_sharing":  true,
		"feedback":        true,
		"mundus_account":  true,
	}
	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig initial failed: %v", err)
	}

	// Simulate acknowledging newly added cloud_backups service
	loaded, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after initial save failed: %v", err)
	}
	if unack := privacy.UnacknowledgedServices(loaded.AcknowledgedPrivacyServices); len(unack) != 1 || unack[0].ID != privacy.ServiceCloudBackups {
		t.Fatalf("Expected only cloud_backups unacknowledged, got %+v", unack)
	}

	loaded.AcknowledgedPrivacyServices[string(privacy.ServiceCloudBackups)] = true
	loaded.CloudBackupsEnabled = false
	loaded.FeedbackMetadataMode = "version_only"
	if err := s.SaveConfig(loaded); err != nil {
		t.Fatalf("SaveConfig after cloud_backups acknowledgment failed: %v", err)
	}

	reloaded, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig reload failed: %v", err)
	}
	if !reloaded.AcknowledgedPrivacyServices[string(privacy.ServiceCloudBackups)] {
		t.Fatalf("Expected cloud_backups to remain acknowledged after reload")
	}
	if unack := privacy.UnacknowledgedServices(reloaded.AcknowledgedPrivacyServices); len(unack) != 0 {
		t.Fatalf("Expected 0 unacknowledged services after reload, got %+v", unack)
	}
	if reloaded.CloudBackupsEnabled {
		t.Errorf("Expected CloudBackupsEnabled = false after reload, got true")
	}
	if reloaded.FeedbackMetadataMode != "version_only" {
		t.Errorf("Expected FeedbackMetadataMode = version_only, got %q", reloaded.FeedbackMetadataMode)
	}
}

func TestConfig_CharacterTagsPreservesKeyCasing(t *testing.T) {
	tmpDir := t.TempDir()
	s := &LocalStore{configPath: filepath.Join(tmpDir, "config.json")}

	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}
	if cfg.CharacterAutoSwitch.Enabled {
		t.Fatalf("expected CharacterAutoSwitch.Enabled to default to false")
	}

	charKey := "char:NA Megaserver-Valmorian"
	cfg.CharacterTags[charKey] = domain.CharacterTags{
		Role:        "dps",
		Environment: "pve",
	}
	cfg.CharacterAutoSwitch = domain.CharacterAutoSwitchConfig{
		Enabled: true,
		Mappings: map[string]string{
			"dps+pve": "profile-123",
		},
	}

	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	reloaded, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig reload failed: %v", err)
	}
	tags, ok := reloaded.CharacterTags[charKey]
	if !ok {
		t.Fatalf("expected mixed-case key %q in CharacterTags, got %+v", charKey, reloaded.CharacterTags)
	}
	if tags.Role != "dps" || tags.Environment != "pve" {
		t.Fatalf("unexpected reloaded tags: %+v", tags)
	}
	if !reloaded.CharacterAutoSwitch.Enabled || reloaded.CharacterAutoSwitch.Mappings["dps+pve"] != "profile-123" {
		t.Fatalf("unexpected reloaded CharacterAutoSwitch: %+v", reloaded.CharacterAutoSwitch)
	}
}

func TestConfig_AddonTagsAndCharacterTagsSlicePersistence(t *testing.T) {
	tmpDir := t.TempDir()
	configPath := filepath.Join(tmpDir, "config.json")
	s := &LocalStore{
		basePath:   tmpDir,
		configPath: configPath,
	}

	viper.Reset()
	t.Cleanup(viper.Reset)

	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}

	cfg.AddonTags["BanditsUserInterface"] = []string{"essential", "environment:pvp"}
	cfg.CharacterTags["char:NA Megaserver-TankMain"] = domain.CharacterTags{
		Tags:         []string{"role:tank", "environment:pve", "trial-ready"},
		TagsMigrated: true,
	}

	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	viper.Reset()
	s2 := &LocalStore{basePath: tmpDir, configPath: configPath}
	reloaded, err := s2.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig reload failed: %v", err)
	}

	addonTags, ok := reloaded.AddonTags["BanditsUserInterface"]
	if !ok || !reflect.DeepEqual(addonTags, []string{"essential", "environment:pvp"}) {
		t.Fatalf("expected mixed-case AddonTags to round-trip, got %+v", reloaded.AddonTags)
	}
	charTags, ok := reloaded.CharacterTags["char:NA Megaserver-TankMain"]
	if !ok || !charTags.TagsMigrated || !reflect.DeepEqual(charTags.Tags, []string{"role:tank", "environment:pve", "trial-ready"}) {
		t.Fatalf("expected CharacterTags slice to round-trip, got %+v", reloaded.CharacterTags)
	}
}

func TestConfig_MCPDefaultsAndPersistence(t *testing.T) {
	tmpDir := t.TempDir()
	configPath := filepath.Join(tmpDir, "config.json")
	s := &LocalStore{
		basePath:   tmpDir,
		configPath: configPath,
	}

	viper.Reset()
	t.Cleanup(viper.Reset)

	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}
	if cfg.MCPHTTPEnabled {
		t.Errorf("expected default MCPHTTPEnabled=false, got true")
	}
	if cfg.MCPAllowWrites {
		t.Errorf("expected default MCPAllowWrites=false, got true")
	}
	if cfg.MCPHTTPPort != 48321 {
		t.Errorf("expected default MCPHTTPPort=48321, got %d", cfg.MCPHTTPPort)
	}
	if cfg.MCPAuthToken != "" {
		t.Errorf("expected default MCPAuthToken='', got %q", cfg.MCPAuthToken)
	}

	cfg.MCPHTTPEnabled = true
	cfg.MCPHTTPPort = 49123
	cfg.MCPAuthToken = "secret-mcp-token-123"
	cfg.MCPAllowWrites = true

	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	loaded, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig after SaveConfig failed: %v", err)
	}
	if !loaded.MCPHTTPEnabled {
		t.Errorf("expected loaded MCPHTTPEnabled=true")
	}
	if loaded.MCPHTTPPort != 49123 {
		t.Errorf("expected loaded MCPHTTPPort=49123, got %d", loaded.MCPHTTPPort)
	}
	if loaded.MCPAuthToken != "secret-mcp-token-123" {
		t.Errorf("expected loaded MCPAuthToken='secret-mcp-token-123', got %q", loaded.MCPAuthToken)
	}
	if !loaded.MCPAllowWrites {
		t.Errorf("expected loaded MCPAllowWrites=true")
	}
}

func TestConfig_HiddenMountPetCharactersPersistence(t *testing.T) {
	tmpDir := t.TempDir()
	configPath := filepath.Join(tmpDir, "config.json")
	s := &LocalStore{
		basePath:   tmpDir,
		configPath: configPath,
	}

	viper.Reset()
	t.Cleanup(viper.Reset)

	cfg, err := s.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig failed: %v", err)
	}
	if len(cfg.HiddenMountPetCharacters) != 0 {
		t.Fatalf("expected HiddenMountPetCharacters to default empty, got %+v", cfg.HiddenMountPetCharacters)
	}

	cfg.HiddenMountPetCharacters = []string{"char:NA Megaserver-Valmorian", "char:EU Megaserver-Lyra"}
	if err := s.SaveConfig(cfg); err != nil {
		t.Fatalf("SaveConfig failed: %v", err)
	}

	viper.Reset()
	s2 := &LocalStore{basePath: tmpDir, configPath: configPath}
	reloaded, err := s2.GetConfig()
	if err != nil {
		t.Fatalf("GetConfig reload failed: %v", err)
	}
	want := []string{"char:NA Megaserver-Valmorian", "char:EU Megaserver-Lyra"}
	if !reflect.DeepEqual(reloaded.HiddenMountPetCharacters, want) {
		t.Fatalf("HiddenMountPetCharacters = %v, want %v", reloaded.HiddenMountPetCharacters, want)
	}
}

