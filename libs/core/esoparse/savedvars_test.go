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

func TestParseReporterSavedVars_FiltersBenignTimeSyncProbes(t *testing.T) {
	// 1. Mixed genuine and benign entries (including exact issue #134 payload and variants)
	tmpDir := t.TempDir()
	reporterContent := `
MundusReporter_SavedVars =
{
    ["Errors"] =
    {
        ["user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B\nstack traceback:\n[C]: in function 'error'\nuser:/AddOns/LibDebugLogger/TimeSync.lua:17: in function '(main chunk)'\n<Locals> lib = [table:1]{} </Locals>"] =
        {
            ["timestamp"] = 1795135697,
            ["message"] = "user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B\nstack traceback:\n[C]: in function 'error'\nuser:/AddOns/LibDebugLogger/TimeSync.lua:17: in function '(main chunk)'\n<Locals> lib = [table:1]{} </Locals>",
            ["count"] = 1,
        },
        ["addons/LibDebugLogger/TimeSync.lua:42: Time Sync A"] =
        {
            ["timestamp"] = 1795135698,
            ["message"] = "addons/LibDebugLogger/TimeSync.lua:42: Time Sync A",
            ["count"] = 1,
        },
        ["user:\\AddOns\\LIBDEBUGLOGGER\\TimeSync.lua:17: Time Sync B"] =
        {
            ["timestamp"] = 1795135699,
            ["message"] = "\n  user:\\AddOns\\LIBDEBUGLOGGER\\TimeSync.lua:17: Time Sync B",
            ["count"] = 1,
        },
        ["user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B (key fallback)"] =
        {
            ["timestamp"] = 1795135700,
            ["message"] = "",
            ["count"] = 1,
        },
        ["user:/AddOns/LibDebugLogger/TimeSync.lua:29: attempt to index a nil value"] =
        {
            ["timestamp"] = 1795135701,
            ["message"] = "user:/AddOns/LibDebugLogger/TimeSync.lua:29: attempt to index a nil value",
            ["count"] = 2,
        },
        ["user:/AddOns/LibDebugLogger/Main.lua:100: time sync failed"] =
        {
            ["timestamp"] = 1795135702,
            ["message"] = "user:/AddOns/LibDebugLogger/Main.lua:100: time sync failed",
            ["count"] = 1,
        },
        ["user:/AddOns/SomeAddon/Sync.lua:12: time sync error"] =
        {
            ["timestamp"] = 1795135703,
            ["message"] = "user:/AddOns/SomeAddon/Sync.lua:12: time sync error",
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

	if len(entries) != 3 {
		t.Fatalf("expected 3 genuine entries after filtering benign probes, got %d: %+v", len(entries), entries)
	}

	wantMessages := map[string]bool{
		"user:/AddOns/LibDebugLogger/TimeSync.lua:29: attempt to index a nil value": true,
		"user:/AddOns/LibDebugLogger/Main.lua:100: time sync failed":                true,
		"user:/AddOns/SomeAddon/Sync.lua:12: time sync error":                       true,
	}
	for _, e := range entries {
		if !wantMessages[e.Message] {
			t.Errorf("unexpected error entry survived filter: %+v", e)
		}
		delete(wantMessages, e.Message)
	}
	if len(wantMessages) != 0 {
		t.Errorf("missing expected genuine errors: %+v", wantMessages)
	}

	// 2. File containing only Time Sync B returns empty slice and nil error
	onlyTimeSyncDir := t.TempDir()
	onlyTimeSyncLua := `
MundusReporter_SavedVars =
{
    ["Errors"] =
    {
        ["user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B"] =
        {
            ["timestamp"] = 1795135697,
            ["message"] = "user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B\nstack traceback:\n[C]: in function 'error'",
            ["count"] = 1,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(onlyTimeSyncDir, "!MundusReporter.lua"), []byte(onlyTimeSyncLua), 0644); err != nil {
		t.Fatal(err)
	}

	onlyEntries, err := ParseReporterSavedVars(onlyTimeSyncDir)
	if err != nil {
		t.Fatalf("ParseReporterSavedVars failed for only-TimeSync file: %v", err)
	}
	if len(onlyEntries) != 0 {
		t.Errorf("expected empty slice when only Time Sync B is present, got %+v", onlyEntries)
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

func TestParseProfilerSavedVars_IgnoresRuntimeAndReadsLastLoadTimes(t *testing.T) {
	tmpDir := t.TempDir()
	profilerContent := `
MundusProfiler_SavedVars =
{
    ["LastLoadTimes"] =
    {
        ["AddonA"] = 180,
        ["!MundusProfiler"] = 12,
    },
    ["Runtime"] =
    {
        ["LastUpdated"] = 1700000100,
        ["Settings"] = { ["continuous"] = true, ["spikeThresholdMs"] = 40 },
    },
}
`
	if err := os.WriteFile(filepath.Join(tmpDir, "!MundusProfiler.lua"), []byte(profilerContent), 0644); err != nil {
		t.Fatal(err)
	}

	data, err := ParseProfilerSavedVars(tmpDir)
	if err != nil {
		t.Fatalf("ParseProfilerSavedVars failed: %v", err)
	}
	if len(data) != 2 || data["AddonA"] != 180 || data["!MundusProfiler"] != 12 {
		t.Errorf("unexpected load times: %+v", data)
	}
	if _, hasRuntime := data["Runtime"]; hasRuntime {
		t.Errorf("Runtime subtable must not be included in load times map")
	}
}

func TestParseProfilerRuntimeSavedVars_FullAndNestedAndLegacy(t *testing.T) {
	// 1. Missing file returns default empty struct without error
	missingDir := t.TempDir()
	emptyRT, err := ParseProfilerRuntimeSavedVars(missingDir)
	if err != nil {
		t.Fatalf("expected nil error for missing file, got: %v", err)
	}
	if emptyRT.Settings.SpikeThresholdMs != 50 || len(emptyRT.Spikes) != 0 {
		t.Errorf("unexpected defaults for missing file: %+v", emptyRT)
	}

	// 2. Legacy file without Runtime table returns empty struct without error
	legacyDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(legacyDir, "!MundusProfiler.lua"), []byte(`MundusProfiler_SavedVars = { ["AddonA"] = 100 }`), 0644); err != nil {
		t.Fatal(err)
	}
	legacyRT, err := ParseProfilerRuntimeSavedVars(legacyDir)
	if err != nil {
		t.Fatalf("expected nil error for legacy file, got: %v", err)
	}
	if len(legacyRT.Spikes) != 0 || legacyRT.Settings.MaxStoredSpikes != 200 {
		t.Errorf("unexpected legacy runtime result: %+v", legacyRT)
	}

	// 3. Full telemetry at top-level MundusProfiler_SavedVars["Runtime"]
	fullDir := t.TempDir()
	fullLua := `
MundusProfiler_SavedVars =
{
    ["LastLoadTimes"] = { ["LootDrop"] = 42 },
    ["Runtime"] =
    {
        ["LastUpdated"] = 1700000120,
        ["Settings"] = {
            ["continuous"] = true,
            ["spikeThresholdMs"] = 40,
            ["maxStoredSpikes"] = 150,
            ["trendIntervalSec"] = 30,
        },
        ["Sessions"] = {
            [1] = {
                ["mode"] = "continuous",
                ["startedAt"] = 1700000000,
                ["endedAt"] = 1700000120,
                ["spikeThresholdMs"] = 40,
                ["totalFrames"] = 3600,
                ["spikeFrames"] = 2,
                ["avgFrameMs"] = 18.5,
                ["maxFrameMs"] = 485.0,
            },
        },
        ["Addons"] = {
            ["LootDrop"] = {
                ["addon"] = "LootDrop",
                ["totalMs"] = 510.5,
                ["callCount"] = 40,
                ["maxMs"] = 420.0,
                ["spikeCount"] = 2,
                ["lastSeenAt"] = 1700000110,
                ["events"] = {
                    ["EVENT_LOOT_RECEIVED"] = {
                        ["eventName"] = "EVENT_LOOT_RECEIVED",
                        ["sourceType"] = "event",
                        ["totalMs"] = 480.0,
                        ["callCount"] = 10,
                        ["maxMs"] = 420.0,
                        ["spikeCount"] = 2,
                    },
                },
            },
        },
        ["Spikes"] = {
            [1] = {
                ["timestamp"] = 1700000110,
                ["gameTimeMs"] = 95000,
                ["frameMs"] = 485.0,
                ["attributedMs"] = 420.0,
                ["unattributedMs"] = 65.0,
                ["gcDeltaKb"] = -1024.5,
                ["memoryKb"] = 8192.0,
                ["zone"] = "Blackwood",
                ["inCombat"] = true,
                ["contributors"] = {
                    [1] = {
                        ["addon"] = "LootDrop",
                        ["sourceType"] = "event",
                        ["eventName"] = "EVENT_LOOT_RECEIVED",
                        ["durationMs"] = 420.0,
                        ["calls"] = 3,
                    },
                },
            },
        },
        ["Trends"] = {
            [1] = {
                ["timestamp"] = 1700000060,
                ["avgFrameMs"] = 18.5,
                ["maxFrameMs"] = 485.0,
                ["spikeCount"] = 2,
                ["frameCount"] = 1800,
                ["memoryKb"] = 8192.0,
                ["topAddons"] = {
                    [1] = {
                        ["addon"] = "LootDrop",
                        ["totalMs"] = 510.5,
                        ["spikeCount"] = 2,
                    },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(fullDir, "!MundusProfiler.lua"), []byte(fullLua), 0644); err != nil {
		t.Fatal(err)
	}
	rt, err := ParseProfilerRuntimeSavedVars(fullDir)
	if err != nil {
		t.Fatalf("ParseProfilerRuntimeSavedVars failed: %v", err)
	}
	if !rt.Settings.Continuous || rt.Settings.SpikeThresholdMs != 40 || rt.Settings.MaxStoredSpikes != 150 || rt.Settings.TrendIntervalSec != 30 {
		t.Errorf("unexpected settings: %+v", rt.Settings)
	}
	if len(rt.Sessions) != 1 || rt.Sessions[0].Mode != "continuous" || rt.Sessions[0].TotalFrames != 3600 {
		t.Errorf("unexpected sessions: %+v", rt.Sessions)
	}
	if len(rt.Addons) != 1 || rt.Addons[0].Addon != "LootDrop" || len(rt.Addons[0].Events) != 1 {
		t.Errorf("unexpected addons: %+v", rt.Addons)
	}
	if len(rt.Spikes) != 1 || rt.Spikes[0].FrameMs != 485.0 || rt.Spikes[0].GCDeltaKb != -1024.5 || !rt.Spikes[0].InCombat || len(rt.Spikes[0].Contributors) != 1 {
		t.Errorf("unexpected spikes: %+v", rt.Spikes)
	}
	if len(rt.Trends) != 1 || rt.Trends[0].FrameCount != 1800 || len(rt.Trends[0].TopAddons) != 1 {
		t.Errorf("unexpected trends: %+v", rt.Trends)
	}

	// 4. ZO_SavedVars nested layout
	nestedDir := t.TempDir()
	nestedLua := `
MundusProfiler_SavedVars = {
    ["Default"] = {
        ["@TestAcct"] = {
            ["$AccountWide"] = {
                ["Runtime"] = {
                    ["Settings"] = { ["continuous"] = true, ["spikeThresholdMs"] = 33 },
                    ["Spikes"] = {
                        [1] = { ["timestamp"] = 1700000200, ["frameMs"] = 75.0, ["zone"] = "Vvardenfell" },
                    },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(nestedDir, "!MundusProfiler.lua"), []byte(nestedLua), 0644); err != nil {
		t.Fatal(err)
	}
	nestedRT, err := ParseProfilerRuntimeSavedVars(nestedDir)
	if err != nil {
		t.Fatalf("ParseProfilerRuntimeSavedVars nested failed: %v", err)
	}
	if !nestedRT.Settings.Continuous || nestedRT.Settings.SpikeThresholdMs != 33 || len(nestedRT.Spikes) != 1 || nestedRT.Spikes[0].Zone != "Vvardenfell" {
		t.Errorf("unexpected nested runtime data: %+v", nestedRT)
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
