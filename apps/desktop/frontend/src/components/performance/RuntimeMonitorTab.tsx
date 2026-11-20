import React, { useMemo, useState, useEffect } from "react";
import {
  AlertTriangle,
  CheckCircle,
  Download,
  RefreshCw,
  Trash2,
  Search,
  Swords,
  Gauge,
  Activity,
  ExternalLink,
  ArrowUpDown,
} from "lucide-react";
import { HelpButton } from "../help/HelpButton";
import { ToggleSwitch } from "../UIComponents";
import { SpikeDetailPanel } from "./SpikeDetailPanel";
import { PerformanceTrendChart } from "./PerformanceTrendChart";
import {
  RuntimeAddonSummary,
  RuntimePerformanceData,
  RuntimeSpike,
} from "./types";

interface InstalledAddonLike {
  installed_path: string;
  is_enabled: boolean;
  metadata: {
    id: string;
    name: string;
  };
}

interface RuntimeMonitorTabProps {
  data: RuntimePerformanceData | null;
  isLoading: boolean;
  error: string | null;
  isClearing: boolean;
  isProfilerInstalled: boolean;
  hasProfilerUpdate: boolean;
  isInstallingProfiler: boolean;
  installedAddons: InstalledAddonLike[];
  toggling: Record<string, boolean>;
  onInstallProfiler: () => void;
  onRefresh: () => void;
  onClear: () => void;
  onToggleAddon: (folderName: string, name: string, isEnabled: boolean) => void;
  onOpenAddonDetails: (addon: InstalledAddonLike) => void;
}

type AddonSortKey =
  | "spike_count"
  | "max_ms"
  | "total_ms"
  | "avg_ms"
  | "call_count"
  | "addon";

