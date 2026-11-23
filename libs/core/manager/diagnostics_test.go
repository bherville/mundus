package manager

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestDiagnosticsBundleAndFormatting(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "mundus_diagnostics_test")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	addonDir := filepath.Join(tmpDir, "AddOns")
	svDir := filepath.Join(tmpDir, "SavedVariables")
	os.MkdirAll(filepath.Join(addonDir, "TestAddon"), 0755)
	os.MkdirAll(svDir, 0755)

	os.WriteFile(filepath.Join(addonDir, "TestAddon", "TestAddon.lua"), []byte("local x = 1"), 0644)

	// Mock Reporter file (includes benign LibDebugLogger Time Sync B probe that must be filtered)
	mockReporter := `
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
        ["addons/TestAddon/TestAddon.lua:10: nil error"] = 
        {
            ["timestamp"] = 171234567,
            ["message"] = "addons/TestAddon/TestAddon.lua:10: nil error\nstack traceback:\n[C]: in function 'error'",
            ["count"] = 3,
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusReporter.lua"), []byte(mockReporter), 0644)

	// Mock Inspector file
	mockInspector := `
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
                    ["addon"] = "TestAddon",
                    ["line"] = "user:/AddOns/TestAddon/main.lua:20",
                    ["count"] = 1,
                    ["timestamp"] = 171234568,
                },
            },
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusInspector.lua"), []byte(mockInspector), 0644)

	// Mock Profiler runtime telemetry
	mockProfiler := `
MundusProfiler_SavedVars =
{
    ["LastLoadTimes"] = { ["TestAddon"] = 25 },
    ["Runtime"] = {
        ["Settings"] = { ["continuous"] = true, ["spikeThresholdMs"] = 50, ["maxStoredSpikes"] = 200, ["trendIntervalSec"] = 60 },
        ["Addons"] = {
            ["TestAddon"] = {
                ["addon"] = "TestAddon",
                ["totalMs"] = 450.0,
                ["callCount"] = 10,
                ["maxMs"] = 400.0,
                ["spikeCount"] = 1,
                ["lastSeenAt"] = 171234570,
                ["events"] = {
                    ["EVENT_LOOT_RECEIVED"] = { ["eventName"] = "EVENT_LOOT_RECEIVED", ["sourceType"] = "event", ["totalMs"] = 450.0, ["callCount"] = 10, ["maxMs"] = 400.0, ["spikeCount"] = 1 },
                },
            },
        },
        ["Spikes"] = {
            [1] = {
                ["timestamp"] = 171234570,
                ["gameTimeMs"] = 5000,
                ["frameMs"] = 485.0,
                ["attributedMs"] = 400.0,
                ["unattributedMs"] = 85.0,
                ["gcDeltaKb"] = -512.0,
                ["memoryKb"] = 4096.0,
                ["zone"] = "Glenumbra",
                ["inCombat"] = true,
                ["contributors"] = {
                    [1] = { ["addon"] = "TestAddon", ["sourceType"] = "event", ["eventName"] = "EVENT_LOOT_RECEIVED", ["durationMs"] = 400.0, ["calls"] = 2 },
                },
            },
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(mockProfiler), 0644)

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath:          addonDir,
			SavedVariablesPath: svDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: filepath.Join(addonDir, "TestAddon"),
				IsEnabled:     true,
				Metadata: domain.AddonMetadata{
					ID:   "test-addon",
					Name: "TestAddon",
				},
			},
		},
	}

	mgr := New(nil, st)

	bundle, err := mgr.GenerateDiagnosticsBundle()
	if err != nil {
		t.Fatalf("GenerateDiagnosticsBundle failed: %v", err)
	}

	if bundle.SystemInfo.TotalInstalled != 1 || bundle.SystemInfo.TotalEnabled != 1 {
		t.Errorf("unexpected system info: %+v", bundle.SystemInfo)
	}
	if len(bundle.ErrorLogs) != 1 {
		t.Fatalf("expected 1 error log, got %d", len(bundle.ErrorLogs))
	}
	if bundle.ErrorLogs[0].SuspectedAddon != "TestAddon" {
		t.Errorf("expected suspected addon 'TestAddon', got %q", bundle.ErrorLogs[0].SuspectedAddon)
	}
	if len(bundle.HookCollisions) != 1 {
		t.Fatalf("expected 1 hook collision, got %d", len(bundle.HookCollisions))
	}
	if bundle.RuntimePerformance == nil || bundle.RuntimePerformance.TotalSpikes != 1 {
		t.Fatalf("expected 1 runtime spike in bundle, got %+v", bundle.RuntimePerformance)
	}

	// Test Markdown formatting
	md := mgr.FormatDiagnosticsMarkdown(bundle)
	if !strings.Contains(md, "# Mundus Performance & Diagnostics Report") {
		t.Errorf("missing header in markdown: %s", md)
	}
	if !strings.Contains(md, "TestAddon") {
		t.Errorf("missing addon in markdown: %s", md)
	}
	if strings.Contains(md, "TimeSync.lua") || strings.Contains(md, "Time Sync B") {
		t.Errorf("benign LibDebugLogger Time Sync B probe should be omitted from markdown: %s", md)
	}
	if !strings.Contains(md, "ZO_Compass_Update") {
		t.Errorf("missing hook target in markdown: %s", md)
	}
	if !strings.Contains(md, "## 4. Runtime Performance & Frame Spikes") || !strings.Contains(md, "EVENT_LOOT_RECEIVED") {
		t.Errorf("missing runtime performance section in markdown: %s", md)
	}

	// Test JSON formatting
	jsonData, err := mgr.FormatDiagnosticsJSON(bundle)
	if err != nil {
		t.Fatalf("FormatDiagnosticsJSON failed: %v", err)
	}
	if !strings.Contains(string(jsonData), "TestAddon") {
		t.Errorf("missing addon in json: %s", string(jsonData))
	}
	if strings.Contains(string(jsonData), "TimeSync.lua") || strings.Contains(string(jsonData), "Time Sync B") {
		t.Errorf("benign LibDebugLogger Time Sync B probe should be omitted from json: %s", string(jsonData))
	}

	// Test ClearErrorLogs
	err = mgr.ClearErrorLogs()
	if err != nil {
		t.Fatalf("ClearErrorLogs failed: %v", err)
	}
	logsAfterClear, err := mgr.GetErrorLogs()
	if err != nil {
		t.Fatalf("GetErrorLogs after clear failed: %v", err)
	}
	if len(logsAfterClear) != 0 {
		t.Errorf("expected 0 logs after clear, got %d", len(logsAfterClear))
	}

	// Test ClearHookCollisions
	err = mgr.ClearHookCollisions()
	if err != nil {
		t.Fatalf("ClearHookCollisions failed: %v", err)
	}
	hooksAfterClear, err := mgr.GetHookCollisions()
	if err != nil {
		t.Fatalf("GetHookCollisions after clear failed: %v", err)
	}
	if len(hooksAfterClear) != 0 {
		t.Errorf("expected 0 hooks after clear, got %d", len(hooksAfterClear))
	}
}
