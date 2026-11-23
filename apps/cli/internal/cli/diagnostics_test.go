package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/viper"
)

func TestCLI_DiagnosticsCommands(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	liveDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live")
	addonDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	os.MkdirAll(filepath.Join(addonDir, "TestAddon"), 0755)
	os.MkdirAll(svDir, 0755)

	os.WriteFile(filepath.Join(addonDir, "TestAddon", "TestAddon.lua"), []byte("EVENT_MANAGER:RegisterForEvent('TestAddon', EVENT_LOOT_RECEIVED, function() end)"), 0644)
	os.WriteFile(filepath.Join(addonDir, "TestAddon", "TestAddon.txt"), []byte("## Title: TestAddon\n## Version: 1.0.0\n"), 0644)

	// Save installed addon into store
	configDir := filepath.Join(tmpDir, ".config", "Mundus", "live")
	os.MkdirAll(configDir, 0755)
	installedJSON := `[
		{
			"installed_path": "` + filepath.Join(addonDir, "TestAddon") + `",
			"is_enabled": true,
			"metadata": {
				"id": "test-addon",
				"name": "TestAddon"
			}
		}
	]`
	os.WriteFile(filepath.Join(configDir, "installed.json"), []byte(installedJSON), 0644)

	// Mock Reporter
	mockReporter := `
MundusReporter_SavedVars =
{
    ["Errors"] = 
    {
        ["addons/TestAddon/TestAddon.lua:10: nil error"] = 
        {
            ["timestamp"] = 171234567,
            ["message"] = "addons/TestAddon/TestAddon.lua:10: nil error",
            ["count"] = 5,
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusReporter.lua"), []byte(mockReporter), 0644)

	// Mock Inspector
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
                    ["count"] = 2,
                    ["timestamp"] = 171234568,
                },
            },
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusInspector.lua"), []byte(mockInspector), 0644)

	// Mock Profiler Runtime
	mockProfiler := `
MundusProfiler_SavedVars =
{
    ["LastLoadTimes"] = { ["TestAddon"] = 30 },
    ["Runtime"] = {
        ["Settings"] = { ["continuous"] = true, ["spikeThresholdMs"] = 50, ["maxStoredSpikes"] = 200, ["trendIntervalSec"] = 60 },
        ["Addons"] = {
            ["TestAddon"] = {
                ["addon"] = "TestAddon",
                ["totalMs"] = 480.0,
                ["callCount"] = 12,
                ["maxMs"] = 410.0,
                ["spikeCount"] = 1,
                ["lastSeenAt"] = 171234570,
                ["events"] = {
                    ["EVENT_LOOT_RECEIVED"] = { ["eventName"] = "EVENT_LOOT_RECEIVED", ["sourceType"] = "event", ["totalMs"] = 480.0, ["callCount"] = 12, ["maxMs"] = 410.0, ["spikeCount"] = 1 },
                },
            },
        },
        ["Spikes"] = {
            [1] = {
                ["timestamp"] = 171234570,
                ["gameTimeMs"] = 5000,
                ["frameMs"] = 485.0,
                ["attributedMs"] = 410.0,
                ["unattributedMs"] = 75.0,
                ["gcDeltaKb"] = -512.0,
                ["memoryKb"] = 4096.0,
                ["zone"] = "Deshaan",
                ["inCombat"] = true,
                ["contributors"] = {
                    [1] = { ["addon"] = "TestAddon", ["sourceType"] = "event", ["eventName"] = "EVENT_LOOT_RECEIVED", ["durationMs"] = 410.0, ["calls"] = 2 },
                },
            },
        },
        ["Trends"] = {
            [1] = {
                ["timestamp"] = 171234560,
                ["avgFrameMs"] = 19.5,
                ["maxFrameMs"] = 485.0,
                ["spikeCount"] = 1,
                ["frameCount"] = 1800,
                ["memoryKb"] = 4096.0,
                ["topAddons"] = {
                    [1] = { ["addon"] = "TestAddon", ["totalMs"] = 480.0, ["spikeCount"] = 1 },
                },
            },
        },
    },
}
`
	os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(mockProfiler), 0644)

	viper.Reset()
	_ = viper.BindPFlag("output", rootCmd.PersistentFlags().Lookup("output"))

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	// 1. diagnostics load
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "load"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics load failed: %v", err)
	}
	if !strings.Contains(buf.String(), "TestAddon") {
		t.Errorf("expected TestAddon in diagnostics load output, got: %s", buf.String())
	}

	// 2. diagnostics errors
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "errors"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics errors failed: %v", err)
	}
	if !strings.Contains(buf.String(), "TestAddon") {
		t.Errorf("expected TestAddon in diagnostics errors output, got: %s", buf.String())
	}

	// 3. diagnostics hooks
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "hooks"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics hooks failed: %v", err)
	}
	if !strings.Contains(buf.String(), "ZO_Compass_Update") {
		t.Errorf("expected ZO_Compass_Update in diagnostics hooks output, got: %s", buf.String())
	}

	// 4. diagnostics runtime (summary, spikes filtered by event, trends)
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "runtime"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics runtime summary failed: %v", err)
	}
	if !strings.Contains(buf.String(), "TestAddon") || !strings.Contains(buf.String(), "EVENT_LOOT_RECEIVED") {
		t.Errorf("expected TestAddon & EVENT_LOOT_RECEIVED in diagnostics runtime output, got: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "runtime", "--view", "spikes", "--event", "LOOT", "--output", "json"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics runtime spikes json failed: %v", err)
	}
	if !strings.Contains(buf.String(), "EVENT_LOOT_RECEIVED") || !strings.Contains(buf.String(), "485") || !strings.Contains(buf.String(), "suspected_addons") {
		t.Errorf("expected spike JSON output with suspected_addons, got: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "runtime", "--view", "trends", "--output", "table"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics runtime trends failed: %v", err)
	}
	if !strings.Contains(buf.String(), "19.5") || !strings.Contains(buf.String(), "TestAddon") {
		t.Errorf("expected trend row in diagnostics runtime trends output, got: %s", buf.String())
	}

	// 5. diagnostics export
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "export", "--format", "markdown"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics export failed: %v", err)
	}
	if !strings.Contains(buf.String(), "# Mundus Performance & Diagnostics Report") || !strings.Contains(buf.String(), "## 4. Runtime Performance & Frame Spikes") {
		t.Errorf("expected markdown report headers, got: %s", buf.String())
	}

	// 6. diagnostics clear --type runtime (preserves startup load times & settings)
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "clear", "--type", "runtime"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics clear --type runtime failed: %v", err)
	}
	if !strings.Contains(buf.String(), "Runtime performance telemetry successfully cleared") {
		t.Errorf("expected runtime cleared message, got: %s", buf.String())
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "runtime", "--view", "spikes"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics runtime spikes after clear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "No matching frame spikes recorded") {
		t.Errorf("expected no spikes message after clear, got: %s", buf.String())
	}

	// 7. diagnostics clear --type all
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "clear", "--type", "all"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics clear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "cleared") {
		t.Errorf("expected cleared confirmation, got: %s", buf.String())
	}

	// Verify errors are gone
	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "errors"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics errors after clear failed: %v", err)
	}
	if !strings.Contains(buf.String(), "No runtime errors recorded") {
		t.Errorf("expected no errors message, got: %s", buf.String())
	}
	// Reset global output flag after json test
	_ = rootCmd.PersistentFlags().Set("output", "table")
}

func TestCLI_DiagnosticsErrorsFiltersBenignProbes(t *testing.T) {
	tmpDir := t.TempDir()
	t.Setenv("USERPROFILE", tmpDir)
	t.Setenv("HOME", tmpDir)

	liveDir := filepath.Join(tmpDir, "Documents", "Elder Scrolls Online", "live")
	addonDir := filepath.Join(liveDir, "AddOns")
	svDir := filepath.Join(liveDir, "SavedVariables")
	if err := os.MkdirAll(addonDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}

	// 1. Mixed genuine error + LibDebugLogger Time Sync B
	mixedReporter := `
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
        ["addons/RealAddon/RealAddon.lua:10: nil error"] =
        {
            ["timestamp"] = 1795135700,
            ["message"] = "addons/RealAddon/RealAddon.lua:10: nil error",
            ["count"] = 2,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(svDir, "!MundusReporter.lua"), []byte(mixedReporter), 0644); err != nil {
		t.Fatal(err)
	}

	viper.Reset()
	_ = viper.BindPFlag("output", rootCmd.PersistentFlags().Lookup("output"))
	_ = rootCmd.PersistentFlags().Set("output", "table")

	buf := new(bytes.Buffer)
	OutWriter = buf
	ErrWriter = buf
	rootCmd.SetOut(buf)
	rootCmd.SetErr(buf)

	rootCmd.SetArgs([]string{"diagnostics", "errors"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics errors failed: %v", err)
	}
	out := buf.String()
	if !strings.Contains(out, "RealAddon") {
		t.Errorf("expected RealAddon in diagnostics errors output, got: %s", out)
	}
	if strings.Contains(out, "LibDebugLogger") || strings.Contains(out, "Time Sync B") {
		t.Errorf("expected Time Sync B probe to be filtered from diagnostics errors output, got: %s", out)
	}

	// 2. Only Time Sync B recorded -> reports no runtime errors
	onlyProbeReporter := `
MundusReporter_SavedVars =
{
    ["Errors"] =
    {
        ["user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B"] =
        {
            ["timestamp"] = 1795135697,
            ["message"] = "user:/AddOns/LibDebugLogger/TimeSync.lua:17: Time Sync B",
            ["count"] = 1,
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(svDir, "!MundusReporter.lua"), []byte(onlyProbeReporter), 0644); err != nil {
		t.Fatal(err)
	}

	buf.Reset()
	rootCmd.SetArgs([]string{"diagnostics", "errors"})
	if err := rootCmd.Execute(); err != nil {
		t.Fatalf("diagnostics errors failed for probe-only file: %v", err)
	}
	if !strings.Contains(buf.String(), "No runtime errors recorded.") {
		t.Errorf("expected 'No runtime errors recorded.' when only Time Sync B exists, got: %s", buf.String())
	}
}