function formatShortTimestamp(epochSec: number): string {
  if (!epochSec) return "Unknown";
  return new Date(epochSec * 1000).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function RuntimeMonitorTab({
  data,
  isLoading,
  error,
  isClearing,
  isProfilerInstalled,
  hasProfilerUpdate,
  isInstallingProfiler,
  installedAddons,
  toggling,
  onInstallProfiler,
  onRefresh,
  onClear,
  onToggleAddon,
  onOpenAddonDetails,
}: RuntimeMonitorTabProps) {
  // Spike inspector filters
  const [search, setSearch] = useState("");
  const [addonFilter, setAddonFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("");
  const [combatOnly, setCombatOnly] = useState(false);
  const [minMs, setMinMs] = useState("");
  const [spikeSort, setSpikeSort] = useState<"newest" | "worst">("newest");
  const [selectedSpike, setSelectedSpike] = useState<RuntimeSpike | null>(null);

  // Addon breakdown sorting
  const [addonSortKey, setAddonSortKey] = useState<AddonSortKey>("spike_count");
  const [addonSortDir, setAddonSortDir] = useState<"desc" | "asc">("desc");

  const spikes = data?.spikes || [];
  const addonSummaries = data?.addon_summaries || [];
  const trends = data?.trends || [];

  // Map installed addon folder names (lowercase) to installed addon records
  const installedByFolder = useMemo(() => {
    const map = new Map<string, InstalledAddonLike>();
    for (const a of installedAddons) {
      const folder = a.installed_path
        ? a.installed_path.split(/[\\/]/).pop() || ""
        : "";
      if (folder) {
        map.set(folder.toLowerCase(), a);
      }
    }
    return map;
  }, [installedAddons]);

  const availableAddons = useMemo(() => {
    const set = new Set<string>();
    for (const a of addonSummaries) {
      if (a.addon) set.add(a.addon);
    }
    for (const sp of spikes) {
      for (const c of sp.contributors || []) {
        if (c.addon) set.add(c.addon);
      }
      for (const s of sp.suspected_addons || []) {
        if (s.addon) set.add(s.addon);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [addonSummaries, spikes]);

  const filteredSpikes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const evQ = eventFilter.trim().toLowerCase();
    const minMsVal = parseFloat(minMs);
    const hasMinMs = !Number.isNaN(minMsVal) && minMsVal > 0;

    const list = spikes.filter((sp) => {
      if (combatOnly && !sp.in_combat) return false;
      if (hasMinMs && sp.frame_ms < minMsVal) return false;

      const contribs = sp.contributors || [];
      const suspects = sp.suspected_addons || [];
      if (addonFilter !== "all") {
        const hasAddon =
          contribs.some((c) => c.addon === addonFilter) ||
          suspects.some(
            (s) => s.addon === addonFilter || s.addon_folder === addonFilter,
          );
        if (!hasAddon) return false;
      }

      if (evQ) {
        const hasEvent = contribs.some((c) =>
          c.event_name.toLowerCase().includes(evQ),
        );
        if (!hasEvent) return false;
      }

      if (q) {
        const zoneMatch = (sp.zone || "").toLowerCase().includes(q);
        const contribMatch = contribs.some(
          (c) =>
            c.addon.toLowerCase().includes(q) ||
            c.event_name.toLowerCase().includes(q),
        );
        const suspectMatch = suspects.some(
          (s) =>
            s.addon.toLowerCase().includes(q) ||
            s.addon_folder.toLowerCase().includes(q),
        );
        if (!zoneMatch && !contribMatch && !suspectMatch) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (spikeSort === "worst") {
        if (b.frame_ms !== a.frame_ms) return b.frame_ms - a.frame_ms;
      }
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.game_time_ms - a.game_time_ms;
    });
  }, [spikes, search, addonFilter, eventFilter, combatOnly, minMs, spikeSort]);

  useEffect(() => {
    if (filteredSpikes.length === 0) {
      setSelectedSpike(null);
      return;
    }
    if (
      !selectedSpike ||
      !filteredSpikes.some(
        (sp) =>
          sp.timestamp === selectedSpike.timestamp &&
          sp.game_time_ms === selectedSpike.game_time_ms &&
          sp.frame_ms === selectedSpike.frame_ms,
      )
    ) {
      setSelectedSpike(filteredSpikes[0]);
    }
  }, [filteredSpikes, selectedSpike]);

  const sortedAddons = useMemo(() => {
    return [...addonSummaries].sort((a, b) => {
      let cmp = 0;
      switch (addonSortKey) {
        case "addon":
          cmp = a.addon.localeCompare(b.addon);
          break;
        case "spike_count":
          cmp = a.spike_count - b.spike_count;
          break;
        case "max_ms":
          cmp = a.max_ms - b.max_ms;
          break;
        case "total_ms":
          cmp = a.total_ms - b.total_ms;
          break;
        case "avg_ms":
          cmp = a.avg_ms - b.avg_ms;
          break;
        case "call_count":
          cmp = a.call_count - b.call_count;
          break;
      }
      return addonSortDir === "asc" ? cmp : -cmp;
    });
  }, [addonSummaries, addonSortKey, addonSortDir]);

  const handleSortAddon = (key: AddonSortKey) => {
    if (addonSortKey === key) {
      setAddonSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setAddonSortKey(key);
      setAddonSortDir(key === "addon" ? "asc" : "desc");
    }
  };

  const handleSelectAddonFromDetail = (addonFolder: string) => {
    const matched = installedByFolder.get(addonFolder.toLowerCase());
    if (matched) {
      onOpenAddonDetails(matched);
    } else {
      setAddonFilter(addonFolder);
    }
  };

  const hasAnyTelemetry =
    spikes.length > 0 || addonSummaries.length > 0 || trends.length > 0;

  return (
    <div className="space-y-6">
      {/* Companion Addon Install / Update Banners */}
      {!isProfilerInstalled && (
        <div className="bg-eso-navy border-l-4 border-eso-gold p-6 rounded-lg shadow-sm">
          <div className="flex items-start gap-4">
            <AlertTriangle className="w-6 h-6 text-eso-gold mt-1 shrink-0" />
            <div className="flex-1">
              <h3 className="text-lg font-bold text-eso-light">
                Mundus Profiler Not Installed
              </h3>
              <p className="text-eso-stone mt-1">
                Install the companion Mundus Profiler addon to monitor ongoing
                addon execution, detect frame spikes (loot/chest/combat
                stutters), and inspect performance trends over time.
              </p>
              <button
                onClick={onInstallProfiler}
                disabled={isInstallingProfiler}
                className="mt-4 flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded hover:bg-yellow-500 transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {isInstallingProfiler ? "Installing..." : "Install Profiler"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isProfilerInstalled && hasProfilerUpdate && (
        <div className="bg-eso-navy border-l-4 border-blue-500 p-6 rounded-lg shadow-sm">
          <div className="flex items-start gap-4">
            <CheckCircle className="w-6 h-6 text-blue-500 mt-1 shrink-0" />
            <div className="flex-1">
              <h3 className="text-lg font-bold text-eso-light">
                Profiler Update Available
              </h3>
              <p className="text-eso-stone mt-1">
                Update Mundus Profiler to get runtime frame-spike monitoring,
                slash commands, and trend tracking in-game.
              </p>
              <button
                onClick={onInstallProfiler}
                disabled={isInstallingProfiler}
                className="mt-4 flex items-center gap-2 px-4 py-2 bg-blue-500 text-white font-bold rounded hover:bg-blue-600 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isInstallingProfiler ? "animate-spin" : ""}`}
                />
                {isInstallingProfiler ? "Updating..." : "Update Profiler"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header Actions */}
      <div className="bg-eso-charcoal p-4 rounded-lg border border-eso-charcoal-light flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Gauge className="w-5 h-5 text-eso-gold" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-eso-light">
                Runtime Performance & Frame Spikes
              </h2>
              <HelpButton topicId="troubleshooting-and-performance#runtime-performance-monitoring" />
            </div>
            <p className="text-xs text-eso-stone">
              Diagnose intermittent stutters by inspecting captured frame spikes, triggering ESO events, and addon trends.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onClear}
            disabled={!hasAnyTelemetry || isClearing}
            className="flex items-center gap-1.5 px-3 py-2 bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold rounded-lg hover:bg-red-500/20 transition-colors disabled:opacity-40"
            title="Clear runtime telemetry while keeping startup load times and settings"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isClearing ? "Clearing..." : "Clear Runtime Data"}
          </button>
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-2 bg-eso-navy border border-eso-charcoal text-eso-light text-xs font-bold rounded-lg hover:bg-eso-navy/70 transition-colors"
            title="Re-read !MundusProfiler.lua from disk"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-eso-gold mb-3" />
          <p className="text-eso-stone text-sm">
            Reading runtime profiler SavedVariables...
          </p>
        </div>
      ) : error ? (
        <div className="bg-red-900/20 text-red-400 p-6 rounded-lg border border-red-900/50">
          <p className="font-bold text-lg mb-1">Failed to Load Runtime Data</p>
          <p className="text-sm mb-4">{error}</p>
          <button
            onClick={onRefresh}
            className="px-4 py-2 bg-red-500/20 border border-red-500/30 rounded hover:bg-red-500/30 text-sm"
          >
            Retry
          </button>
        </div>
      ) : !hasAnyTelemetry ? (
        <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-10 text-center space-y-3">
          <Activity className="w-12 h-12 mx-auto text-eso-gold opacity-50" />
          <h3 className="text-lg font-bold text-eso-light">
            No Runtime Telemetry Recorded Yet
          </h3>
          <p className="text-sm text-eso-stone max-w-xl mx-auto">
            In ESO, run{" "}
            <code className="px-1.5 py-0.5 rounded bg-eso-navy text-eso-gold font-mono text-xs">
              /mp start
            </code>{" "}
            before opening chests or looting (or enable{" "}
            <strong className="text-eso-light">Continuous Background Monitoring</strong>{" "}
            in{" "}
            <strong className="text-eso-light">
              Settings &rarr; AddOns &rarr; Mundus Profiler
            </strong>
            ), then run{" "}
            <code className="px-1.5 py-0.5 rounded bg-eso-navy text-eso-gold font-mono text-xs">
              /mp stop
            </code>{" "}
            and{" "}
            <code className="px-1.5 py-0.5 rounded bg-eso-navy text-eso-gold font-mono text-xs">
              /reloadui
            </code>{" "}
            to flush SavedVariables to disk.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-4">
              <div className="text-xs text-eso-stone uppercase tracking-wider font-bold">
                Monitoring Mode
              </div>
              <div className="text-xl font-display font-bold text-eso-light mt-1">
                {data?.settings.continuous ? "Continuous" : "Manual"}
              </div>
              <div className="text-xs text-eso-stone mt-1">
                Spike Threshold:{" "}
                <span className="font-mono text-eso-gold">
                  {data?.settings.spike_threshold_ms ?? 50} ms
                </span>
              </div>
            </div>

            <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-4">
              <div className="text-xs text-eso-stone uppercase tracking-wider font-bold">
                Captured Spikes
              </div>
              <div className="text-xl font-display font-bold text-red-400 mt-1">
                {data?.total_spikes ?? 0}
              </div>
              <div className="text-xs text-eso-stone mt-1">
                Worst Spike:{" "}
                <span className="font-mono text-eso-light">
                  {(data?.worst_spike_ms ?? 0).toFixed(1)} ms
                </span>
              </div>
            </div>

            <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-4">
              <div className="text-xs text-eso-stone uppercase tracking-wider font-bold">
                Average Frame Time
              </div>
              <div className="text-xl font-display font-bold text-sky-400 mt-1">
                {data && data.avg_frame_ms > 0
                  ? `${data.avg_frame_ms.toFixed(1)} ms`
                  : "N/A"}
              </div>
              <div className="text-xs text-eso-stone mt-1">
                {data && data.avg_frame_ms > 0
                  ? `Est. ${(1000 / data.avg_frame_ms).toFixed(0)} FPS`
                  : `${data?.sessions?.length ?? 0} session(s)`}
              </div>
            </div>

            <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-4">
              <div className="text-xs text-eso-stone uppercase tracking-wider font-bold">
                Top Suspected Addon
              </div>
              <div className="text-xl font-display font-bold text-eso-gold mt-1 truncate">
                {data?.top_culprit_addon || "None"}
              </div>
              <div className="text-xs text-eso-stone mt-1">
                {addonSummaries.length} addon{addonSummaries.length === 1 ? "" : "s"} profiled
              </div>
            </div>
          </div>

          {/* Frame Spike Inspector */}
          <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light flex flex-col min-h-[420px] max-h-[600px]">
            <div className="p-4 border-b border-eso-charcoal-light flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative min-w-[200px] flex-1 max-w-xs">
                  <Search className="w-4 h-4 text-eso-stone absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search zone, addon, or event..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-eso-gold"
                  />
                </div>

                <select
                  aria-label="Filter spikes by addon"
                  value={addonFilter}
                  onChange={(e) => setAddonFilter(e.target.value)}
                  className="bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-eso-gold"
                >
                  <option value="all">All Addons</option>
                  {availableAddons.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  aria-label="Filter spikes by event"
                  placeholder="Event filter (e.g. LOOT)"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value)}
                  className="w-40 bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-eso-gold"
                />

                <input
                  type="number"
                  aria-label="Minimum spike ms"
                  placeholder="Min ms"
                  value={minMs}
                  onChange={(e) => setMinMs(e.target.value)}
                  className="w-24 bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-eso-gold"
                />

                <button
                  type="button"
                  onClick={() => setCombatOnly((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                    combatOnly
                      ? "bg-red-500/20 text-red-300 border-red-500/40"
                      : "bg-eso-navy text-eso-stone border-eso-charcoal hover:text-eso-light"
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  Combat Only
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Sort spikes"
                  value={spikeSort}
                  onChange={(e) =>
                    setSpikeSort(e.target.value as "newest" | "worst")
                  }
                  className="bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-eso-gold"
                >
                  <option value="newest">Newest First</option>
                  <option value="worst">Worst Spike First</option>
                </select>
              </div>
            </div>

            {filteredSpikes.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-eso-stone text-sm">
                No captured spikes match your current filters.
              </div>
            ) : (
              <div className="flex-1 flex overflow-hidden min-h-0">
                {/* Spike List (Left) */}
                <div className="w-2/5 border-r border-eso-charcoal-light overflow-y-auto divide-y divide-eso-charcoal-light">
                  {filteredSpikes.map((sp, idx) => {
                    const top = sp.contributors?.[0];
                    const isSelected =
                      selectedSpike?.timestamp === sp.timestamp &&
                      selectedSpike?.game_time_ms === sp.game_time_ms &&
                      selectedSpike?.frame_ms === sp.frame_ms;

                    return (
                      <button
                        type="button"
                        key={`${sp.timestamp}-${sp.game_time_ms}-${idx}`}
                        onClick={() => setSelectedSpike(sp)}
                        className={`w-full p-3.5 text-left transition-colors ${
                          isSelected
                            ? "bg-eso-navy/50 border-l-4 border-eso-gold"
                            : "hover:bg-eso-navy/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono font-bold text-sm text-red-400">
                            {sp.frame_ms.toFixed(1)} ms
                          </span>
                          <div className="flex items-center gap-1.5">
                            {sp.in_combat && (
                              <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/30 text-[10px] font-bold">
                                Combat
                              </span>
                            )}
                            <span className="text-[11px] text-eso-stone font-mono">
                              {formatShortTimestamp(sp.timestamp)}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs font-bold text-eso-light truncate">
                          {top
                            ? sp.suspected_addons &&
                              sp.suspected_addons.length > 0 &&
                              (top.addon === "ESO Event" ||
                                top.addon === "CALLBACK_MANAGER" ||
                                top.addon === "SHARED_INVENTORY" ||
                                top.addon === "DeferredTask")
                              ? `${sp.suspected_addons[0].addon}${sp.suspected_addons.length > 1 ? ` (+${sp.suspected_addons.length - 1})` : ""}`
                              : top.addon
                            : "Engine / Unattributed"}
                        </div>
                        <div className="text-[11px] text-eso-stone font-mono truncate mt-0.5">
                          {top ? top.event_name : sp.zone || "Unknown Zone"}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Spike Detail Panel (Right) */}
                <div className="flex-1 bg-eso-navy/10 overflow-hidden">
                  <SpikeDetailPanel
                    spike={selectedSpike}
                    installedByFolder={installedByFolder}
                    toggling={toggling}
                    onSelectAddon={handleSelectAddonFromDetail}
                    onToggleAddon={onToggleAddon}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Addon Performance Breakdown Table */}
          <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light overflow-hidden">
            <div className="px-5 py-4 border-b border-eso-charcoal-light flex items-center justify-between">
              <h3 className="text-base font-bold text-eso-light">
                Addon Runtime Performance Breakdown
              </h3>
              <span className="text-xs text-eso-stone">
                {sortedAddons.length} addon{sortedAddons.length === 1 ? "" : "s"}
              </span>
            </div>

            {sortedAddons.length === 0 ? (
              <div className="p-6 text-center text-sm text-eso-stone">
                No addon callback timings recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-eso-charcoal-light text-sm">
                  <thead className="bg-eso-navy/50 text-xs font-bold text-eso-stone uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3 text-left">
                        <button
                          type="button"
                          onClick={() => handleSortAddon("addon")}
                          className="inline-flex items-center gap-1 hover:text-eso-light"
                        >
                          Addon <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortAddon("spike_count")}
                          className="inline-flex items-center gap-1 hover:text-eso-light"
                        >
                          Spikes <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortAddon("max_ms")}
                          className="inline-flex items-center gap-1 hover:text-eso-light"
                        >
                          Max ms <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortAddon("total_ms")}
                          className="inline-flex items-center gap-1 hover:text-eso-light"
                        >
                          Total ms <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortAddon("avg_ms")}
                          className="inline-flex items-center gap-1 hover:text-eso-light"
                        >
                          Avg ms <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortAddon("call_count")}
                          className="inline-flex items-center gap-1 hover:text-eso-light"
                        >
                          Calls <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-left">Top Trigger</th>
                      <th className="px-4 py-3 text-right">Enabled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-eso-charcoal-light">
                    {sortedAddons.map((row: RuntimeAddonSummary) => {
                      const matched = installedByFolder.get(
                        row.addon.toLowerCase(),
                      );
                      const folder = matched
                        ? matched.installed_path.split(/[\\/]/).pop() ||
                          row.addon
                        : row.addon;

                      return (
                        <tr
                          key={row.addon}
                          className="hover:bg-eso-navy/15 transition-colors"
                        >
                          <td className="px-5 py-3 font-bold text-eso-light whitespace-nowrap">
                            {matched ? (
                              <button
                                type="button"
                                onClick={() => onOpenAddonDetails(matched)}
                                className="inline-flex items-center gap-1.5 hover:text-eso-gold transition-colors"
                              >
                                <span>{matched.metadata.name || row.addon}</span>
                                <ExternalLink className="w-3 h-3 opacity-60" />
                              </button>
                            ) : (
                              row.addon
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-eso-gold">
                            {row.spike_count}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-red-400">
                            {row.max_ms.toFixed(1)} ms
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-eso-light">
                            {row.total_ms.toFixed(1)} ms
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-eso-stone">
                            {row.avg_ms.toFixed(2)} ms
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-eso-stone">
                            {row.call_count.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-eso-stone">
                            {row.top_event || "-"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {matched ? (
                              <div className="flex justify-end">
                                <ToggleSwitch
                                  isEnabled={matched.is_enabled}
                                  isToggling={!!toggling[folder]}
                                  onToggle={() =>
                                    onToggleAddon(
                                      folder,
                                      matched.metadata.name || folder,
                                      matched.is_enabled,
                                    )
                                  }
                                />
                              </div>
                            ) : (
                              <span className="text-xs text-eso-stone/60">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Trends Over Time */}
          <PerformanceTrendChart
            trends={trends}
            thresholdMs={data?.settings.spike_threshold_ms ?? 50}
          />
        </>
      )}
    </div>
  );
}
