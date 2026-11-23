import React, { useState, useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAddonStore } from "../../../stores/addonStore";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { HelpButton } from "../../../components/help/HelpButton";

export function AdvancedTroubleshootingSettings() {
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const graph = useAddonStore((state) => state.dependencyGraph);
  const orphans = graph?.orphans || [];
  const isChecking = useAddonStore((state) => state.isLoading);
  const fetchGraph = useAddonStore((state) => state.fetchDependencyGraph);
  const removeAddons = useAddonStore((state) => state.removeAddons);

  useEffect(() => {
    if (!graph && !isChecking) {
      fetchGraph();
    }
  }, [graph, isChecking, fetchGraph]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>Troubleshooting &amp; Maintenance</span>
          <HelpButton topicId="settings-and-configuration#orphaned-libraries" />
        </h2>
        <p className="text-eso-stone text-sm">
          Clean up unused shared libraries and repair broken addon links.
        </p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Troubleshooting
              </h3>
              <p className="text-sm text-eso-stone">
                Advanced destructive actions to fix broken configurations.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center gap-4">
              <span className="text-sm text-eso-stone">
                <strong>Reset All Addon Links</strong>
                <br />
                This will clear all manual links and custom ignores, and
                initiate a fresh scan of your directory.
              </span>

              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="flex items-center gap-2 px-6 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold rounded-lg border border-red-500/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Reset Links</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal/50 rounded-lg">
              <svg
                className="w-5 h-5 text-eso-light"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Orphaned Libraries
              </h3>
              <p className="text-sm text-eso-stone">
                Uninstall libraries that are no longer required by any active
                addon.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {!graph && isChecking ? (
              <p className="text-sm text-eso-stone">Scanning libraries...</p>
            ) : orphans.length === 0 ? (
              <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg text-center">
                <p className="text-sm text-eso-stone">
                  No orphaned libraries detected. Your addons are clean!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-4 bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg">
                  <p className="text-sm text-eso-light mb-2">
                    <strong>Found {orphans.length} orphaned libraries:</strong>
                  </p>
                  <ul className="list-disc list-inside text-sm text-eso-stone max-h-32 overflow-y-auto">
                    {orphans.map((o) => (
                      <li key={o.metadata.id || o.installed_path}>
                        {o.metadata.name || o.installed_path}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      const ids = orphans.map(
                        (o) => o.metadata.id || o.installed_path,
                      );
                      if (
                        confirm(
                          `Are you sure you want to uninstall ${ids.length} orphaned libraries?`,
                        )
                      ) {
                        try {
                          await removeAddons(ids);
                          toast.success(
                            `Successfully removed ${ids.length} orphaned libraries.`,
                          );
                        } catch (e: any) {
                          toast.error("Failed to remove orphans: " + e);
                        }
                      }
                    }}
                    className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
                  >
                    Clean Up Orphans
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showResetConfirm}
        title="Reset All Addon Links"
        message={
          <>
            <p className="mb-2">
              Are you sure you want to reset <strong>ALL</strong> addon links?
            </p>
            <p>
              This will permanently clear all manually linked addons and custom
              update ignores, and initiate a fresh scan of your local directory.
            </p>
          </>
        }
        confirmText="Reset Links"
        isDestructive={true}
        onConfirm={async () => {
          setShowResetConfirm(false);
          try {
            await useAddonStore.getState().relinkAllAddons();
            toast.success(
              "Successfully reset all addon links and queued re-scan.",
            );
          } catch (e: any) {
            toast.error("Error resetting links: " + e);
          }
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
}
