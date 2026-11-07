package profile

import (
	"os"
	"path/filepath"
	"testing"
)

func TestAddonDisable_CharacterScopeDoesNotAffectGlobal(t *testing.T) {
	tempDir := t.TempDir()
	settingsPath := filepath.Join(tempDir, "AddOnSettings.txt")

	// Typical initial AddOnSettings.txt file from ESO without #Default
	initialContent := `#Version 101046
#AddOnsEnabled 1
#AcknowledgedOutOfDateAddonsVersion 101046
#LoadOutOfDateAddons 1
#NA Megaserver-Hero1
AddonA 1
AddonB 1
#NA Megaserver-Hero2
AddonB 1
`
	if err := os.WriteFile(settingsPath, []byte(initialContent), 0644); err != nil {
		t.Fatal(err)
	}

	// Verify initial global parse
	globalMap, err := ParseAddOnSettingsScoped(settingsPath, "", nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("Initial globalMap: %v", globalMap)

	// Now disable AddonA for Hero1
	err = SetAddonEnabledInSettingsScoped(settingsPath, "AddonA", false, ScopeOptions{
		Scope:          "char:NA Megaserver-Hero1",
		SyncCharacters: false,
	})
	if err != nil {
		t.Fatal(err)
	}

	// Verify Hero1 scope: AddonA should be false
	hero1Map, err := ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Hero1", nil)
	if err != nil {
		t.Fatal(err)
	}
	if hero1Map["AddonA"] != false {
		t.Errorf("Expected Hero1 to have AddonA=false, got %v", hero1Map["AddonA"])
	}
	if hero1Map["AddonB"] != true {
		t.Errorf("Expected Hero1 to have AddonB=true, got %v", hero1Map["AddonB"])
	}

	// Verify Global scope: AddonA should NOT be disabled in global!
	globalMapAfter, err := ParseAddOnSettingsScoped(settingsPath, "", nil)
	if err != nil {
		t.Fatal(err)
	}
	if enabled, ok := globalMapAfter["AddonA"]; ok && !enabled {
		t.Errorf("AddonA was disabled in global scope after disabling only for character!")
	}

	// Verify Hero2 scope: AddonA should NOT be disabled for Hero2!
	hero2Map, err := ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Hero2", nil)
	if err != nil {
		t.Fatal(err)
	}
	if enabled, ok := hero2Map["AddonA"]; ok && !enabled {
		t.Errorf("AddonA was disabled in Hero2 scope after disabling only for Hero1!")
	}
}

func TestAddonDisable_ExplicitDefaultPreserved(t *testing.T) {
	tempDir := t.TempDir()
	settingsPath := filepath.Join(tempDir, "AddOnSettings.txt")

	initialContent := `#Version 101046
#AddOnsEnabled 1
#Default
AddonA 1
AddonB 1
#NA Megaserver-Hero1
AddonA 1
AddonB 1
`
	if err := os.WriteFile(settingsPath, []byte(initialContent), 0644); err != nil {
		t.Fatal(err)
	}

	// Disable AddonA for Hero1
	err := SetAddonEnabledInSettingsScoped(settingsPath, "AddonA", false, ScopeOptions{
		Scope: "char:NA Megaserver-Hero1",
	})
	if err != nil {
		t.Fatal(err)
	}

	// Global should remain enabled
	globalMap, err := ParseAddOnSettingsScoped(settingsPath, "", nil)
	if err != nil {
		t.Fatal(err)
	}
	if globalMap["AddonA"] != true {
		t.Errorf("Expected AddonA to remain true in global, got %v", globalMap["AddonA"])
	}

	// Hero1 should be disabled
	heroMap, err := ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Hero1", nil)
	if err != nil {
		t.Fatal(err)
	}
	if heroMap["AddonA"] != false {
		t.Errorf("Expected AddonA to be false for Hero1, got %v", heroMap["AddonA"])
	}
}

func TestAddonDisable_AccountScopeDoesNotTouchDefault(t *testing.T) {
	tempDir := t.TempDir()
	settingsPath := filepath.Join(tempDir, "AddOnSettings.txt")

	initialContent := `#Version 101046
#AddOnsEnabled 1
#Default
AddonA 1
#NA Megaserver-Hero1
AddonA 1
#NA Megaserver-Hero2
AddonA 1
`
	if err := os.WriteFile(settingsPath, []byte(initialContent), 0644); err != nil {
		t.Fatal(err)
	}

	// Disable AddonA for account:@MyAccount with Hero1 under this account
	err := SetAddonEnabledInSettingsScoped(settingsPath, "AddonA", false, ScopeOptions{
		Scope:        "account:@MyAccount",
		AccountChars: []string{"char:NA Megaserver-Hero1"},
	})
	if err != nil {
		t.Fatal(err)
	}

	// Global should still be true!
	globalMap, err := ParseAddOnSettingsScoped(settingsPath, "", nil)
	if err != nil {
		t.Fatal(err)
	}
	if globalMap["AddonA"] != true {
		t.Errorf("Account scope modification modified global #Default! AddonA=%v", globalMap["AddonA"])
	}

	// Hero1 should be false
	hero1Map, err := ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Hero1", nil)
	if err != nil {
		t.Fatal(err)
	}
	if hero1Map["AddonA"] != false {
		t.Errorf("Expected Hero1 to be false, got %v", hero1Map["AddonA"])
	}

	// Hero2 should remain true
	hero2Map, err := ParseAddOnSettingsScoped(settingsPath, "char:NA Megaserver-Hero2", nil)
	if err != nil {
		t.Fatal(err)
	}
	if hero2Map["AddonA"] != true {
		t.Errorf("Expected Hero2 to remain true, got %v", hero2Map["AddonA"])
	}
}

func TestAddonDisable_RootAddonLinesAssignedToDefault(t *testing.T) {
	tempDir := t.TempDir()
	settingsPath := filepath.Join(tempDir, "AddOnSettings.txt")

	// ESO file where root lines before sections have addon settings
	initialContent := `#Version 101046
#AddOnsEnabled 1
AddonA 1
AddonB 0
#NA Megaserver-Hero1
AddonA 1
`
	if err := os.WriteFile(settingsPath, []byte(initialContent), 0644); err != nil {
		t.Fatal(err)
	}

	// Update AddonA for Hero1 to false
	err := SetAddonEnabledInSettingsScoped(settingsPath, "AddonA", false, ScopeOptions{
		Scope: "char:NA Megaserver-Hero1",
	})
	if err != nil {
		t.Fatal(err)
	}

	// Check global: AddonA should be true, AddonB should be false
	globalMap, err := ParseAddOnSettingsScoped(settingsPath, "", nil)
	if err != nil {
		t.Fatal(err)
	}
	if globalMap["AddonA"] != true {
		t.Errorf("Expected global AddonA=true, got %v", globalMap["AddonA"])
	}
	if globalMap["AddonB"] != false {
		t.Errorf("Expected global AddonB=false, got %v", globalMap["AddonB"])
	}
}
