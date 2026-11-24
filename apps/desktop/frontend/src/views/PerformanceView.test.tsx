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
    fetchInstalled: vi.fn().mockResolvedValue(undefined),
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

  it("renders rich matched addon chips in Hook Conflicts and opens AddonDetailsModal on click", async () => {
    const setActiveAddonDetails = vi.fn();
    useAddonStore.setState({ setActiveAddonDetails });

    render(<PerformanceView />);

    fireEvent.click(screen.getByText("Hook Conflicts"));

    await waitFor(() => {
      expect(screen.getByText("ZO_Compass_Update")).toBeInTheDocument();
    });

    const chipBtn = screen.getByRole("button", {
      name: "View details for Test Addon",
    });
    expect(chipBtn).toBeInTheDocument();
    expect(screen.getByText("Test Addon")).toBeInTheDocument();
    expect(screen.getByText("TestAddon")).toBeInTheDocument();
    expect(screen.getByText("v1.0.0")).toBeInTheDocument();
    expect(screen.getByText("(x1)")).toBeInTheDocument();

    fireEvent.click(chipBtn);
    expect(setActiveAddonDetails).toHaveBeenCalledTimes(1);
    expect(setActiveAddonDetails).toHaveBeenCalledWith(
      expect.objectContaining({
        installed_path: "/AddOns/TestAddon",
        metadata: expect.objectContaining({ id: "test-addon" }),
      }),
    );
  });

  it("renders disabled and update indicators and closes export menu when opening addon details", async () => {
    const setActiveAddonDetails = vi.fn();
    useAddonStore.setState({
      installed: [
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
          is_enabled: false,
          installed_path: "/AddOns/TestAddon",
        } as any,
      ],
      updates: [{ id: "test-addon", version: "1.2.0" } as any],
      setActiveAddonDetails,
    });

    render(<PerformanceView />);

    fireEvent.click(screen.getByText("Export Diagnostics"));
    expect(screen.getByText("Copy for AI (Markdown)")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Hook Conflicts"));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "View details for Test Addon" }),
      ).toBeInTheDocument();
    });

    expect(screen.getByText("Disabled")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Update available: v1.2.0"),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "View details for Test Addon" }),
    );
    expect(setActiveAddonDetails).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Copy for AI (Markdown)")).not.toBeInTheDocument();
  });

  it("handles multi-caller collisions with matched, uninstalled, and Unknown callers gracefully", async () => {
    const setActiveAddonDetails = vi.fn();
    useAddonStore.setState({ setActiveAddonDetails });

    // @ts-ignore
    window.go.main.App.GetHookCollisions = vi.fn().mockResolvedValue([
      {
        target: "SetAttachedMailItem",
        type: "PostHook",
        callers: [
          {
            addon: "TestAddon",
            line: "user:/AddOns/TestAddon/main.lua:40",
            count: 2,
            timestamp: 1712345678,
          },
          {
            addon: "RemovedAddon",
            line: "user:/AddOns/RemovedAddon/mail.lua:12",
            count: 1,
            timestamp: 1712345678,
          },
          {
            addon: "Unknown",
            line: "esoui/ingame/mail/mail.lua:100",
            count: 4,
            timestamp: 1712345678,
          },
        ],
      },
    ]);

    render(<PerformanceView />);
    fireEvent.click(screen.getByText("Hook Conflicts"));

    await waitFor(() => {
      expect(screen.getByText("SetAttachedMailItem")).toBeInTheDocument();
    });

    const matchedBtn = screen.getByRole("button", {
      name: "View details for Test Addon",
    });
    fireEvent.click(matchedBtn);
    expect(setActiveAddonDetails).toHaveBeenCalledTimes(1);

    const removedEl = screen.getByText("RemovedAddon").closest("div")!;
    expect(removedEl.closest("button")).toBeNull();
    expect(removedEl.getAttribute("title")).toContain(
      "Addon is not currently installed",
    );

    const unknownEl = screen.getByText("Unknown").closest("div")!;
    expect(unknownEl.closest("button")).toBeNull();
    expect(unknownEl.getAttribute("title")).toContain(
      "Unable to match to an installed addon",
    );

    fireEvent.click(removedEl);
    fireEvent.click(unknownEl);
    expect(setActiveAddonDetails).toHaveBeenCalledTimes(1);
  });

  it("filters Hook Conflicts by resolved addon display name and opens suspected addon from Error Logs", async () => {
    const setActiveAddonDetails = vi.fn();
    useAddonStore.setState({ setActiveAddonDetails });

    render(<PerformanceView />);

    // Filter Hook Conflicts by display name ("Test Addon")
    fireEvent.click(screen.getByText("Hook Conflicts"));
    await waitFor(() => {
      expect(screen.getByText("ZO_Compass_Update")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(
      "Search hook targets or addons...",
    );
    fireEvent.change(searchInput, { target: { value: "Test Addon" } });
    expect(screen.getByText("ZO_Compass_Update")).toBeInTheDocument();

    // Switch to Error Logs and click the resolved suspected addon chip
    fireEvent.click(screen.getByText("Error Logs"));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "View details for Test Addon" }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "View details for Test Addon" }),
    );
    expect(setActiveAddonDetails).toHaveBeenCalledWith(
      expect.objectContaining({
        installed_path: "/AddOns/TestAddon",
      }),
    );
  });
});
