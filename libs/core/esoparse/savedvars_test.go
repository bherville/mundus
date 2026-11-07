package esoparse

import (
	"os"
	"path/filepath"
	"testing"
)

func TestParseZOIngame(t *testing.T) {
	tmpDir := t.TempDir()
	filePath := filepath.Join(tmpDir, "ZO_Ingame.lua")

	// Create ZO_Ingame.lua with:
	// - @MyAccount with character "Valmorian^Mx" (grammar tag), "Ayrenn^Fx", and "$LastCharacterName"
	// - Deep nested table "RecentSocial" containing "@otherGuy" (which should NOT be treated as a top-level account!)
	zoContent := `
ZO_Ingame_SavedVariables =
{
    ["Default"] = 
    {
        ["@MyAccount"] = 
        {
            ["Valmorian^Mx"] = 
            {
                ["Setting"] = 1,
            },
            ["Ayrenn^Fx"] = 
            {
                ["Setting"] = 2,
            },
            ["RecentSocial"] = 
            {
                ["@otherGuy"] = 1723250630,
            },
            ["$LastCharacterName"] = "Valmorian^Mx",
        },
    },
}
`
	if err := os.WriteFile(filePath, []byte(zoContent), 0644); err != nil {
		t.Fatal(err)
	}

	result, err := ParseZOIngame(filePath)
	if err != nil {
		t.Fatalf("ParseZOIngame failed: %v", err)
	}

	// Should only have 1 account: @MyAccount
	if len(result) != 1 {
		t.Fatalf("expected 1 account, got %d: %v", len(result), result)
	}

	myAcc, exists := result["@MyAccount"]
	if !exists {
		t.Fatalf("@MyAccount not found in result")
	}

	// Should have 2 characters: Valmorian and Ayrenn (RecentSocial is a sub-table, but let's check names)
	if _, ok := myAcc["Valmorian"]; !ok {
		t.Errorf("character 'Valmorian' not found")
	}
	if _, ok := myAcc["Ayrenn"]; !ok {
		t.Errorf("character 'Ayrenn' not found")
	}
	// Grammar tags should be stripped
	if _, ok := myAcc["Valmorian^Mx"]; ok {
		t.Errorf("grammar tag ^Mx was not stripped")
	}
	// @otherGuy must never be an account
	if _, ok := result["@otherGuy"]; ok {
		t.Errorf("@otherGuy should not be parsed as an account")
	}
}

func TestParseReporterSavedVars(t *testing.T) {
	tmpDir := t.TempDir()
	reporterContent := `
MundusReporter_SavedVars =
{
    ["Errors"] = 
    {
        ["addons/MyAddon/MyAddon.lua:25: attempt to call a nil value"] = 
        {
            ["timestamp"] = 171234567,
            ["message"] = "addons/MyAddon/MyAddon.lua:25: attempt to call a nil value",
            ["count"] = 5,
        },
        ["user:/AddOns/AnotherAddon/ui.lua:10: bad argument"] = 
        {
            ["timestamp"] = 171234599,
            ["message"] = "user:/AddOns/AnotherAddon/ui.lua:10: bad argument",
            ["count"] = 1,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "!MundusReporter.lua"), []byte(reporterContent), 0644); err != nil {
		t.Fatal(err)
	}

	entries, err := ParseReporterSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("ParseReporterSavedVars failed: %v", err)
	}

	if len(entries) != 2 {
		t.Fatalf("expected 2 entries, got %d", len(entries))
	}

	foundMyAddon := false
	foundAnotherAddon := false

	for _, e := range entries {
		if e.SuspectedAddon == "MyAddon" {
			foundMyAddon = true
			if e.Count != 5 || e.Timestamp != 171234567 {
				t.Errorf("unexpected entry for MyAddon: %+v", e)
			}
		} else if e.SuspectedAddon == "AnotherAddon" {
			foundAnotherAddon = true
			if e.Count != 1 || e.Timestamp != 171234599 {
				t.Errorf("unexpected entry for AnotherAddon: %+v", e)
			}
		}
	}

	if !foundMyAddon || !foundAnotherAddon {
		t.Errorf("failed to extract suspected addons accurately: %+v", entries)
	}
}

func TestParseInspectorSavedVars(t *testing.T) {
	tmpDir := t.TempDir()
	inspectorContent := `
MundusInspector_SavedVars =
{
    ["Hooks"] = 
    {
        ["PreHook:ZO_Compass_Update"] = 
        {
            ["target"] = "ZO_Compass_Update",
            ["type"] = "PreHook",
            ["callers"] = 
            {
                [1] = 
                {
                    ["addon"] = "CompassAddon",
                    ["line"] = "user:/AddOns/CompassAddon/main.lua:45: in function 'Init'",
                    ["count"] = 3,
                    ["timestamp"] = 171234568,
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "!MundusInspector.lua"), []byte(inspectorContent), 0644); err != nil {
		t.Fatal(err)
	}

	collisions, err := ParseInspectorSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("ParseInspectorSavedVars failed: %v", err)
	}

	if len(collisions) != 1 {
		t.Fatalf("expected 1 collision, got %d", len(collisions))
	}

	c := collisions[0]
	if c.Target != "ZO_Compass_Update" || c.Type != "PreHook" {
		t.Errorf("unexpected collision header: %+v", c)
	}
	if len(c.Callers) != 1 {
		t.Fatalf("expected 1 caller, got %d", len(c.Callers))
	}
	if c.Callers[0].Addon != "CompassAddon" || c.Callers[0].Count != 3 {
		t.Errorf("unexpected caller data: %+v", c.Callers[0])
	}
}

func TestParseProfilerSavedVars(t *testing.T) {
	tmpDir := t.TempDir()
	profilerContent := `
MundusProfiler_SavedVars =
{
    ["AddonA"] = 150,
    ["AddonB"] = 25,
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "!MundusProfiler.lua"), []byte(profilerContent), 0644); err != nil {
		t.Fatal(err)
	}

	data, err := ParseProfilerSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("ParseProfilerSavedVars failed: %v", err)
	}

	if len(data) != 2 {
		t.Fatalf("expected 2 profiler entries, got %d", len(data))
	}
	if data["AddonA"] != 150 || data["AddonB"] != 25 {
		t.Errorf("unexpected profiler data: %+v", data)
	}
}

func TestExtractSuspectedAddon(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"addons/MyAddon/main.lua:10: error", "MyAddon"},
		{"user:/AddOns/AwesomeGuildStore/init.lua:50", "AwesomeGuildStore"},
		{"/eso/live/addons/LibAddonMenu-2.0/LibAddonMenu.lua", "LibAddonMenu-2.0"},
		{"no addon path in this error message", ""},
	}

	for _, tc := range tests {
		actual := ExtractSuspectedAddon(tc.input)
		if actual != tc.expected {
			t.Errorf("ExtractSuspectedAddon(%q) = %q, want %q", tc.input, actual, tc.expected)
		}
	}
}
