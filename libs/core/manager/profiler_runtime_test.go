package manager

import (
	"os"
	"path/filepath"
	"testing"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
	"gitlab.com/bherville/mundus/libs/core/store"
)

func TestGetRuntimePerformance_AggregationSortingAndClearPreservation(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	svDir := filepath.Join(tmpDir, "SavedVariables")
	if err := os.MkdirAll(addonDir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}

	profilerLua := `
MundusProfiler_SavedVars =
{
    ["LastLoadTimes"] = {
        ["LootDrop"] = 48,
        ["MiniMap"] = 22,
    },
    ["Runtime"] = {
        ["LastUpdated"] = 1700000200,
        ["Settings"] = {
            ["continuous"] = true,
            ["spikeThresholdMs"] = 35,
            ["maxStoredSpikes"] = 150,
            ["trendIntervalSec"] = 30,
        },
        ["Sessions"] = {
            [1] = {
                ["mode"] = "continuous",
                ["startedAt"] = 1700000000,
                ["endedAt"] = 1700000100,
                ["spikeThresholdMs"] = 35,
                ["totalFrames"] = 1000,
                ["spikeFrames"] = 1,
                ["avgFrameMs"] = 16.0,
                ["maxFrameMs"] = 90.0,
            },
            [2] = {
                ["mode"] = "manual",
                ["startedAt"] = 1700000110,
                ["endedAt"] = 1700000200,
                ["spikeThresholdMs"] = 35,
                ["totalFrames"] = 2000,
                ["spikeFrames"] = 2,
                ["avgFrameMs"] = 22.0,
                ["maxFrameMs"] = 480.0,
            },
        },
        ["Addons"] = {
            ["MiniMap"] = {
                ["addon"] = "MiniMap",
                ["totalMs"] = 200.0,
                ["callCount"] = 100,
                ["maxMs"] = 12.0,
                ["spikeCount"] = 0,
                ["lastSeenAt"] = 1700000150,
                ["events"] = {
                    ["OnUpdate(100ms)"] = {
                        ["eventName"] = "OnUpdate(100ms)",
                        ["sourceType"] = "update",
                        ["totalMs"] = 200.0,
                        ["callCount"] = 100,
                        ["maxMs"] = 12.0,
                        ["spikeCount"] = 0,
                    },
                },
            },
            ["LootDrop"] = {
                ["addon"] = "LootDrop",
                ["totalMs"] = 600.0,
                ["callCount"] = 20,
                ["maxMs"] = 410.0,
                ["spikeCount"] = 3,
                ["lastSeenAt"] = 1700000190,
                ["events"] = {
                    ["EVENT_LOOT_RECEIVED"] = {
                        ["eventName"] = "EVENT_LOOT_RECEIVED",
                        ["sourceType"] = "event",
                        ["totalMs"] = 500.0,
                        ["callCount"] = 10,
                        ["maxMs"] = 410.0,
                        ["spikeCount"] = 3,
                    },
                    ["EVENT_OPEN_LOOT"] = {
                        ["eventName"] = "EVENT_OPEN_LOOT",
                        ["sourceType"] = "event",
                        ["totalMs"] = 100.0,
                        ["callCount"] = 10,
                        ["maxMs"] = 20.0,
                        ["spikeCount"] = 0,
                    },
                },
            },
        },
        ["Spikes"] = {
            [1] = {
                ["timestamp"] = 1700000050,
                ["gameTimeMs"] = 5000,
                ["frameMs"] = 90.0,
                ["attributedMs"] = 50.0,
                ["unattributedMs"] = 40.0,
                ["gcDeltaKb"] = 256.0,
                ["memoryKb"] = 4096.0,
                ["zone"] = "Glenumbra",
                ["inCombat"] = false,
                ["contributors"] = {
                    [1] = { ["addon"] = "LootDrop", ["sourceType"] = "event", ["eventName"] = "EVENT_LOOT_RECEIVED", ["durationMs"] = 50.0, ["calls"] = 1 },
                },
            },
            [2] = {
                ["timestamp"] = 1700000190,
                ["gameTimeMs"] = 19000,
                ["frameMs"] = 480.0,
                ["attributedMs"] = 410.0,
                ["unattributedMs"] = 70.0,
                ["gcDeltaKb"] = -2048.0,
                ["memoryKb"] = 6144.0,
                ["zone"] = "Blackwood",
                ["inCombat"] = true,
                ["contributors"] = {
                    [1] = { ["addon"] = "LootDrop", ["sourceType"] = "event", ["eventName"] = "EVENT_LOOT_RECEIVED", ["durationMs"] = 410.0, ["calls"] = 2 },
                },
            },
        },
        ["Trends"] = {
            [2] = { ["timestamp"] = 1700000180, ["avgFrameMs"] = 22.0, ["maxFrameMs"] = 480.0, ["spikeCount"] = 2, ["frameCount"] = 2000, ["memoryKb"] = 6144.0 },
            [1] = { ["timestamp"] = 1700000060, ["avgFrameMs"] = 16.0, ["maxFrameMs"] = 90.0, ["spikeCount"] = 1, ["frameCount"] = 1000, ["memoryKb"] = 4096.0 },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(profilerLua), 0644); err != nil {
		t.Fatal(err)
	}

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath:          addonDir,
			SavedVariablesPath: svDir,
		},
	}
	mgr := New(nil, st)

	perf, err := mgr.GetRuntimePerformance()
	if err != nil {
		t.Fatalf("GetRuntimePerformance failed: %v", err)
	}

	if perf.TotalSpikes != 2 || perf.WorstSpikeMs != 480.0 {
		t.Errorf("unexpected spike KPIs: total=%d worst=%.1f", perf.TotalSpikes, perf.WorstSpikeMs)
	}
	if perf.TopCulpritAddon != "LootDrop" {
		t.Errorf("expected TopCulpritAddon LootDrop, got %q", perf.TopCulpritAddon)
	}
	// Weighted avg frame: (16*1000 + 22*2000)/3000 = 20.0
	if perf.AvgFrameMs != 20.0 {
		t.Errorf("expected weighted AvgFrameMs 20.0, got %.2f", perf.AvgFrameMs)
	}
	if len(perf.AddonSummaries) != 2 || perf.AddonSummaries[0].Addon != "LootDrop" || perf.AddonSummaries[0].AvgMs != 30.0 {
		t.Errorf("unexpected addon summaries ordering/avg: %+v", perf.AddonSummaries)
	}
	if perf.AddonSummaries[0].TopEvent != "EVENT_LOOT_RECEIVED" {
		t.Errorf("expected TopEvent EVENT_LOOT_RECEIVED, got %q", perf.AddonSummaries[0].TopEvent)
	}
	// Spikes sorted newest first
	if perf.Spikes[0].Timestamp != 1700000190 || perf.Spikes[0].Zone != "Blackwood" {
		t.Errorf("expected newest spike first, got: %+v", perf.Spikes)
	}
	// Trends sorted chronologically
	if len(perf.Trends) != 2 || perf.Trends[0].Timestamp != 1700000060 || perf.Trends[1].Timestamp != 1700000180 {
		t.Errorf("expected chronological trends, got: %+v", perf.Trends)
	}

	// ClearRuntimePerformance preserves startup load times & settings
	if err := mgr.ClearRuntimePerformance(); err != nil {
		t.Fatalf("ClearRuntimePerformance failed: %v", err)
	}

	afterClear, err := mgr.GetRuntimePerformance()
	if err != nil {
		t.Fatalf("GetRuntimePerformance after clear failed: %v", err)
	}
	if afterClear.TotalSpikes != 0 || len(afterClear.AddonSummaries) != 0 || len(afterClear.Trends) != 0 || len(afterClear.Sessions) != 0 {
		t.Errorf("expected cleared runtime telemetry, got: %+v", afterClear)
	}
	if !afterClear.Settings.Continuous || afterClear.Settings.SpikeThresholdMs != 35 || afterClear.Settings.MaxStoredSpikes != 150 || afterClear.Settings.TrendIntervalSec != 30 {
		t.Errorf("expected settings preserved after clear, got: %+v", afterClear.Settings)
	}

	loadTimes, err := esoparse.ParseProfilerSavedVars(svDir)
	if err != nil {
		t.Fatalf("ParseProfilerSavedVars after clear failed: %v", err)
	}
	if loadTimes["LootDrop"] != 48 || loadTimes["MiniMap"] != 22 {
		t.Errorf("expected startup load times preserved after clear, got: %+v", loadTimes)
	}
}

func TestGetRuntimePerformance_MissingFile(t *testing.T) {
	tmpDir := t.TempDir()
	svDir := filepath.Join(tmpDir, "SavedVariables")
	if err := os.MkdirAll(svDir, 0755); err != nil {
		t.Fatal(err)
	}

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath:          filepath.Join(tmpDir, "AddOns"),
			SavedVariablesPath: svDir,
		},
	}
	mgr := New(nil, st)

	perf, err := mgr.GetRuntimePerformance()
	if err != nil {
		t.Fatalf("expected nil error on missing SavedVariables, got: %v", err)
	}
	if perf.TotalSpikes != 0 || perf.Settings.SpikeThresholdMs != 50 {
		t.Errorf("unexpected default runtime performance: %+v", perf)
	}
	if err := mgr.ClearRuntimePerformance(); err != nil {
		t.Fatalf("ClearRuntimePerformance on missing file should not fail: %v", err)
	}
}

func TestGetRuntimePerformance_StaticEventCorrelation(t *testing.T) {
	tmpDir := t.TempDir()
	addonDir := filepath.Join(tmpDir, "AddOns")
	svDir := filepath.Join(tmpDir, "SavedVariables")

	lootDropDir := filepath.Join(addonDir, "LootDrop")
	disabledDir := filepath.Join(addonDir, "DisabledLoot")
	customEventDir := filepath.Join(addonDir, "CustomLoot")
	profilerDir := filepath.Join(addonDir, "!MundusProfiler")
	for _, d := range []string{filepath.Join(lootDropDir, "Core"), disabledDir, customEventDir, profilerDir, svDir} {
		if err := os.MkdirAll(d, 0755); err != nil {
			t.Fatal(err)
		}
	}

	// Mark DisabledLoot disabled in AddOnSettings.txt so ListInstalled respects disabled state
	if err := os.WriteFile(filepath.Join(tmpDir, "AddOnSettings.txt"), []byte(`SET AddonEnabled.2.1 "DisabledLoot" "0"`+"\n"), 0644); err != nil {
		t.Fatal(err)
	}

	// Enabled LootDrop registers EVENT_LOOT_RECEIVED
	if err := os.WriteFile(filepath.Join(lootDropDir, "Core", "LootHandler.lua"), []byte(`
EVENT_MANAGER:RegisterForEvent("LootDrop", EVENT_LOOT_RECEIVED, OnLoot)
EVENT_MANAGER:RegisterForEvent("LootDrop", EVENT_OPEN_LOOT, OnOpen)
`), 0644); err != nil {
		t.Fatal(err)
	}
	// Disabled addon should be ignored
	if err := os.WriteFile(filepath.Join(disabledDir, "Main.lua"), []byte(`EVENT_MANAGER:RegisterForEvent("DisabledLoot", EVENT_LOOT_RECEIVED, OnLoot)`), 0644); err != nil {
		t.Fatal(err)
	}
	// Identifier boundary check: EVENT_LOOT_RECEIVED_CUSTOM must not match EVENT_LOOT_RECEIVED
	if err := os.WriteFile(filepath.Join(customEventDir, "Main.lua"), []byte(`local EVENT_LOOT_RECEIVED_CUSTOM = 999`), 0644); err != nil {
		t.Fatal(err)
	}
	// !MundusProfiler itself must be skipped
	if err := os.WriteFile(filepath.Join(profilerDir, "MundusProfiler.lua"), []byte(`local e = "EVENT_LOOT_RECEIVED"`), 0644); err != nil {
		t.Fatal(err)
	}

	profilerLua := `
MundusProfiler_SavedVars = {
    ["Runtime"] = {
        ["Settings"] = { ["continuous"] = false, ["spikeThresholdMs"] = 50, ["maxStoredSpikes"] = 200, ["trendIntervalSec"] = 60 },
        ["Addons"] = {
            ["ESO Event"] = {
                ["addon"] = "ESO Event",
                ["totalMs"] = 0,
                ["callCount"] = 1,
                ["maxMs"] = 0,
                ["spikeCount"] = 1,
                ["lastSeenAt"] = 1700000100,
                ["events"] = {
                    ["EVENT_LOOT_RECEIVED"] = { ["eventName"] = "EVENT_LOOT_RECEIVED", ["sourceType"] = "event", ["totalMs"] = 0, ["callCount"] = 1, ["maxMs"] = 0, ["spikeCount"] = 1 },
                },
            },
        },
        ["Spikes"] = {
            [1] = {
                ["timestamp"] = 1700000100,
                ["gameTimeMs"] = 5000,
                ["frameMs"] = 480.0,
                ["attributedMs"] = 0,
                ["unattributedMs"] = 480.0,
                ["gcDeltaKb"] = 0,
                ["memoryKb"] = 4096.0,
                ["zone"] = "Blackwood",
                ["inCombat"] = false,
                ["contributors"] = {
                    [1] = { ["addon"] = "ESO Event", ["sourceType"] = "event", ["eventName"] = "EVENT_LOOT_RECEIVED", ["durationMs"] = 0, ["calls"] = 1 },
                },
            },
        },
    },
}
`
	if err := os.WriteFile(filepath.Join(svDir, "!MundusProfiler.lua"), []byte(profilerLua), 0644); err != nil {
		t.Fatal(err)
	}

	st := &MockLocalStorerForAutolink{
		cfg: store.Config{
			AddonPath:          addonDir,
			SavedVariablesPath: svDir,
		},
		addons: []domain.Addon{
			{
				InstalledPath: lootDropDir,
				IsEnabled:     true,
				Metadata:      domain.AddonMetadata{ID: "loot-drop", Name: "Loot Drop"},
			},
			{
				InstalledPath: disabledDir,
				IsEnabled:     false,
				Metadata:      domain.AddonMetadata{ID: "disabled-loot", Name: "Disabled Loot"},
			},
			{
				InstalledPath: customEventDir,
				IsEnabled:     true,
				Metadata:      domain.AddonMetadata{ID: "custom-loot", Name: "Custom Loot"},
			},
			{
				InstalledPath: profilerDir,
				IsEnabled:     true,
				Metadata:      domain.AddonMetadata{ID: "mundus:mundus-profiler", Name: "Mundus Profiler"},
			},
		},
	}
	mgr := New(nil, st)

	perf, err := mgr.GetRuntimePerformance()
	if err != nil {
		t.Fatalf("GetRuntimePerformance failed: %v", err)
	}

	if perf.TopCulpritAddon != "Loot Drop" {
		t.Errorf("expected TopCulpritAddon to promote suspected enabled addon 'Loot Drop', got %q", perf.TopCulpritAddon)
	}
	if len(perf.Spikes) != 1 || len(perf.Spikes[0].SuspectedAddons) != 1 {
		t.Fatalf("expected 1 suspected addon on spike, got: %+v", perf.Spikes)
	}
	s := perf.Spikes[0].SuspectedAddons[0]
	if s.Addon != "Loot Drop" || s.AddonFolder != "LootDrop" || s.SampleFile != "Core/LootHandler.lua" || s.MatchCount != 1 {
		t.Errorf("unexpected suspect details: %+v", s)
	}
}
