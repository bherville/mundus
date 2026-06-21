import React, { useState } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { useAddonStore } from '../../stores/addonStore';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { ConfirmModal } from '../../components/ConfirmModal';

export function AdvancedSettings() {
  const { config } = useSettingsStore();
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1">Advanced</h2>
        <p className="text-eso-stone text-sm">Troubleshooting and destructive actions.</p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden mb-6">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal/50 rounded-lg">
              <svg className="w-5 h-5 text-eso-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">Queue Management & Rate Limiting</h3>
              <p className="text-sm text-eso-stone">Configure concurrency and delay to respect ESOUI rate limits.</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Downloads</strong><br/>
                Max addons downloading simultaneously.
              </label>
              <input 
                type="number" 
                min={1} 
                max={10} 
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_downloads || 3}
                onChange={(e) => useSettingsStore.getState().updateConfig({ queue_concurrent_downloads: parseInt(e.target.value) || 3 })}
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Update Checks</strong><br/>
                Max addons checked simultaneously.
              </label>
              <input 
                type="number" 
                min={1} 
                max={10} 
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_update_checks || 3}
                onChange={(e) => useSettingsStore.getState().updateConfig({ queue_concurrent_update_checks: parseInt(e.target.value) || 3 })}
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Auto-Links</strong><br/>
                Max addons matched simultaneously.
              </label>
              <input 
                type="number" 
                min={1} 
                max={10} 
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_auto_links || 3}
                onChange={(e) => useSettingsStore.getState().updateConfig({ queue_concurrent_auto_links: parseInt(e.target.value) || 3 })}
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Update Check Delay (ms)</strong><br/>
                Delay between spawning new update checks.
              </label>
              <input 
                type="number" 
                min={0} 
                max={5000} 
                step={100}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_update_check_delay_ms || 1000}
                onChange={(e) => useSettingsStore.getState().updateConfig({ queue_update_check_delay_ms: parseInt(e.target.value) || 1000 })}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">Troubleshooting</h3>
              <p className="text-sm text-eso-stone">Advanced destructive actions to fix broken configurations.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                <strong>Reset All Addon Links</strong><br/>
                This will clear all manual links and custom ignores, and initiate a fresh scan of your directory.
              </span>
              
              <button 
                onClick={() => setShowResetConfirm(true)}
                className="flex items-center gap-2 px-6 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold rounded-lg border border-red-500/20 transition-colors whitespace-nowrap"
              >
                <span>Reset Links</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden mt-6">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal/50 rounded-lg">
              <svg className="w-5 h-5 text-eso-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">Orphaned Libraries</h3>
              <p className="text-sm text-eso-stone">Uninstall libraries that are no longer required by any active addon.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            {(() => {
              const graph = useAddonStore((state) => state.dependencyGraph);
              const orphans = graph?.orphans || [];
              const isChecking = useAddonStore((state) => state.isLoading);
              const fetchGraph = useAddonStore((state) => state.fetchDependencyGraph);
              const removeAddons = useAddonStore((state) => state.removeAddons);

              // Auto-fetch if missing
              React.useEffect(() => {
                if (!graph && !isChecking) {
                  fetchGraph();
                }
              }, [graph, isChecking, fetchGraph]);

              if (!graph && isChecking) {
                return <p className="text-sm text-eso-stone">Scanning libraries...</p>;
              }

              if (orphans.length === 0) {
                return (
                  <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg text-center">
                    <p className="text-sm text-eso-stone">No orphaned libraries detected. Your addons are clean!</p>
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg">
                    <p className="text-sm text-eso-light mb-2"><strong>Found {orphans.length} orphaned libraries:</strong></p>
                    <ul className="list-disc list-inside text-sm text-eso-stone max-h-32 overflow-y-auto">
                      {orphans.map(o => (
                        <li key={o.metadata.id || o.installed_path}>{o.metadata.name || o.installed_path}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex justify-end">
                    <button 
                      onClick={async () => {
                        const ids = orphans.map(o => o.metadata.id || o.installed_path);
                        if (confirm(`Are you sure you want to uninstall ${ids.length} orphaned libraries?`)) {
                          try {
                            await removeAddons(ids);
                            toast.success(`Successfully removed ${ids.length} orphaned libraries.`);
                          } catch (e: any) {
                            toast.error('Failed to remove orphans: ' + e);
                          }
                        }
                      }}
                      className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
                    >
                      Clean Up Orphans
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden mt-6">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal/50 rounded-lg">
              <svg className="w-5 h-5 text-eso-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">Mundus Companion Profiler</h3>
              <p className="text-sm text-eso-stone">Install the in-game profiler to measure actual addon load times.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                <strong>Install Profiler Addon</strong><br/>
                This will copy the !MundusProfiler addon directly into your ESO AddOns directory.
              </span>
              
              <button 
                onClick={async () => {
                  try {
                    await useAddonStore.getState().installAddon('mundus:profiler');
                    toast.success('Profiler installed successfully! Reload your UI in-game.');
                  } catch (e: any) {
                    toast.error('Failed to install profiler: ' + e);
                  }
                }}
                className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors whitespace-nowrap"
              >
                <span>Install Profiler</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showResetConfirm}
        title="Reset All Addon Links"
        message={
          <>
            <p className="mb-2">Are you sure you want to reset <strong>ALL</strong> addon links?</p>
            <p>This will permanently clear all manually linked addons and custom update ignores, and initiate a fresh scan of your local directory.</p>
          </>
        }
        confirmText="Reset Links"
        isDestructive={true}
        onConfirm={async () => {
          setShowResetConfirm(false);
          try {
            await useAddonStore.getState().relinkAllAddons();
            toast.success('Successfully reset all addon links and queued re-scan.');
          } catch (e: any) {
            toast.error('Error resetting links: ' + e);
          }
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
}
