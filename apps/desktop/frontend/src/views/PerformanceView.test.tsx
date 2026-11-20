import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PerformanceView } from "./PerformanceView";
import { useAddonStore } from "../stores/addonStore";

// Mock Wails runtime
beforeEach(() => {
  vi.resetAllMocks();
  // @ts-ignore
  window.go = {
    main: {
      App: {
        AnalyzeLoadImpact: vi.fn().mockResolvedValue({
          TestAddon: {
            folder_size_bytes: 10240,
            lua_file_count: 5,
            sv_size_bytes: 2048,
            impact_score: 15,
            impact_level: "Low",
          },
        }),
        GetErrorLogs: vi.fn().mockResolvedValue([
          {
            message: "addons/TestAddon/main.lua:20: attempt to call nil",
            timestamp: 1712345678,
            count: 3,
            suspected_addon: "TestAddon",
          },
          {
            message: "addons/OtherAddon/init.lua:10: bad argument",
            timestamp: 1712345999,
            count: 10,
            suspected_addon: "OtherAddon",
          },
        ]),
        GetHookCollisions: vi.fn().mockResolvedValue([
          {
            target: "ZO_Compass_Update",
            type: "PreHook",
            callers: [
              {
                addon: "TestAddon",
                line: "user:/AddOns/TestAddon/main.lua:40",
                count: 1,
                timestamp: 1712345678,
              },
            ],
          },
        ]),
        GetDiagnosticsReport: vi.fn().mockResolvedValue("# Mock Diagnostics Report"),
        SaveDiagnosticsReport: vi.fn().mockResolvedValue("/path/to/report.md"),
        ClearErrorLogs: vi.fn().mockResolvedValue(undefined),
        ClearHookCollisions: vi.fn().mockResolvedValue(undefined),
        GetRuntimePerformance: vi.fn().mockResolvedValue({
          settings: {
            continuous: true,
            spike_threshold_ms: 50,
            max_stored_spikes: 200,
            trend_interval_sec: 60,
          },
          total_spikes: 1,
          worst_spike_ms: 420,
          avg_frame_ms: 18.5,
          top_culprit_addon: "TestAddon",
          last_updated: 1712345678,
          addon_summaries: [
            {
              addon: "TestAddon",
              total_ms: 420,
              call_count: 4,
              avg_ms: 105,
              max_ms: 400,
              spike_count: 1,
              last_seen_at: 1712345678,
              top_event: "EVENT_LOOT_RECEIVED",
            },
          ],
          spikes: [
            {
              timestamp: 1712345678,
              game_time_ms: 5000,
              frame_ms: 420,
              attributed_ms: 400,
              unattributed_ms: 20,
              gc_delta_kb: 100,
              memory_kb: 4096,
              zone: "Glenumbra",
              in_combat: false,
              contributors: [
                {
                  addon: "TestAddon",
                  source_type: "event",
                  event_name: "EVENT_LOOT_RECEIVED",
                  duration_ms: 400,
                  calls: 1,
                },
              ],
            },
          ],
          trends: [],
        }),
        ClearRuntimePerformance: vi.fn().mockResolvedValue(undefined),
      },
    },
  };

  useAddonStore.setState({
    installed: [
      {
        metadata: {
          id: "mundus:mundus-profiler",
          name: "Mundus Profiler",
          version: "1.0.0",
        },
        is_enabled: true,
        installed_path: "/AddOns/MundusProfiler",
      } as any,
      {
        metadata: {
          id: "mundus:mundus-reporter",
          name: "Mundus Reporter",
          version: "1.0.0",
        },
        is_enabled: true,
        installed_path: "/AddOns/MundusReporter",
      } as any,
      {
        metadata: {
          id: "mundus:mundus-inspector",
          name: "Mundus Inspector",
          version: "1.0.0",
        },
        is_enabled: true,
        installed_path: "/AddOns/MundusInspector",
      } as any,
      {
        metadata: {
          id: "test-addon",
          name: "Test Addon",
          version: "1.0.0",
        },
        is_enabled: true,
        installed_path: "/AddOns/TestAddon",
      } as any,
    ],
    updates: [],
    isInstalling: {},
    setAddonEnabled: vi.fn().mockResolvedValue(undefined),
    setActiveAddonDetails: vi.fn(),
  });
});

describe("PerformanceView", () => {
  it("renders title, tabs, and export diagnostics button", async () => {
    render(<PerformanceView />);

    expect(screen.getByText("Performance & Diagnostics")).toBeInTheDocument();
    expect(screen.getByText("Load Impact")).toBeInTheDocument();
    expect(screen.getByText("Error Logs")).toBeInTheDocument();
    expect(screen.getByText("Hook Conflicts")).toBeInTheDocument();
    expect(screen.getByText("Export Diagnostics")).toBeInTheDocument();
  });

  it("opens export dropdown when clicking Export Diagnostics", async () => {
    render(<PerformanceView />);

    const exportBtn = screen.getByText("Export Diagnostics");
    fireEvent.click(exportBtn);

    expect(screen.getByText("Copy for AI (Markdown)")).toBeInTheDocument();
    expect(screen.getByText("Save Markdown (.md)")).toBeInTheDocument();
    expect(screen.getByText("Save JSON (.json)")).toBeInTheDocument();
  });

  it("switches to Error Logs tab, displays formatted dates, sorting, and clear logs", async () => {
    render(<PerformanceView />);

    const errorTabBtn = screen.getByText("Error Logs");
    fireEvent.click(errorTabBtn);

    await waitFor(() => {
      expect(screen.getAllByText("TestAddon").length).toBeGreaterThan(0);
      expect(screen.getByText("OtherAddon")).toBeInTheDocument();
    });

    // Check sort selector
    expect(screen.getByTitle("Sort Error Logs")).toBeInTheDocument();

    // Check buttons
    expect(screen.getByText("Copy Logs")).toBeInTheDocument();
    expect(screen.getByText("Clear Logs")).toBeInTheDocument();

    // Check date formatting in list
    expect(screen.getAllByText(/Last:/i).length).toBeGreaterThan(0);
  });

  it("switches to Hook Conflicts tab and shows Clear Hooks button", async () => {
    render(<PerformanceView />);

    const hooksTabBtn = screen.getByText("Hook Conflicts");
    fireEvent.click(hooksTabBtn);

    await waitFor(() => {
      expect(screen.getByText("ZO_Compass_Update")).toBeInTheDocument();
    });

    expect(screen.getByText("Copy Hooks")).toBeInTheDocument();
    expect(screen.getByText("Clear Hooks")).toBeInTheDocument();
  });

  it("switches to Runtime Monitor tab, loads runtime data, and clears runtime telemetry", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<PerformanceView />);

    const runtimeTabBtn = screen.getByText("Runtime Monitor");
    fireEvent.click(runtimeTabBtn);

    await waitFor(() => {
      // @ts-ignore
      expect(window.go.main.App.GetRuntimePerformance).toHaveBeenCalled();
      expect(screen.getAllByText("420.0 ms").length).toBeGreaterThan(0);
      expect(screen.getAllByText("EVENT_LOOT_RECEIVED").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByText("Clear Runtime Data"));
    await waitFor(() => {
      // @ts-ignore
      expect(window.go.main.App.ClearRuntimePerformance).toHaveBeenCalled();
    });
  });
});
