import React from "react";
import { LayoutDashboard } from "lucide-react";
import { toast } from "react-hot-toast";
import { useSettingsStore } from "../../../stores/settingsStore";
import { HelpButton } from "../../../components/help/HelpButton";

export function GeneralStartupSettings() {
  const { config, updateConfig } = useSettingsStore();

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>Startup &amp; Resets</span>
          <HelpButton topicId="settings-and-configuration#automation-and-prompts" />
        </h2>
        <p className="text-eso-stone text-sm">
          Choose your startup landing view, weekly vendor tracking, and Mundus
          Advisor sync.
        </p>
      </div>

      {/* Startup & Default Page */}
      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-eso-charcoal rounded-lg">
            <LayoutDashboard className="w-5 h-5 text-eso-gold" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-eso-light">
              Startup &amp; Navigation
            </h3>
            <p className="text-sm text-eso-stone">
              Choose which page Mundus displays when launched.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <span className="text-sm text-eso-stone">
            <strong>Default Starting Page</strong>
            <br />
            Select your preferred landing view on startup.
          </span>

          <select
            value={config.default_start_page || "dashboard"}
            onChange={async (e) => {
              await updateConfig({ default_start_page: e.target.value });
              toast.success("Default starting page updated");
            }}
            className="bg-eso-charcoal border border-eso-charcoal rounded-lg text-sm text-eso-light px-3 py-2 focus:outline-none focus:border-eso-gold"
          >
            <option value="dashboard">Dashboard (Command Center)</option>
            <option value="installed">My Addons (Installed)</option>
            <option value="browse">Browse Addons</option>
            <option value="performance">Impact Analysis</option>
            <option value="backups">Backups</option>
            <option value="profiles">Role Profiles</option>
            <option value="queue">Task Queue</option>
          </select>
        </div>
      </div>

      {/* Weekly Resets & Advisor Sync */}
      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden p-6 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-eso-light">
            Weekly Resets &amp; In-Game Advisor
          </h3>
          <p className="text-sm text-eso-stone">
            Configure weekly ESO vendor rotation tracking and local addon data
            sync.
          </p>
        </div>

        <div className="flex justify-between items-center pt-2">
          <span className="text-sm text-eso-stone">
            <strong>Weekly Vendor Reset Tracker</strong>
            <br />
            Query rotating weekly inventories for Cyrodiil Golden Vendor, Luxury
            Furnisher, Filer Ool, Tel Var, and Scholarium scripts.
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={Boolean(config.weekly_vendors_enabled ?? true)}
            onClick={async () => {
              const nextVal = !(config.weekly_vendors_enabled ?? true);
              await updateConfig({ weekly_vendors_enabled: nextVal });
              toast.success(
                nextVal ? "Weekly vendors enabled" : "Weekly vendors disabled",
              );
            }}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
              (config.weekly_vendors_enabled ?? true)
                ? "bg-eso-gold"
                : "bg-eso-charcoal"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                (config.weekly_vendors_enabled ?? true)
                  ? "translate-x-6"
                  : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex justify-between items-center border-t border-eso-charcoal/30 pt-4">
          <span className="text-sm text-eso-stone">
            <span className="inline-flex items-center gap-1.5">
              <strong>Mundus Advisor Local Data Sync</strong>
              <HelpButton topicId="dashboard-and-vendors#in-game-tracker-mundus-advisor" />
            </span>
            <br />
            Write cached weekly vendor rotations to the Mundus Advisor addon
            folder so in-game data stays fresh without relaunching.
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={Boolean(config.advisor_data_export ?? true)}
            onClick={async () => {
              const nextVal = !(config.advisor_data_export ?? true);
              await updateConfig({ advisor_data_export: nextVal });
              toast.success(
                nextVal
                  ? "Mundus Advisor data sync enabled"
                  : "Mundus Advisor data sync disabled",
              );
            }}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
              (config.advisor_data_export ?? true)
                ? "bg-eso-gold"
                : "bg-eso-charcoal"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                (config.advisor_data_export ?? true)
                  ? "translate-x-6"
                  : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
