import React from "react";
import { useSettingsStore } from "../../../stores/settingsStore";
import { HelpButton } from "../../../components/help/HelpButton";

export function AdvancedQueueSettings() {
  const { config } = useSettingsStore();

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>Queue &amp; Rate Limits</span>
          <HelpButton topicId="settings-and-configuration#queue-and-rate-limits" />
        </h2>
        <p className="text-eso-stone text-sm">
          Configure concurrency and delay to respect ESOUI rate limits.
        </p>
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
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Queue Management &amp; Rate Limiting
              </h3>
              <p className="text-sm text-eso-stone">
                Configure concurrency and delay to respect ESOUI rate limits.
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Downloads</strong>
                <br />
                Max addons downloading simultaneously.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_downloads || 3}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_concurrent_downloads: parseInt(e.target.value) || 3,
                    })
                }
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Update Checks</strong>
                <br />
                Max addons checked simultaneously.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_update_checks || 3}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_concurrent_update_checks:
                        parseInt(e.target.value) || 3,
                    })
                }
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Concurrent Auto-Links</strong>
                <br />
                Max addons matched simultaneously.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_concurrent_auto_links || 3}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_concurrent_auto_links:
                        parseInt(e.target.value) || 3,
                    })
                }
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-sm text-eso-stone">
                <strong>Update Check Delay (ms)</strong>
                <br />
                Delay between spawning new update checks.
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                step={100}
                className="w-24 px-3 py-1.5 bg-eso-charcoal/30 border border-eso-charcoal rounded text-eso-light focus:outline-none focus:border-eso-gold"
                value={config.queue_update_check_delay_ms || 1000}
                onChange={(e) =>
                  useSettingsStore
                    .getState()
                    .updateConfig({
                      queue_update_check_delay_ms:
                        parseInt(e.target.value) || 1000,
                    })
                }
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
