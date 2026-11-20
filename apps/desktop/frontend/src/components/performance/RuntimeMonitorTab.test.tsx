import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { RuntimeMonitorTab } from "./RuntimeMonitorTab";
import { RuntimePerformanceData } from "./types";

const sampleData: RuntimePerformanceData = {
  settings: {
    continuous: true,
    spike_threshold_ms: 45,
    max_stored_spikes: 200,
    trend_interval_sec: 60,
  },
  total_spikes: 2,
  worst_spike_ms: 485,
  avg_frame_ms: 19.4,
  top_culprit_addon: "LootDrop",
  last_updated: 1700000200,
  addon_summaries: [
    {
      addon: "LootDrop",
      total_ms: 520,
      call_count: 20,
      avg_ms: 26,
      max_ms: 420,
      spike_count: 2,
      last_seen_at: 1700000200,
      top_event: "EVENT_LOOT_RECEIVED",
    },
    {
      addon: "MiniMap",
      total_ms: 80,
      call_count: 40,
      avg_ms: 2,
      max_ms: 12,
      spike_count: 0,
      last_seen_at: 1700000180,
      top_event: "OnUpdate(100ms)",
    },
  ],
  spikes: [
    {
      timestamp: 1700000200,
      game_time_ms: 85000,
      frame_ms: 485,
      attributed_ms: 420,
      unattributed_ms: 65,
      gc_delta_kb: -1024,
      memory_kb: 8192,
      zone: "Blackwood",
      in_combat: false,
      contributors: [
        {
          addon: "LootDrop",
          source_type: "event",
          event_name: "EVENT_LOOT_RECEIVED",
          duration_ms: 420,
          calls: 2,
        },
      ],
      suspected_addons: [
        {
          addon: "LootDrop",
          addon_folder: "LootDrop",
          events: ["EVENT_LOOT_RECEIVED"],
          match_count: 3,
          sample_file: "Core/LootHandler.lua",
        },
      ],
    },
    {
      timestamp: 1700000100,
      game_time_ms: 42000,
      frame_ms: 95,
      attributed_ms: 55,
      unattributed_ms: 40,
      gc_delta_kb: 128,
      memory_kb: 7168,
      zone: "Deshaan",
      in_combat: true,
      contributors: [
        {
          addon: "CombatAlerts",
          source_type: "event",
          event_name: "EVENT_COMBAT_EVENT",
          duration_ms: 55,
          calls: 5,
        },
      ],
    },
  ],
  trends: [
    {
      timestamp: 1700000100,
      avg_frame_ms: 18.2,
      max_frame_ms: 95,
      spike_count: 1,
      frame_count: 3000,
      memory_kb: 7168,
    },
    {
      timestamp: 1700000200,
      avg_frame_ms: 20.6,
      max_frame_ms: 485,
      spike_count: 1,
      frame_count: 3000,
      memory_kb: 8192,
    },
  ],
};

describe("RuntimeMonitorTab", () => {
  it("renders install CTA and empty state when Mundus Profiler is not installed", () => {
    const onInstall = vi.fn();
    render(
      <RuntimeMonitorTab
        data={null}
        isLoading={false}
        error={null}
        isClearing={false}
        isProfilerInstalled={false}
        hasProfilerUpdate={false}
        isInstallingProfiler={false}
        installedAddons={[]}
        toggling={{}}
        onInstallProfiler={onInstall}
        onRefresh={vi.fn()}
        onClear={vi.fn()}
        onToggleAddon={vi.fn()}
        onOpenAddonDetails={vi.fn()}
      />,
    );

    expect(screen.getByText("Mundus Profiler Not Installed")).toBeInTheDocument();
    expect(screen.getByText("No Runtime Telemetry Recorded Yet")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Install Profiler"));
    expect(onInstall).toHaveBeenCalledTimes(1);
  });

  it("filters spikes by LOOT event, renders detail breakdown and trends, and triggers clear", () => {
    const onClear = vi.fn();
    render(
      <RuntimeMonitorTab
        data={sampleData}
        isLoading={false}
        error={null}
        isClearing={false}
        isProfilerInstalled={true}
        hasProfilerUpdate={false}
        isInstallingProfiler={false}
        installedAddons={[
          {
            installed_path: "/AddOns/LootDrop",
            is_enabled: true,
            metadata: { id: "loot-drop", name: "LootDrop" },
          },
        ]}
        toggling={{}}
        onInstallProfiler={vi.fn()}
        onRefresh={vi.fn()}
        onClear={onClear}
        onToggleAddon={vi.fn()}
        onOpenAddonDetails={vi.fn()}
      />,
    );

    expect(screen.getByText("Continuous")).toBeInTheDocument();
    expect(screen.getAllByText("485.0 ms").length).toBeGreaterThan(0);
    expect(screen.getByText("Blackwood")).toBeInTheDocument();
    expect(screen.getByText("Lua GC Sweep")).toBeInTheDocument();
    expect(screen.getByText(/Suspected Enabled Addons Listening to Trigger Events/i)).toBeInTheDocument();
    expect(screen.getByText(/Core\/LootHandler\.lua/i)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Runtime performance trends chart" })).toBeInTheDocument();

    // Filter by LOOT event -> narrows from 2 spikes to 1 spike
    const eventInput = screen.getByLabelText("Filter spikes by event");
    fireEvent.change(eventInput, { target: { value: "LOOT" } });

    expect(screen.queryByText("95.0 ms")).not.toBeInTheDocument();
    expect(screen.queryByText("EVENT_COMBAT_EVENT")).not.toBeInTheDocument();
    expect(screen.getAllByText("EVENT_LOOT_RECEIVED").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText("Clear Runtime Data"));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
