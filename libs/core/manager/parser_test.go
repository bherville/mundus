package manager_test

import (
	"os"
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/manager"
)

func TestParseReporterSavedVars(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	mockLua := `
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
    },
}
`
	err = os.WriteFile(filepath.Join(tmpDir, "!MundusReporter.lua"), []byte(mockLua), 0644)
	if err != nil {
		t.Fatalf("failed to write mock file: %v", err)
	}

	entries, err := manager.ParseReporterSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(entries) != 1 {
		t.Fatalf("expected 1 entry, got %d", len(entries))
	}

	entry := entries[0]
	if entry.Message != "addons/MyAddon/MyAddon.lua:25: attempt to call a nil value" {
		t.Errorf("incorrect message: %s", entry.Message)
	}
	if entry.Timestamp != 171234567 {
		t.Errorf("incorrect timestamp: %d", entry.Timestamp)
	}
	if entry.Count != 5 {
		t.Errorf("incorrect count: %d", entry.Count)
	}
	if entry.SuspectedAddon != "MyAddon" {
		t.Errorf("incorrect suspected addon: %s", entry.SuspectedAddon)
	}
}

func TestParseReporterSavedVars_FiltersTimeSyncB(t *testing.T) {
	tmpDir := t.TempDir()

	mockLua := `
MundusReporter_SavedVars =
{
    ["Errors"] =
    {
        ["user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B"] =
        {
            ["timestamp"] = 1795135697,
            ["message"] = "user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B\nstack traceback:\n[C]: in function 'error'\nuser:/AddOns/LibDebugLogger/TimeSync.lua:17: in function '(main chunk)'",
            ["count"] = 1,
        },
        ["addons/MyAddon/MyAddon.lua:25: attempt to call a nil value"] =
        {
            ["timestamp"] = 171234567,
            ["message"] = "addons/MyAddon/MyAddon.lua:25: attempt to call a nil value",
            ["count"] = 5,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "!MundusReporter.lua"), []byte(mockLua), 0644); err != nil {
		t.Fatalf("failed to write mock file: %v", err)
	}

	entries, err := manager.ParseReporterSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(entries) != 1 {
		t.Fatalf("expected 1 genuine entry after filtering Time Sync B, got %d: %+v", len(entries), entries)
	}
	if entries[0].SuspectedAddon != "MyAddon" {
		t.Errorf("expected suspected addon MyAddon, got %q", entries[0].SuspectedAddon)
	}
}

func TestParseInspectorSavedVars(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_test")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	mockLua := `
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
                    ["addon"] = "AnotherAddon",
                    ["line"] = "user:/AddOns/AnotherAddon/AnotherAddon.lua:45: in function 'AnotherAddon.Init'",
                    ["count"] = 3,
                    ["timestamp"] = 171234568,
                },
            },
        },
    },
}
`
	err = os.WriteFile(filepath.Join(tmpDir, "!MundusInspector.lua"), []byte(mockLua), 0644)
	if err != nil {
		t.Fatalf("failed to write mock file: %v", err)
	}

	collisions, err := manager.ParseInspectorSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(collisions) != 1 {
		t.Fatalf("expected 1 collision, got %d", len(collisions))
	}

	c := collisions[0]
	if c.Target != "ZO_Compass_Update" {
		t.Errorf("incorrect target: %s", c.Target)
	}
	if c.Type != "PreHook" {
		t.Errorf("incorrect type: %s", c.Type)
	}
	if len(c.Callers) != 1 {
		t.Fatalf("expected 1 caller, got %d", len(c.Callers))
	}

	caller := c.Callers[0]
	if caller.Addon != "AnotherAddon" {
		t.Errorf("incorrect addon: %s", caller.Addon)
	}
	if caller.Line != "user:/AddOns/AnotherAddon/AnotherAddon.lua:45: in function 'AnotherAddon.Init'" {
		t.Errorf("incorrect line: %s", caller.Line)
	}
	if caller.Count != 3 {
		t.Errorf("incorrect count: %d", caller.Count)
	}
	if caller.Timestamp != 171234568 {
		t.Errorf("incorrect timestamp: %d", caller.Timestamp)
	}
}
