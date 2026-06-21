import React, { useState, useEffect } from 'react';
import { domain } from '../../wailsjs/go/models';

interface LoadMetrics {
  folder_size_bytes: number;
  lua_file_count: number;
  sv_size_bytes: number;
  impact_score: number;
  impact_level: string;
  measured_load_ms?: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  addons: domain.Addon[];
}

export const PerformanceAnalysisModal: React.FC<Props> = ({ isOpen, onClose, addons }) => {
  const [metricsMap, setMetricsMap] = useState<Record<string, LoadMetrics> | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && !metricsMap && !isAnalyzing) {
      analyze();
    }
  }, [isOpen]);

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

  if (!isOpen) return null;

  // Compute total load impact for enabled addons
  let totalScore = 0;
  if (metricsMap) {
    addons.forEach((addon) => {
      if (addon.is_enabled) {
        const pathParts = addon.installed_path.split('/');
        const folderName = pathParts[pathParts.length - 1];
        const metrics = metricsMap[folderName];
        if (metrics) {
          totalScore += metrics.impact_score;
        }
      }
    });
  }

  // Sort addons by impact score
  const sortedAddons = [...addons].sort((a, b) => {
    if (!metricsMap) return 0;
    const aPath = a.installed_path.split('/');
    const bPath = b.installed_path.split('/');
    const aFolder = aPath[aPath.length - 1];
    const bFolder = bPath[bPath.length - 1];
    const scoreA = metricsMap[aFolder]?.impact_score || 0;
    const scoreB = metricsMap[bFolder]?.impact_score || 0;
    return scoreB - scoreA;
  });

  const getImpactColor = (level: string) => {
    switch (level) {
      case 'Very High': return 'bg-red-500 text-white';
      case 'High': return 'bg-orange-500 text-white';
      case 'Medium': return 'bg-yellow-500 text-black';
      case 'Low': return 'bg-green-500 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-3/4 max-h-[80vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Load Impact Analysis</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isAnalyzing ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4"></div>
              <p className="text-gray-600 dark:text-gray-300">Analyzing SavedVariables and Lua files...</p>
            </div>
          ) : error ? (
            <div className="bg-red-100 text-red-700 p-4 rounded-lg">
              <p className="font-bold">Analysis Failed</p>
              <p>{error}</p>
              <button onClick={analyze} className="mt-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">Retry</button>
            </div>
          ) : metricsMap ? (
            <div>
              <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-2">Summary</h3>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Total Estimated Load Impact (Enabled Addons): <span className="font-bold">{totalScore}</span>
                </p>
                <p className="text-xs text-gray-500 mt-2">
                  Scores are a heuristic based on SavedVariables file size, Lua file count, and total folder size.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Addon</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Enabled</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Impact Score</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">SavedVars Size</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Lua Files</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Measured Load Time</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {sortedAddons.map(addon => {
                      const pathParts = addon.installed_path.split('/');
                      const folderName = pathParts[pathParts.length - 1];
                      const metrics = metricsMap[folderName];
                      
                      if (!metrics) return null;

                      return (
                        <tr key={folderName} className={!addon.is_enabled ? 'opacity-50' : ''}>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                            {addon.metadata.name || folderName}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                            {addon.is_enabled ? 'Yes' : 'No'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                            <span className={`px-2 py-1 rounded text-xs font-semibold ${getImpactColor(metrics.impact_level)}`}>
                              {metrics.impact_level} ({metrics.impact_score})
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                            {(metrics.sv_size_bytes / 1024).toFixed(1)} KB
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                            {metrics.lua_file_count}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                            {metrics.measured_load_ms ? `${metrics.measured_load_ms} ms` : 'N/A'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 dark:bg-gray-600 dark:text-white dark:hover:bg-gray-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
