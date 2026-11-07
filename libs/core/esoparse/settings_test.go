package esoparse

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSettingsFile_ParseAndResolve(t *testing.T) {
	raw := `#Version 101038
#AddOnsEnabled 1

#Default
AddonA 1
AddonB 0
Addon With Space 1

#NA Megaserver-Valmorian
AddonB 1

#EU Megaserver-Ayrenn
AddonA 0
`
	sf, err := ParseAddOnSettings(strings.NewReader(raw))
	if err != nil {
		t.Fatalf("ParseAddOnSettings failed: %v", err)
	}

	// 1. Global scope
	globalMap := sf.ScopedEnabledMap("", nil)
	if !globalMap["AddonA"] {
		t.Errorf("expected AddonA to be enabled globally")
	}
	if globalMap["AddonB"] {
		t.Errorf("expected AddonB to be disabled globally")
	}
	if !globalMap["Addon With Space"] {
		t.Errorf("expected Addon With Space to be enabled globally")
	}

	// 2. Character scope NA Megaserver-Valmorian (inherits AddonA, overrides AddonB)
	valMap := sf.ScopedEnabledMap("char:NA Megaserver-Valmorian", nil)
	if !valMap["AddonA"] {
		t.Errorf("expected AddonA to be enabled for Valmorian (inherited)")
	}
	if !valMap["AddonB"] {
		t.Errorf("expected AddonB to be enabled for Valmorian (override)")
	}

	// 3. Character scope EU Megaserver-Ayrenn
	ayrennMap := sf.ScopedEnabledMap("char:EU Megaserver-Ayrenn", nil)
	if ayrennMap["AddonA"] {
		t.Errorf("expected AddonA to be disabled for Ayrenn")
	}

	// 4. Account scope for account that owns Valmorian
	accMap := sf.ScopedEnabledMap("account:@MyAccount", []string{"char:NA Megaserver-Valmorian"})
	if !accMap["AddonB"] {
		t.Errorf("expected AddonB to be enabled for account (enabled on Valmorian)")
	}
}

func TestSettingsFile_SetEnabledScoped(t *testing.T) {
	sf := NewSettingsFile()
	sf.SetEnabled("AddonA", true, "", false, nil)
	sf.SetEnabled("AddonB", false, "", false, nil)

	m := sf.ScopedEnabledMap("", nil)
	if !m["AddonA"] || m["AddonB"] {
		t.Fatalf("unexpected global map: %+v", m)
	}

	// Enable AddonB only for character
	sf.SetEnabled("AddonB", true, "char:NA Megaserver-Hero", false, nil)

	// Global should remain false
	if sf.ScopedEnabledMap("", nil)["AddonB"] {
		t.Errorf("AddonB should still be false globally")
	}
	// Character should be true
	if !sf.ScopedEnabledMap("char:NA Megaserver-Hero", nil)["AddonB"] {
		t.Errorf("AddonB should be true for Hero")
	}

	// Sync characters test
	sf.SetEnabled("AddonA", false, "", true, nil)
	if sf.ScopedEnabledMap("", nil)["AddonA"] {
		t.Errorf("AddonA should be false globally")
	}
	if sf.ScopedEnabledMap("char:NA Megaserver-Hero", nil)["AddonA"] {
		t.Errorf("AddonA should be false for Hero when synced globally")
	}
}

func TestSettingsFile_CRLFPreservation(t *testing.T) {
	tmpDir := t.TempDir()
	path := filepath.Join(tmpDir, "AddOnSettings.txt")

	crlfContent := "#Version 101038\r\n#Default\r\nAddonA 1\r\n"
	if err := os.WriteFile(path, []byte(crlfContent), 0644); err != nil {
		t.Fatal(err)
	}

	sf, err := ParseAddOnSettingsFile(path)
	if err != nil {
		t.Fatalf("ParseAddOnSettingsFile failed: %v", err)
	}

	if sf.LineEnding != "\r\n" {
		t.Errorf("expected LineEnding '\\r\\n', got %q", sf.LineEnding)
	}

	sf.SetEnabled("AddonB", true, "", false, nil)
	if err := sf.WriteFile(path); err != nil {
		t.Fatalf("WriteFile failed: %v", err)
	}

	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}

	if !strings.Contains(string(data), "\r\n") {
		t.Errorf("expected serialized file to retain CRLF line endings")
	}
}

func TestSettingsFile_LegacyLines(t *testing.T) {
	raw := `
SET AddonEnabled."OldAddon" "1"
SET AddonEnabled."OldDisabled" "0"
#Default
AddonNew 1
`
	sf, err := ParseAddOnSettings(strings.NewReader(raw))
	if err != nil {
		t.Fatalf("ParseAddOnSettings failed: %v", err)
	}

	m := sf.ScopedEnabledMap("", nil)
	if !m["OldAddon"] {
		t.Errorf("expected legacy OldAddon to be true")
	}
	if m["OldDisabled"] {
		t.Errorf("expected legacy OldDisabled to be false")
	}
	if !m["AddonNew"] {
		t.Errorf("expected AddonNew to be true")
	}

	// When updating OldAddon, it transitions to modern section format
	sf.SetEnabled("OldAddon", false, "", false, nil)
	m2 := sf.ScopedEnabledMap("", nil)
	if m2["OldAddon"] {
		t.Errorf("expected OldAddon to be false after SetEnabled")
	}
}

func TestSettingsFile_CharacterDisableDoesNotAffectGlobal(t *testing.T) {
	raw := `#Version 101038
#AddOnsEnabled 1
#NA Megaserver-Char1
AddonA 1
AddonB 1
#NA Megaserver-Char2
AddonB 1
`
	sf, err := ParseAddOnSettings(strings.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}

	// Disable AddonA for Char1
	sf.SetEnabled("AddonA", false, "char:NA Megaserver-Char1", false, nil)

	// Char1 has AddonA=false
	char1Map := sf.ScopedEnabledMap("char:NA Megaserver-Char1", nil)
	if char1Map["AddonA"] != false {
		t.Errorf("expected Char1 to have AddonA=false, got %v", char1Map["AddonA"])
	}

	// Global scope should NOT have AddonA marked as false
	globalMap := sf.ScopedEnabledMap("", nil)
	if enabled, ok := globalMap["AddonA"]; ok && !enabled {
		t.Errorf("Global scope has AddonA=false after disabling only for character!")
	}
}
