import React, { useState, useEffect, useMemo } from "react";
import Fuse from "fuse.js";
import { useAddonStore } from "../stores/addonStore";
import { ScopeSelector } from "../components/ScopeSelector";
import {
  Activity,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Bug,
  GitFork,
  Search,
  Copy,
  ExternalLink,
  ShieldAlert,
  Trash2,
  ChevronDown,
  FileText,
  FileDown,
  ArrowUpDown,
  Gauge,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { ToggleSwitch } from "../components/UIComponents";
import { HelpButton } from "../components/help/HelpButton";
import { RuntimeMonitorTab } from "../components/performance/RuntimeMonitorTab";
import { RuntimePerformanceData } from "../components/performance/types";
import { AddonReferenceChip } from "../components/AddonReferenceChip";
import { useInstalledAddonLookup } from "../hooks/useInstalledAddonLookup";
import { getAddonFolderName } from "../utils/addonMatcher";

interface LoadMetrics {
  folder_size_bytes: number;
  lua_file_count: number;
  sv_size_bytes: number;
  impact_score: number;
  impact_level: string;
  measured_load_ms?: number;
}

interface ErrorLogEntry {
  message: string;
  timestamp: number;
  count: number;
  suspected_addon?: string;
}

interface HookCaller {
  addon: string;
  line: string;
  count: number;
  timestamp: number;
}

interface HookCollision {
  target: string;
  type: string;
  callers: HookCaller[];
}

function formatFullDateTime(epochSeconds: number): string {
  if (!epochSeconds) return "Unknown";
  return new Date(epochSeconds * 1000).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRelativeTime(epochSeconds: number): string {
  if (!epochSeconds) return "";
  const diffSec = Math.floor(Date.now() / 1000) - epochSeconds;
  if (diffSec < 0) return "just now";
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  return `${days}d ago`;
}

export function PerformanceView() {
  const {
    installAddon,
    isInstalling,
    setAddonEnabled,
  } = useAddonStore();

  // Tabs state: load (Load Impact), runtime (Runtime Monitor), errors (Error Logs), hooks (Hook Conflicts)
  const [activeTab, setActiveTab] = useState<
    "load" | "runtime" | "errors" | "hooks"
  >("load");

  // Diagnostics Export state
  const [isExporting, setIsExporting] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const {
    installed,
    updates,
    updatesById,
    resolveAddon,
    openAddonDetails,
  } = useInstalledAddonLookup({
    ensureLoaded: true,
    onBeforeOpenDetails: () => setShowExportMenu(false),
  });

  // Load Impact state
  const [metricsMap, setMetricsMap] = useState<Record<
    string,
    LoadMetrics
  > | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<Record<string, boolean>>({});

  // Runtime Monitor state
  const [runtimeData, setRuntimeData] = useState<RuntimePerformanceData | null>(
    null,
  );
  const [isLoadingRuntime, setIsLoadingRuntime] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [isClearingRuntime, setIsClearingRuntime] = useState(false);

  // Error Logs state
  const [errorLogs, setErrorLogs] = useState<ErrorLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [selectedError, setSelectedError] = useState<ErrorLogEntry | null>(
    null,
  );
  const [errorSearch, setErrorSearch] = useState("");
  const [errorSort, setErrorSort] = useState<
    "newest" | "oldest" | "most_frequent" | "least_frequent"
  >("newest");
  const [isClearingErrors, setIsClearingErrors] = useState(false);

  // Hook Conflicts state
  const [hookCollisions, setHookCollisions] = useState<HookCollision[]>([]);
  const [isLoadingHooks, setIsLoadingHooks] = useState(false);
  const [hooksError, setHooksError] = useState<string | null>(null);
  const [hookSearch, setHookSearch] = useState("");
  const [isClearingHooks, setIsClearingHooks] = useState(false);

  // Check addon installations
  const isProfilerInstalled = installed.some(
    (a) => a.metadata.id === "mundus:mundus-profiler",
  );
  const profilerUpdate = updates.find((u) => u.id === "mundus:mundus-profiler");
  const isInstallingProfiler = isInstalling["mundus:mundus-profiler"] || false;

  const isReporterInstalled = installed.some(
    (a) => a.metadata.id === "mundus:mundus-reporter",
  );
  const isInstallingReporter = isInstalling["mundus:mundus-reporter"] || false;

  const isInspectorInstalled = installed.some(
    (a) => a.metadata.id === "mundus:mundus-inspector",
  );
  const isInstallingInspector =
    isInstalling["mundus:mundus-inspector"] || false;

  useEffect(() => {
    if (activeTab === "load" && !metricsMap && !isAnalyzing) {
      analyze();
    } else if (activeTab === "runtime") {
      fetchRuntimePerformance();
    } else if (activeTab === "errors" && isReporterInstalled) {
      fetchErrorLogs();
    } else if (activeTab === "hooks" && isInspectorInstalled) {
      fetchHookCollisions();
    }
  }, [activeTab, isReporterInstalled, isInspectorInstalled]);

  const fetchRuntimePerformance = async () => {
    setIsLoadingRuntime(true);
    setRuntimeError(null);
    try {
      // @ts-ignore
      if (window.go?.main?.App?.GetRuntimePerformance) {
        // @ts-ignore
        const res = await window.go.main.App.GetRuntimePerformance();
        setRuntimeData(res || null);
      } else {
        setRuntimeData(null);
      }
    } catch (err: any) {
      setRuntimeError(err.toString());
    } finally {
      setIsLoadingRuntime(false);
    }
  };

  const handleClearRuntimePerformance = async () => {
    if (
      !window.confirm(
        "Are you sure you want to clear runtime performance spikes, trends, and addon statistics? Startup load times and profiler settings will be preserved.",
      )
    ) {
      return;
    }
    setIsClearingRuntime(true);
    try {
      // @ts-ignore
      if (window.go?.main?.App?.ClearRuntimePerformance) {
        // @ts-ignore
        await window.go.main.App.ClearRuntimePerformance();
      }
      await fetchRuntimePerformance();
      toast.success("Runtime performance telemetry cleared.");
    } catch (err: any) {
      toast.error("Failed to clear runtime data: " + (err.message || err));
    } finally {
      setIsClearingRuntime(false);
    }
  };

  const analyze = async () => {
    setIsAnalyzing(true);
    setError(null);
    try {
      // @ts-ignore
      const result = await window.go.main.App.AnalyzeLoadImpact();
      setMetricsMap(result);
    } catch (err: any) {
      setError(err.toString());
    } finally {
      setIsAnalyzing(false);
    }
  };

  const fetchErrorLogs = async () => {
    setIsLoadingLogs(true);
    setLogsError(null);
    try {
      // @ts-ignore
      const logs = await window.go.main.App.GetErrorLogs();
      setErrorLogs(logs || []);
      if (logs && logs.length > 0) {
        setSelectedError(logs[0]);
      } else {
        setSelectedError(null);
      }
    } catch (err: any) {
      setLogsError(err.toString());
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleClearErrorLogs = async () => {
    if (errorLogs.length === 0) return;
    if (
      !window.confirm(
        "Are you sure you want to clear all recorded error logs? This will reset the error history in SavedVariables.",
      )
    ) {
      return;
    }
    setIsClearingErrors(true);
    try {
      // @ts-ignore
      if (window.go?.main?.App?.ClearErrorLogs) {
        // @ts-ignore
        await window.go.main.App.ClearErrorLogs();
      }
      setErrorLogs([]);
      setSelectedError(null);
      toast.success("Error logs cleared.");
    } catch (err: any) {
      toast.error("Failed to clear error logs: " + (err.message || err));
    } finally {
      setIsClearingErrors(false);
    }
  };

  const fetchHookCollisions = async () => {
    setIsLoadingHooks(true);
    setHooksError(null);
    try {
      // @ts-ignore
      const hooks = await window.go.main.App.GetHookCollisions();
      setHookCollisions(hooks || []);
    } catch (err: any) {
      setHooksError(err.toString());
    } finally {
      setIsLoadingHooks(false);
    }
  };

  const handleClearHookCollisions = async () => {
    if (hookCollisions.length === 0) return;
    if (
      !window.confirm(
        "Are you sure you want to clear hook collision history in SavedVariables?",
      )
    ) {
      return;
    }
    setIsClearingHooks(true);
    try {
      // @ts-ignore
      if (window.go?.main?.App?.ClearHookCollisions) {
        // @ts-ignore
        await window.go.main.App.ClearHookCollisions();
      }
      setHookCollisions([]);
      toast.success("Hook collision history cleared.");
    } catch (err: any) {
      toast.error("Failed to clear hook history: " + (err.message || err));
    } finally {
      setIsClearingHooks(false);
    }
  };

  const handleToggle = async (
    folderName: string,
    name: string,
    isEnabled: boolean,
  ) => {
    if (toggling[folderName]) return;
    setToggling((prev) => ({ ...prev, [folderName]: true }));
    const newStatus = !isEnabled;
    try {
      await setAddonEnabled(folderName, newStatus);
      toast.success(
        `${newStatus ? "Enabled" : "Disabled"} ${name}. Type /reloadui in-game to apply.`,
      );
    } catch (err: any) {
      toast.error(`Failed to toggle addon: ${err.message || err}`);
    } finally {
      setToggling((prev) => ({ ...prev, [folderName]: false }));
    }
  };

  const handleInstallAddon = async (id: string, name: string) => {
    try {
      await installAddon(id);
      toast.success(`${name} installed successfully! Reload your UI in-game.`);
    } catch (e: any) {
      toast.error(`Failed to install ${name}: ` + e);
    }
  };

  // Compute total load impact for enabled addons
  let totalScore = 0;
  if (metricsMap) {
    installed.forEach((addon) => {
      if (addon.is_enabled) {
        const folderName = getAddonFolderName(addon);
        const metrics = metricsMap[folderName];
        if (metrics) {
          totalScore += metrics.impact_score;
        }
      }
    });
  }

  // Sort addons by impact score
  const sortedAddons = [...installed].sort((a, b) => {
    if (!metricsMap) return 0;
    const aFolder = getAddonFolderName(a);
    const bFolder = getAddonFolderName(b);
    const scoreA = metricsMap[aFolder]?.impact_score || 0;
    const scoreB = metricsMap[bFolder]?.impact_score || 0;
    return scoreB - scoreA;
  });

  const getImpactColor = (level: string) => {
    switch (level) {
      case "Very High":
        return "bg-red-500/20 text-red-400 border-red-500/30";
      case "High":
        return "bg-orange-500/20 text-orange-400 border-orange-500/30";
      case "Medium":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "Low":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      default:
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
    }
  };

  // Filtered & Sorted Error Logs
  const filteredErrors = useMemo(() => {
    let list = errorLogs;
    const search = errorSearch.trim();
    if (search) {
      const searchable = errorLogs.map((entry) => ({
        entry,
        resolvedName:
          resolveAddon(entry.suspected_addon, entry.message)?.metadata?.name ||
          "",
      }));
      const fuse = new Fuse(searchable, {
        keys: [
          { name: "entry.message", weight: 0.65 },
          { name: "entry.suspected_addon", weight: 0.2 },
          { name: "resolvedName", weight: 0.15 },
        ],
        threshold: 0.4,
        ignoreLocation: true,
      });
      list = fuse.search(search).map((r) => r.item.entry);
    }

    return [...list].sort((a, b) => {
      switch (errorSort) {
        case "newest":
          return b.timestamp - a.timestamp;
        case "oldest":
          return a.timestamp - b.timestamp;
        case "most_frequent":
          return b.count - a.count;
        case "least_frequent":
          return a.count - b.count;
        default:
          return b.timestamp - a.timestamp;
      }
    });
  }, [errorLogs, errorSearch, errorSort, resolveAddon]);

  // Filtered Hook Collisions
  const filteredHooks = useMemo(() => {
    const search = hookSearch.trim();
    if (!search) return hookCollisions;
    const searchable = hookCollisions.map((hook) => ({
      hook,
      callerNames: hook.callers.map(
        (c) => resolveAddon(c.addon, c.line)?.metadata?.name || c.addon,
      ),
    }));
    const fuse = new Fuse(searchable, {
      keys: [
        { name: "hook.target", weight: 0.55 },
        { name: "hook.callers.addon", weight: 0.25 },
        { name: "callerNames", weight: 0.2 },
      ],
      threshold: 0.4,
      ignoreLocation: true,
    });
    return fuse.search(search).map((r) => r.item.hook);
  }, [hookCollisions, hookSearch, resolveAddon]);

  const generateClientReport = (format: "markdown" | "json") => {
    if (format === "json") {
      return JSON.stringify(
        {
          exported_at: new Date().toISOString(),
          total_score: totalScore,
          installed_count: installed.length,
          load_metrics: metricsMap,
          error_logs: errorLogs,
          hook_collisions: hookCollisions,
          runtime_performance: runtimeData,
        },
        null,
        2,
      );
    }
    let md = `# Mundus Performance & Diagnostics Report\n\n`;
    md += `*Exported at: ${new Date().toISOString()}*\n\n`;
    md += `## System Environment\n\n`;
    md += `- **Total Addons**: ${installed.length} installed (${installed.filter((a) => a.is_enabled).length} enabled)\n`;
    md += `- **Total Load Impact Score**: ${totalScore}\n`;
    md += `- **Mundus Profiler Companion**: ${isProfilerInstalled ? "Installed & Active" : "Not Installed"}\n`;
    md += `- **Mundus Reporter Companion**: ${isReporterInstalled ? "Installed & Active" : "Not Installed"}\n`;
    md += `- **Mundus Inspector Companion**: ${isInspectorInstalled ? "Installed & Active" : "Not Installed"}\n\n`;

    md += `## 1. Load Impact Analysis\n\n`;
    if (metricsMap) {
      md += `| Addon | Status | Impact Level | Impact Score | SavedVariables (KB) | Lua Files | Measured Load |\n`;
      md += `|---|---|---|---|---|---|---|\n`;
      sortedAddons.forEach((a) => {
        const folder = getAddonFolderName(a);
        const m = metricsMap[folder];
        if (m) {
          md += `| ${a.metadata.name || folder} | ${a.is_enabled ? "Enabled" : "Disabled"} | ${m.impact_level} | ${m.impact_score} | ${(m.sv_size_bytes / 1024).toFixed(1)} KB | ${m.lua_file_count} | ${m.measured_load_ms !== undefined ? m.measured_load_ms + " ms" : "N/A"} |\n`;
        }
      });
      md += `\n`;
    }

    md += `## 2. Lua Runtime Error Logs (${errorLogs.length} recorded)\n\n`;
    if (errorLogs.length === 0) {
      md += `No runtime Lua errors recorded. Interface is clean.\n\n`;
    } else {
      errorLogs.forEach((errEntry, idx) => {
        md += `### Error #${idx + 1}: ${errEntry.suspected_addon || "Unknown"} (x${errEntry.count} occurrences)\n\n`;
        md += `- **Last Occurred**: ${formatFullDateTime(errEntry.timestamp)}\n`;
        md += `- **Suspected Addon**: \`${errEntry.suspected_addon || "Unknown"}\`\n\n`;
        md += `\`\`\`lua\n${errEntry.message}\n\`\`\`\n\n`;
      });
    }

    md += `## 3. Hook Collisions & Audit (${hookCollisions.length} entries)\n\n`;
    if (hookCollisions.length === 0) {
      md += `No hook registrations or collisions recorded.\n\n`;
    } else {
      hookCollisions.forEach((h, idx) => {
        const isConflict = h.callers.length > 1;
        md += `### Hook #${idx + 1}: \`${h.target}\` (${h.type}) - ${isConflict ? "⚠️ Collision Conflict!" : "Normal"}\n\n`;
        h.callers.forEach((c) => {
          md += `- **${c.addon}** (x${c.count}): \`${c.line}\`\n`;
        });
        md += `\n`;
      });
    }
    return md;
  };

  const handleCopyDiagnostics = async (
    format: "markdown" | "json" = "markdown",
  ) => {
    setIsExporting(true);
    setShowExportMenu(false);
    try {
      let content = "";
      // @ts-ignore
      if (window.go?.main?.App?.GetDiagnosticsReport) {
        // @ts-ignore
        content = await window.go.main.App.GetDiagnosticsReport(format);
      } else {
        content = generateClientReport(format);
      }
      await navigator.clipboard.writeText(content);
      toast.success(
        format === "markdown"
          ? "AI Diagnostic Report copied to clipboard!"
          : "Diagnostic JSON copied to clipboard!",
      );
    } catch (err: any) {
      toast.error("Failed to copy report: " + (err.message || err));
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveDiagnostics = async (format: "markdown" | "json") => {
    setIsExporting(true);
    setShowExportMenu(false);
    try {
      // @ts-ignore
      if (window.go?.main?.App?.SaveDiagnosticsReport) {
        // @ts-ignore
        const path = await window.go.main.App.SaveDiagnosticsReport(format);
        if (path) {
          toast.success(`Report saved to ${path}`);
        }
      } else {
        const content = generateClientReport(format);
        const blob = new Blob([content], {
          type: format === "json" ? "application/json" : "text/markdown",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `mundus-diagnostics-${new Date().toISOString().replace(/[:.]/g, "-")}.${format === "json" ? "json" : "md"}`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Diagnostic report downloaded!");
      }
    } catch (err: any) {
      toast.error("Failed to save report: " + (err.message || err));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-[1600px] mx-auto h-full flex flex-col pt-10">
      {/* Title & Tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full min-w-0 border-b border-eso-charcoal pb-4">
        <div className="flex-1 min-w-0 w-full">
          <h1 className="text-3xl font-display text-eso-light mb-1 truncate flex items-center gap-2">
            <span>Performance & Diagnostics</span>
            <HelpButton topicId="troubleshooting-and-performance#load-impact" />
          </h1>
          <p className="text-eso-stone truncate">
            Inspect load impact, catch Lua exceptions, and resolve addon
            conflicts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <ScopeSelector />

          {/* Export Diagnostics Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowExportMenu((prev) => !prev)}
              disabled={isExporting}
              className="flex items-center gap-2 px-3.5 py-2 bg-eso-gold text-eso-navy font-bold text-sm rounded-lg hover:bg-yellow-500 transition-colors shadow-sm disabled:opacity-50"
              title="Export diagnostics telemetry across all tabs for AI analysis"
            >
              <FileText className="w-4 h-4" />
              <span>{isExporting ? "Exporting..." : "Export Diagnostics"}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            </button>

            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowExportMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-72 bg-eso-charcoal border border-eso-charcoal-light rounded-xl shadow-2xl z-50 py-2 divide-y divide-eso-charcoal-light">
                  <div className="px-3 py-2">
                    <p className="text-xs font-bold text-eso-light">
                      Export for AI Diagnostics
                    </p>
                    <p className="text-[11px] text-eso-stone mt-0.5">
                      Bundles Load Impact, Error Logs, and Hook Conflicts for
                      AI analysis.
                    </p>
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => handleCopyDiagnostics("markdown")}
                      className="w-full text-left px-3 py-2 text-xs font-medium text-eso-light hover:bg-eso-navy/40 flex items-center gap-2.5 transition-colors"
                    >
                      <Copy className="w-4 h-4 text-eso-gold" />
                      <div>
                        <div className="font-bold text-eso-light">
                          Copy for AI (Markdown)
                        </div>
                        <div className="text-[10px] text-eso-stone">
                          Formatted tables and stack traces
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => handleSaveDiagnostics("markdown")}
                      className="w-full text-left px-3 py-2 text-xs font-medium text-eso-light hover:bg-eso-navy/40 flex items-center gap-2.5 transition-colors"
                    >
                      <Download className="w-4 h-4 text-eso-stone" />
                      <div>
                        <div className="font-bold text-eso-light">
                          Save Markdown (.md)
                        </div>
                        <div className="text-[10px] text-eso-stone">
                          Download diagnostic report file
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => handleSaveDiagnostics("json")}
                      className="w-full text-left px-3 py-2 text-xs font-medium text-eso-light hover:bg-eso-navy/40 flex items-center gap-2.5 transition-colors"
                    >
                      <FileDown className="w-4 h-4 text-eso-stone" />
                      <div>
                        <div className="font-bold text-eso-light">
                          Save JSON (.json)
                        </div>
                        <div className="text-[10px] text-eso-stone">
                          Raw structured telemetry payload
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex bg-eso-navy/50 p-1 rounded-lg border border-eso-charcoal">
            <button
              onClick={() => setActiveTab("load")}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-bold text-sm transition-all ${
                activeTab === "load"
                  ? "bg-eso-charcoal text-eso-gold"
                  : "text-eso-stone hover:text-eso-light"
              }`}
            >
              <Activity className="w-4 h-4" />
              Load Impact
            </button>
            <button
              onClick={() => setActiveTab("runtime")}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-bold text-sm transition-all ${
                activeTab === "runtime"
                  ? "bg-eso-charcoal text-eso-gold"
                  : "text-eso-stone hover:text-eso-light"
              }`}
            >
              <Gauge className="w-4 h-4" />
              Runtime Monitor
            </button>
            <button
              onClick={() => setActiveTab("errors")}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-bold text-sm transition-all ${
                activeTab === "errors"
                  ? "bg-eso-charcoal text-eso-gold"
                  : "text-eso-stone hover:text-eso-light"
              }`}
            >
              <Bug className="w-4 h-4" />
              Error Logs
            </button>
            <button
              onClick={() => setActiveTab("hooks")}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-bold text-sm transition-all ${
                activeTab === "hooks"
                  ? "bg-eso-charcoal text-eso-gold"
                  : "text-eso-stone hover:text-eso-light"
              }`}
            >
              <GitFork className="w-4 h-4" />
              Hook Conflicts
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pb-8">
        {/* ==================== LOAD IMPACT TAB ==================== */}
        {activeTab === "load" && (
          <>
            {!isProfilerInstalled && (
              <div className="bg-eso-navy border-l-4 border-eso-gold p-6 rounded-lg shadow-sm">
                <div className="flex items-start gap-4">
                  <AlertTriangle className="w-6 h-6 text-eso-gold mt-1" />
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-eso-light">
                      Mundus Profiler Not Installed
                    </h3>
                    <p className="text-eso-stone mt-1">
                      Install the in-game Mundus Profiler to collect exact
                      initialization times and more accurate impact scores. (You
                      will still see heuristic data below).
                    </p>
                    <button
                      onClick={() =>
                        handleInstallAddon(
                          "mundus:mundus-profiler",
                          "Mundus Profiler",
                        )
                      }
                      disabled={isInstallingProfiler}
                      className="mt-4 flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded hover:bg-yellow-500 transition-colors disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      {isInstallingProfiler
                        ? "Installing..."
                        : "Install Profiler"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isProfilerInstalled && profilerUpdate && (
              <div className="bg-eso-navy border-l-4 border-blue-500 p-6 rounded-lg shadow-sm">
                <div className="flex items-start gap-4">
                  <CheckCircle className="w-6 h-6 text-blue-500 mt-1" />
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-eso-light">
                      Profiler Update Available
                    </h3>
                    <p className="text-eso-stone mt-1">
                      A new version of the Mundus Profiler is available. Update
                      to get the latest accuracy improvements.
                    </p>
                    <button
                      onClick={() =>
                        handleInstallAddon(
                          "mundus:mundus-profiler",
                          "Mundus Profiler",
                        )
                      }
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

            {isAnalyzing ? (
              <div className="flex flex-col items-center justify-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-eso-gold mb-4"></div>
                <p className="text-eso-stone">
                  Analyzing SavedVariables and Lua files...
                </p>
              </div>
            ) : error ? (
              <div className="bg-red-900/20 text-red-400 p-6 rounded-lg border border-red-900/50">
                <p className="font-bold text-lg mb-2">Analysis Failed</p>
                <p className="mb-4">{error}</p>
                <button
                  onClick={analyze}
                  className="bg-red-500/20 text-red-300 border border-red-500/30 px-4 py-2 rounded hover:bg-red-500/30"
                >
                  Retry Analysis
                </button>
              </div>
            ) : metricsMap ? (
              <div className="space-y-6">
                <div className="bg-eso-charcoal rounded-lg p-6 border border-eso-charcoal-light flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                  <div className="flex-1 max-w-3xl">
                    <h3 className="text-lg font-bold text-eso-light mb-1">
                      Total Impact Score
                    </h3>
                    <p className="text-sm text-eso-stone mb-3">
                      Based on currently enabled addons
                    </p>
                    <p className="text-xs text-eso-stone/80 leading-relaxed">
                      The <strong>Impact Score</strong> is a heuristic value
                      calculated from each addon's folder size, number of Lua
                      files, and SavedVariables size. A higher score indicates
                      the addon is more likely to increase your loading screen
                      times.
                    </p>
                  </div>
                  <div className="text-4xl font-display text-eso-gold font-bold">
                    {totalScore}
                  </div>
                </div>

                <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light overflow-x-auto">
                  <table className="min-w-full divide-y divide-eso-charcoal-light">
                    <thead className="bg-eso-navy/50">
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                          Addon
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                          Enabled
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                          Impact Score
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                          SavedVars
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                          Lua Files
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                          Measured Load
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-eso-charcoal-light">
                      {sortedAddons.map((addon) => {
                        const folderName = getAddonFolderName(addon);
                        const metrics = metricsMap[folderName];
                        if (!metrics) return null;

                        return (
                          <tr
                            key={folderName}
                            onClick={() => openAddonDetails(addon)}
                            className={`cursor-pointer ${!addon.is_enabled ? "opacity-50" : "hover:bg-eso-navy/30 transition-colors"}`}
                          >
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-eso-light">
                              {addon.metadata.name || folderName}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-eso-stone">
                              <ToggleSwitch
                                isEnabled={addon.is_enabled}
                                isToggling={toggling[folderName] || false}
                                onToggle={(e) => {
                                  e.stopPropagation();
                                  handleToggle(
                                    folderName,
                                    addon.metadata.name || folderName,
                                    addon.is_enabled,
                                  );
                                }}
                                title={
                                  addon.is_enabled
                                    ? "Disable Addon"
                                    : "Enable Addon"
                                }
                              />
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              <span
                                className={`px-2 py-1 rounded border text-xs font-bold ${getImpactColor(metrics.impact_level)}`}
                              >
                                {metrics.impact_level} ({metrics.impact_score})
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-eso-stone">
                              {(metrics.sv_size_bytes / 1024).toFixed(1)} KB
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-eso-stone">
                              {metrics.lua_file_count}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-eso-stone">
                              {metrics.measured_load_ms !== undefined
                                ? `${metrics.measured_load_ms} ms`
                                : "N/A"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </>
        )}

        {/* ==================== RUNTIME MONITOR TAB ==================== */}
        {activeTab === "runtime" && (
          <RuntimeMonitorTab
            data={runtimeData}
            isLoading={isLoadingRuntime}
            error={runtimeError}
            isClearing={isClearingRuntime}
            isProfilerInstalled={isProfilerInstalled}
            hasProfilerUpdate={!!profilerUpdate}
            isInstallingProfiler={isInstallingProfiler}
            installedAddons={installed}
            updatesById={updatesById}
            toggling={toggling}
            onInstallProfiler={() =>
              handleInstallAddon("mundus:mundus-profiler", "Mundus Profiler")
            }
            onRefresh={fetchRuntimePerformance}
            onClear={handleClearRuntimePerformance}
            onToggleAddon={handleToggle}
            onOpenAddonDetails={(addon) => openAddonDetails(addon as any)}
          />
        )}

        {/* ==================== ERROR LOGS TAB ==================== */}
        {activeTab === "errors" && (
          <>
            {!isReporterInstalled ? (
              <div className="bg-eso-navy border-l-4 border-eso-gold p-6 rounded-lg shadow-sm">
                <div className="flex items-start gap-4">
                  <AlertTriangle className="w-6 h-6 text-eso-gold mt-1" />
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-eso-light">
                      Mundus Reporter Not Installed
                    </h3>
                    <p className="text-eso-stone mt-1">
                      Install the in-game Mundus Reporter addon to silently
                      capture and catalog Lua script exceptions and runtime
                      crashes during your game sessions.
                    </p>
                    <button
                      onClick={() =>
                        handleInstallAddon(
                          "mundus:mundus-reporter",
                          "Mundus Reporter",
                        )
                      }
                      disabled={isInstallingReporter}
                      className="mt-4 flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded hover:bg-yellow-500 transition-colors disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      {isInstallingReporter
                        ? "Installing..."
                        : "Install Reporter"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col h-[600px] bg-eso-charcoal rounded-lg border border-eso-charcoal-light overflow-hidden">
                {/* Search & Actions Header */}
                <div className="p-4 bg-eso-navy/30 border-b border-eso-charcoal-light flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                  {/* Search and Sort */}
                  <div className="flex items-center gap-3 flex-1 max-w-xl">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-eso-stone" />
                      <input
                        type="text"
                        placeholder="Search errors by keyword or suspected addon..."
                        value={errorSearch}
                        onChange={(e) => setErrorSearch(e.target.value)}
                        className="w-full bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-eso-gold"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-eso-navy border border-eso-charcoal rounded-lg px-2.5 py-1.5 text-xs text-eso-stone whitespace-nowrap">
                      <ArrowUpDown className="w-3.5 h-3.5 text-eso-stone" />
                      <select
                        value={errorSort}
                        onChange={(e) => setErrorSort(e.target.value as any)}
                        className="bg-transparent text-eso-light text-xs focus:outline-none cursor-pointer pr-1"
                        title="Sort Error Logs"
                      >
                        <option
                          value="newest"
                          className="bg-eso-navy text-eso-light"
                        >
                          Newest First
                        </option>
                        <option
                          value="oldest"
                          className="bg-eso-navy text-eso-light"
                        >
                          Oldest First
                        </option>
                        <option
                          value="most_frequent"
                          className="bg-eso-navy text-eso-light"
                        >
                          Most Frequent
                        </option>
                        <option
                          value="least_frequent"
                          className="bg-eso-navy text-eso-light"
                        >
                          Least Frequent
                        </option>
                      </select>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 self-end md:self-auto">
                    <button
                      onClick={() => {
                        if (errorLogs.length === 0) return;
                        const text = errorLogs
                          .map(
                            (e, idx) =>
                              `[#${idx + 1}] ${e.suspected_addon || "Unknown"} (x${e.count}) at ${formatFullDateTime(e.timestamp)}:\n${e.message}`,
                          )
                          .join("\n\n---\n\n");
                        navigator.clipboard.writeText(text);
                        toast.success("All error logs copied to clipboard!");
                      }}
                      disabled={errorLogs.length === 0}
                      className="flex items-center gap-1.5 px-3 py-2 bg-eso-navy border border-eso-charcoal text-eso-light text-xs font-bold rounded-lg hover:bg-eso-navy/70 transition-colors disabled:opacity-40"
                      title="Copy all error traces to clipboard"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Logs
                    </button>
                    <button
                      onClick={handleClearErrorLogs}
                      disabled={errorLogs.length === 0 || isClearingErrors}
                      className="flex items-center gap-1.5 px-3 py-2 bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold rounded-lg hover:bg-red-500/20 transition-colors disabled:opacity-40"
                      title="Clear recorded error logs from SavedVariables"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {isClearingErrors ? "Clearing..." : "Clear Logs"}
                    </button>
                    <button
                      onClick={fetchErrorLogs}
                      disabled={isLoadingLogs}
                      className="flex items-center gap-1.5 px-3 py-2 bg-eso-navy border border-eso-charcoal text-eso-light text-xs font-bold rounded-lg hover:bg-eso-navy/70 transition-colors"
                      title="Refresh error logs from disk"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingLogs ? "animate-spin" : ""}`}
                      />
                      Refresh
                    </button>
                  </div>
                </div>

                {isLoadingLogs ? (
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-eso-gold mb-3"></div>
                    <p className="text-eso-stone text-sm">
                      Reading reporter log...
                    </p>
                  </div>
                ) : logsError ? (
                  <div className="flex-1 p-6 text-center">
                    <p className="text-red-400 font-bold mb-2">
                      Failed to load error logs
                    </p>
                    <p className="text-eso-stone text-sm mb-4">{logsError}</p>
                    <button
                      onClick={fetchErrorLogs}
                      className="px-4 py-2 bg-eso-charcoal text-eso-light rounded border border-eso-charcoal-light hover:bg-eso-charcoal-light"
                    >
                      Retry
                    </button>
                  </div>
                ) : filteredErrors.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-eso-stone">
                    <Bug className="w-12 h-12 mb-3 opacity-30" />
                    <p className="font-bold">No errors recorded</p>
                    <p className="text-sm text-eso-stone/80 mt-1">
                      Excellent! Your interface is currently bug-free.
                    </p>
                  </div>
                ) : (
                  <div className="flex-1 flex overflow-hidden min-h-0">
                    {/* List (Left) */}
                    <div className="w-2/5 border-r border-eso-charcoal-light overflow-y-auto divide-y divide-eso-charcoal-light">
                      {filteredErrors.map((entry, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedError(entry)}
                          className={`p-4 cursor-pointer text-left transition-colors ${
                            selectedError?.message === entry.message
                              ? "bg-eso-navy/40 border-l-4 border-eso-gold"
                              : "hover:bg-eso-navy/10"
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2 mb-1.5">
                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/20 truncate max-w-[180px]">
                              {entry.suspected_addon || "System/Unknown"}
                            </span>
                            <span className="text-xs text-eso-stone font-mono bg-eso-navy/45 px-1.5 py-0.5 rounded">
                              x{entry.count}
                            </span>
                          </div>
                          <p className="text-xs text-eso-light font-mono line-clamp-2 break-all">
                            {entry.message.split("\n")[0]}
                          </p>
                          <span className="text-[10px] text-eso-stone mt-2 flex items-center justify-between">
                            <span>
                              Last: {formatFullDateTime(entry.timestamp)}
                            </span>
                            <span className="text-eso-stone/70">
                              ({formatRelativeTime(entry.timestamp)})
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Details (Right) */}
                    <div className="flex-1 flex flex-col bg-eso-navy/10 overflow-hidden">
                      {selectedError ? (
                        <div className="p-6 flex flex-col h-full overflow-hidden">
                          <div className="flex justify-between items-start gap-4 mb-4 pb-3 border-b border-eso-charcoal">
                            <div>
                              <h4 className="text-sm font-bold text-eso-light flex items-center gap-2">
                                <span>Error Details</span>
                                <span className="text-xs font-mono bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded">
                                  {selectedError.count}{" "}
                                  {selectedError.count === 1
                                    ? "occurrence"
                                    : "occurrences"}
                                </span>
                              </h4>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-eso-stone mt-1.5">
                                <span className="inline-flex items-center gap-1.5 flex-wrap">
                                  <span>Suspected addon:</span>
                                  <AddonReferenceChip
                                    identifier={selectedError.suspected_addon || ""}
                                    matchedAddon={resolveAddon(
                                      selectedError.suspected_addon,
                                      selectedError.message,
                                    )}
                                    updatesById={updatesById}
                                    sourceLine={selectedError.message.split("\n")[0]}
                                    fallbackLabel="Unknown"
                                    onOpenDetails={openAddonDetails}
                                  />
                                </span>
                                <span>•</span>
                                <span>
                                  Last occurred:{" "}
                                  <strong className="text-eso-light">
                                    {formatFullDateTime(
                                      selectedError.timestamp,
                                    )}
                                  </strong>{" "}
                                  <span className="text-eso-stone/80">
                                    (
                                    {formatRelativeTime(
                                      selectedError.timestamp,
                                    )}
                                    )
                                  </span>
                                </span>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(
                                    selectedError.message,
                                  );
                                  toast.success(
                                    "Error traceback copied to clipboard!",
                                  );
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-bold rounded border border-eso-charcoal-light transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Copy Trace
                              </button>
                            </div>
                          </div>

                          <div className="flex-1 overflow-auto bg-eso-navy p-4 rounded-lg border border-eso-charcoal font-mono text-xs text-red-300 select-text whitespace-pre-wrap break-all leading-relaxed shadow-inner">
                            {selectedError.message}
                          </div>

                          {selectedError.suspected_addon && (
                            <div className="mt-4 p-3 bg-eso-charcoal/40 border border-eso-charcoal-light rounded-lg flex items-center justify-between gap-4">
                              <div className="text-xs text-eso-stone">
                                Troubleshoot this addon or report this traceback
                                to the author on ESOUI or GitHub.
                              </div>
                              <a
                                href={`https://www.google.com/search?q=${encodeURIComponent(selectedError.suspected_addon + " ESO addon error")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 text-eso-gold hover:text-yellow-400 text-xs font-bold whitespace-nowrap transition-colors"
                              >
                                Search Online
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex-1 flex items-center justify-center text-eso-stone text-sm">
                          Select an error from the list to view the full
                          traceback.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ==================== HOOK CONFLICTS TAB ==================== */}
        {activeTab === "hooks" && (
          <>
            {!isInspectorInstalled ? (
              <div className="bg-eso-navy border-l-4 border-eso-gold p-6 rounded-lg shadow-sm">
                <div className="flex items-start gap-4">
                  <AlertTriangle className="w-6 h-6 text-eso-gold mt-1" />
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-eso-light">
                      Mundus Inspector Not Installed
                    </h3>
                    <p className="text-eso-stone mt-1">
                      Install the in-game Mundus Inspector addon to audit
                      function overrides and detect hook races. (This helps
                      isolate why addon features fail to display or clash).
                    </p>
                    <button
                      onClick={() =>
                        handleInstallAddon(
                          "mundus:mundus-inspector",
                          "Mundus Inspector",
                        )
                      }
                      disabled={isInstallingInspector}
                      className="mt-4 flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded hover:bg-yellow-500 transition-colors disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      {isInstallingInspector
                        ? "Installing..."
                        : "Install Inspector"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Header and Search */}
                <div className="bg-eso-charcoal p-4 rounded-lg border border-eso-charcoal-light flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center gap-2.5 flex-1 max-w-md w-full">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-eso-stone" />
                      <input
                        type="text"
                        placeholder="Search hook targets or addons..."
                        value={hookSearch}
                        onChange={(e) => setHookSearch(e.target.value)}
                        className="w-full bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-eso-gold"
                      />
                    </div>
                    <HelpButton topicId="troubleshooting-and-performance#hook-conflicts" />
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      onClick={() => {
                        if (hookCollisions.length === 0) return;
                        const text = hookCollisions
                          .map(
                            (h) =>
                              `${h.target} (${h.type}) - ${h.callers.length > 1 ? "CONFLICT" : "Normal"}\n${h.callers.map((c) => `  - ${c.addon} (x${c.count}): ${c.line}`).join("\n")}`,
                          )
                          .join("\n\n");
                        navigator.clipboard.writeText(text);
                        toast.success(
                          "Hook collision audit copied to clipboard!",
                        );
                      }}
                      disabled={hookCollisions.length === 0}
                      className="flex items-center gap-1.5 px-3 py-2 bg-eso-navy border border-eso-charcoal text-eso-light text-xs font-bold rounded-lg hover:bg-eso-navy/70 transition-colors disabled:opacity-40"
                      title="Copy hook collisions to clipboard"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Hooks
                    </button>
                    <button
                      onClick={handleClearHookCollisions}
                      disabled={
                        hookCollisions.length === 0 || isClearingHooks
                      }
                      className="flex items-center gap-1.5 px-3 py-2 bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold rounded-lg hover:bg-red-500/20 transition-colors disabled:opacity-40"
                      title="Clear recorded hook conflicts from SavedVariables"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {isClearingHooks ? "Clearing..." : "Clear Hooks"}
                    </button>
                    <button
                      onClick={fetchHookCollisions}
                      disabled={isLoadingHooks}
                      className="flex items-center gap-2 px-4 py-2 bg-eso-navy border border-eso-charcoal text-eso-light text-sm font-bold rounded-lg hover:bg-eso-navy/70 transition-colors whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${isLoadingHooks ? "animate-spin" : ""}`}
                      />
                      Refresh Hook List
                    </button>
                  </div>
                </div>

                {isLoadingHooks ? (
                  <div className="flex flex-col items-center justify-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-eso-gold mb-3"></div>
                    <p className="text-eso-stone">
                      Analyzing hook registrations...
                    </p>
                  </div>
                ) : hooksError ? (
                  <div className="bg-red-900/20 text-red-400 p-6 rounded-lg border border-red-900/50">
                    <p className="font-bold text-lg mb-1">
                      Failed to read hooks
                    </p>
                    <p className="mb-4 text-sm">{hooksError}</p>
                    <button
                      onClick={fetchHookCollisions}
                      className="bg-red-500/20 border border-red-500/30 px-4 py-2 rounded hover:bg-red-500/30"
                    >
                      Retry
                    </button>
                  </div>
                ) : filteredHooks.length === 0 ? (
                  <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-12 text-center text-eso-stone">
                    <GitFork className="w-12 h-12 mb-3 mx-auto opacity-30" />
                    <p className="font-bold">No Hook registrations detected</p>
                    <p className="text-sm text-eso-stone/80 mt-1">
                      Play the game with Mundus Inspector active to log hook
                      occurrences.
                    </p>
                  </div>
                ) : (
                  <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light overflow-hidden">
                    <table className="min-w-full divide-y divide-eso-charcoal-light">
                      <thead className="bg-eso-navy/50">
                        <tr>
                          <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                            Target Function
                          </th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                            Hook Type
                          </th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                            Callers / Addons involved
                          </th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-eso-stone uppercase tracking-wider">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-eso-charcoal-light">
                        {filteredHooks.map((hook, idx) => {
                          const isConflict = hook.callers.length > 1;
                          return (
                            <tr
                              key={idx}
                              className="hover:bg-eso-navy/10 transition-colors"
                            >
                              <td className="px-6 py-4 whitespace-nowrap text-sm font-mono font-bold text-eso-light">
                                {hook.target}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-eso-stone">
                                <span className="px-2 py-0.5 rounded text-xs bg-eso-navy border border-eso-charcoal font-semibold">
                                  {hook.type}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-sm text-eso-stone">
                                <div className="flex flex-wrap gap-2">
                                  {hook.callers.map((c, cIdx) => (
                                    <AddonReferenceChip
                                      key={`${c.addon}-${cIdx}`}
                                      identifier={c.addon}
                                      matchedAddon={resolveAddon(
                                        c.addon,
                                        c.line,
                                      )}
                                      updatesById={updatesById}
                                      sourceLine={c.line}
                                      count={c.count}
                                      contextNote={
                                        c.timestamp
                                          ? `Last seen ${formatRelativeTime(c.timestamp)}`
                                          : undefined
                                      }
                                      onOpenDetails={openAddonDetails}
                                    />
                                  ))}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm">
                                {isConflict ? (
                                  <span className="flex items-center gap-1 px-2 py-1 rounded bg-orange-500/10 text-orange-400 border border-orange-500/20 text-xs font-bold max-w-max">
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                    Collision Conflict!
                                  </span>
                                ) : (
                                  <span className="text-green-400 text-xs font-semibold">
                                    Normal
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
