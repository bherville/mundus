package cli

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/profile"
)


func TestCLI_Integration(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "cli_integration_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	// Create expected folder structure for live context
	liveAddonDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "AddOns")
	os.MkdirAll(liveAddonDir, 0755)

	// Reset viper
	viper.Reset()

	// 1. Test 'list' command (no addons installed)
	buf := new(bytes.Buffer)
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)
	rootCmd.SetArgs([]string{"list"})
	err = rootCmd.Execute()
	t.Logf("list output: %q", buf.String())
	if err != nil {
		t.Fatalf("list command failed: %v", err)
	}

	// 2. Test 'context list' command
	buf.Reset()
	rootCmd.SetArgs([]string{"context", "list"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("context list command failed: %v", err)
	}

	// 3. Test 'context add' command
	buf.Reset()
	otherAddonDir := filepath.Join(tmpDir, "OtherAddOns")
	os.MkdirAll(otherAddonDir, 0755)
	rootCmd.SetArgs([]string{"context", "add", "PTS", otherAddonDir})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("context add command failed: %v", err)
	}

	// 4. Test 'context use' command
	buf.Reset()
	rootCmd.SetArgs([]string{"context", "use", "PTS"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("context use command failed: %v", err)
	}

	// 5. Test 'context remove' command
	buf.Reset()
	rootCmd.SetArgs([]string{"context", "remove", "PTS"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("context remove command failed: %v", err)
	}

	// 6. Test 'context auto-detect' command
	buf.Reset()
	rootCmd.SetArgs([]string{"context", "auto-detect"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("context auto-detect command failed: %v", err)
	}

	// 7. Test 'backup list' command (no backups)
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "list"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("backup list command failed: %v", err)
	}

	// 8. Test 'backup create' command
	// Set active context to Live so it has SavedVariables path candidate
	rootCmd.SetArgs([]string{"context", "use", "Live"})
	rootCmd.Execute()

	svDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live", "SavedVariables")
	os.MkdirAll(svDir, 0755)
	os.WriteFile(filepath.Join(svDir, "Addon.lua"), []byte("data"), 0644)

	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "create", "my_vars_backup"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("backup create command failed: %v", err)
	}

	// 9. Test 'backup delete' command
	buf.Reset()
	rootCmd.SetArgs([]string{"backup", "delete", "my_vars_backup"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("backup delete command failed: %v", err)
	}

	// 10. Test 'unlink' command
	managedAddonDir := filepath.Join(liveAddonDir, "TestAddon")
	os.MkdirAll(managedAddonDir, 0755)
	os.WriteFile(filepath.Join(managedAddonDir, "TestAddon.txt"), []byte("## Title: Test Addon\n## Version: 1.0\n"), 0644)
	os.WriteFile(filepath.Join(managedAddonDir, "mundus.json"), []byte(`{"id":"9999","name":"Test Addon","version":"1.0"}`), 0644)

	buf.Reset()
	rootCmd.SetArgs([]string{"unlink", "TestAddon"})
	err = rootCmd.Execute()
	if err != nil {
		t.Fatalf("unlink command failed: %v", err)
	}
	if _, statErr := os.Stat(filepath.Join(managedAddonDir, "mundus.json")); !os.IsNotExist(statErr) {
		t.Fatalf("expected mundus.json to be deleted after unlink, but it still exists")
	}
}

func TestCLI_AddonTaggingListFilterAndBulkToggle(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	liveDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live")
	liveAddonDir := filepath.Join(liveDir, "AddOns")
	_ = os.MkdirAll(filepath.Join(liveAddonDir, "AlphaAddon"), 0755)
	_ = os.MkdirAll(filepath.Join(liveAddonDir, "BetaAddon"), 0755)
	_ = os.WriteFile(filepath.Join(liveAddonDir, "AlphaAddon", "AlphaAddon.txt"), []byte("## Title: Alpha Addon\n"), 0644)
	_ = os.WriteFile(filepath.Join(liveAddonDir, "BetaAddon", "BetaAddon.txt"), []byte("## Title: Beta Addon\n## IsLibrary: true\n"), 0644)
	settingsPath := filepath.Join(liveDir, "AddOnSettings.txt")
	_ = os.WriteFile(settingsPath, []byte("#Version 101038\n#AddOnsEnabled 1\n#Default\nAlphaAddon 1\nBetaAddon 1\n"), 0644)

	viper.Reset()
	origOut := OutWriter
	defer func() {
		OutWriter = origOut
		listTagFilters = nil
		listUntagged = false
		tagAddFlags = nil
		tagRemoveFlags = nil
		tagSetFlag = ""
		tagClearFlag = false
		tagSyncProfiles = false
		addonTagFlag = ""
		addonScope = ""
	}()

	var out bytes.Buffer
	OutWriter = &out

	// 1. Tag AlphaAddon
	rootCmd.SetArgs([]string{"tag", "AlphaAddon", "--add", "essential", "--add", "env: pvp"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("tag command failed: %v", err)
	}
	if !strings.Contains(out.String(), "essential") || !strings.Contains(out.String(), "environment:pvp") {
		t.Fatalf("expected normalized tags in output, got:\n%s", out.String())
	}

	// 2. List with --tag and --output json
	out.Reset()
	viper.Set("output", "json")
	rootCmd.SetArgs([]string{"list", "--tag", "essential"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("list --tag failed: %v", err)
	}
	var listed []domain.Addon
	if err := json.Unmarshal(out.Bytes(), &listed); err != nil {
		t.Fatalf("json unmarshal failed: %v (output=%s)", err, out.String())
	}
	if len(listed) != 1 || listed[0].Metadata.Name != "Alpha Addon" {
		t.Fatalf("expected only Alpha Addon for --tag essential, got %+v", listed)
	}

	// 3. Bulk disable by source tag type:library
	out.Reset()
	viper.Set("output", "table")
	listTagFilters = nil
	rootCmd.SetArgs([]string{"disable", "--tag", "type:library"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("disable --tag type:library failed: %v", err)
	}
	parsed, err := profile.ParseAddOnSettings(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if parsed["BetaAddon"] {
		t.Fatalf("expected BetaAddon disabled via --tag type:library")
	}
	if !parsed["AlphaAddon"] {
		t.Fatalf("expected AlphaAddon to stay enabled")
	}
}
