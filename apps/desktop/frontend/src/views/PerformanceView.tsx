import React, { useState, useEffect } from "react";
import { useAddonStore } from "../stores/addonStore";
import {
  Activity,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { ToggleSwitch } from "../components/UIComponents";

interface LoadMetrics {
  folder_size_bytes: number;
  lua_file_count: number;
  sv_size_bytes: number;
  impact_score: number;
  impact_level: string;
  measured_load_ms?: number;
}

export function PerformanceView() {
  const {
    installed,
    updates,
    installAddon,
    isInstalling,
    setAddonEnabled,
    setActiveAddonDetails,
  } = useAddonStore();
  const [metricsMap, setMetricsMap] = useState<Record<
    string,
    LoadMetrics
  > | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<Record<string, boolean>>({});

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

  const isProfilerInstalled = installed.some(
    (a) => a.metadata.id === "mundus:mundus-profiler",
  );
  const profilerUpdate = updates.find((u) => u.id === "mundus:mundus-profiler");
  const isInstallingProfiler = isInstalling["mundus:mundus-profiler"] || false;

  useEffect(() => {
    if (!metricsMap && !isAnalyzing) {
      analyze();
    }
  }, []);

  const analyze = async () => {
    setIsAnalyzing(true);
    setError(null);
    try {
      // @ts-ignore - dynamic wails injection
      const result = await window.go.main.App.AnalyzeLoadImpact();
      setMetricsMap(result);
    } catch (err: any) {
      setError(err.toString());
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleInstallProfiler = async () => {
    try {
      await installAddon("mundus:mundus-profiler");
      toast.success("Profiler installed successfully! Reload your UI in-game.");
    } catch (e: any) {
      toast.error("Failed to install profiler: " + e);
    }
  };

  const handleUpdateProfiler = async () => {
    try {
      await installAddon("mundus:mundus-profiler");
      toast.success("Profiler updated successfully!");
    } catch (e: any) {
      toast.error("Failed to update profiler: " + e);
    }
  };

  // Compute total load impact for enabled addons
  let totalScore = 0;
  if (metricsMap) {
    installed.forEach((addon) => {
      if (addon.is_enabled) {
        const folderName = addon.installed_path
          ? addon.installed_path.split(/[\\/]/).pop() || ""
          : "";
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
    const aFolder = a.installed_path
      ? a.installed_path.split(/[\\/]/).pop() || ""
      : "";
    const bFolder = b.installed_path
      ? b.installed_path.split(/[\\/]/).pop() || ""
      : "";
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

  return (
    <div className="space-y-6 w-full max-w-[1600px] mx-auto h-full flex flex-col pt-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full min-w-0">
        <div className="flex-1 min-w-0 w-full flex items-center gap-4">
          <div className="min-w-0 w-full">
            <h1 className="text-3xl font-display text-eso-light mb-2 truncate">
              Impact Analysis
            </h1>
            <p className="text-eso-stone truncate">
              Analyze the performance impact of your installed addons.
            </p>
          </div>
        </div>
        <button
          onClick={analyze}
          disabled={isAnalyzing}
          className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal text-eso-light font-bold rounded-lg hover:bg-eso-charcoal-light transition-colors disabled:opacity-50 whitespace-nowrap shadow-sm"
        >
          <RefreshCw
            className={`w-4 h-4 ${isAnalyzing ? "animate-spin" : ""}`}
          />
          <span className="hidden sm:inline">Refresh Data</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pb-8">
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
                  will still see heuristic data below if available).
                </p>
                <button
                  onClick={handleInstallProfiler}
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

        {isProfilerInstalled && profilerUpdate && (
          <div className="bg-eso-navy border-l-4 border-blue-500 p-6 rounded-lg shadow-sm">
            <div className="flex items-start gap-4">
              <CheckCircle className="w-6 h-6 text-blue-500 mt-1" />
              <div className="flex-1">
                <h3 className="text-lg font-bold text-eso-light">
                  Profiler Update Available
                </h3>
                <p className="text-eso-stone mt-1">
                  A new version of the Mundus Profiler is available. Update to
                  get the latest accuracy improvements.
                </p>
                <button
                  onClick={handleUpdateProfiler}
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
                  calculated from each addon's folder size, number of Lua files,
                  and SavedVariables size. A higher score indicates the addon is
                  more likely to increase your loading screen times and memory
                  usage. Disabling high-impact addons that you do not actively
                  use can improve overall performance.
                </p>
                <p className="text-xs text-eso-stone/80 leading-relaxed mt-2">
                  <strong>Note on Measured Load:</strong> Times will display as
                  "N/A" until you type <code>/reloadui</code> in-game or log out
                  to save the profiler data.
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
                    const folderName = addon.installed_path
                      ? addon.installed_path.split(/[\\/]/).pop() || ""
                      : "";
                    const metrics = metricsMap[folderName];

                    if (!metrics) return null;

                    return (
                      <tr
                        key={folderName}
                        onClick={() => setActiveAddonDetails(addon)}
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
                  {sortedAddons.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-8 text-center text-eso-stone"
                      >
                        No addons found or analyzed.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
