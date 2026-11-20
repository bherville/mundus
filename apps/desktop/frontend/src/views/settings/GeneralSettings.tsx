import React, { useState, useEffect } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAddonStore } from "../../stores/addonStore";
import { RefreshCw, Key, MessageSquareOff, RotateCcw, LayoutDashboard, CalendarClock } from "lucide-react";
import { toast } from "react-hot-toast";
import { ImportMinionConfig } from "../../../wailsjs/go/main/App";
import { Environment } from "../../../wailsjs/runtime/runtime";
import { useTranslation } from "react-i18next";
import { HelpButton } from "../../components/help/HelpButton";

export function GeneralSettings() {
  const { config, updateConfig, resetAllSuppressedPrompts } = useSettingsStore();
  const [isDesktop, setIsDesktop] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    Environment()
      .then((info: any) => {
        setIsDesktop(info.platform === "windows" || info.platform === "linux");
      })
      .catch(() => {
        setIsDesktop(false);
      });
  }, []);

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1 flex items-center gap-2">
          <span>General</span>
          <HelpButton topicId="settings-and-configuration#automation-and-prompts" />
        </h2>
        <p className="text-eso-stone text-sm">
          Startup preferences, automation, and minion migration tools.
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
              Startup & Navigation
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

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <RefreshCw className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                {isDesktop ? "Automation & Notifications" : "Automation"}
              </h3>
              <p className="text-sm text-eso-stone">
                {isDesktop
                  ? "Configure automatic update behaviors and system alerts."
                  : "Configure automatic update behaviors."}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                <strong>Automatically Check For Updates</strong>
                <br />
                If enabled, Mundus will automatically scan for available updates
                in the background when the app starts.
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = "#/settings/privacy";
                  }}
                  className="text-xs text-eso-gold/80 block mt-1 hover:underline cursor-pointer text-left"
                >
                  Manage all network & privacy opt-outs &rarr;
                </button>
              </span>

              <button
                onClick={async () => {
                  await updateConfig({
                    update_check_prompted: true,
                    auto_check_updates: !config.auto_check_updates,
                  });
                  toast.success(
                    config.auto_check_updates
                      ? "Auto-check disabled"
                      : "Auto-check enabled",
                  );
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.auto_check_updates ? "bg-eso-gold" : "bg-eso-charcoal"}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.auto_check_updates ? "translate-x-6" : "translate-x-1"}`}
                />
              </button>
            </div>

            {isDesktop && (
              <div className="flex justify-between items-center border-t border-eso-charcoal/30 pt-4">
                <span className="text-sm text-eso-stone">
                  <strong>Enable Desktop Notifications</strong>
                  <br />
                  If enabled, Mundus will trigger native system notifications
                  when background tasks complete or watched vendor items appear.
                </span>

                <button
                  onClick={async () => {
                    await updateConfig({
                      enable_notifications: !config.enable_notifications,
                    });
                    toast.success(
                      config.enable_notifications
                        ? "Desktop notifications disabled"
                        : "Desktop notifications enabled",
                    );
                  }}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.enable_notifications ? "bg-eso-gold" : "bg-eso-charcoal"}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.enable_notifications ? "translate-x-6" : "translate-x-1"}`}
                  />
                </button>
              </div>
            )}

            <div className="flex justify-between items-center border-t border-eso-charcoal/30 pt-4">
              <span className="text-sm text-eso-stone">
                <strong>Weekly Vendor Reset Tracker</strong>
                <br />
                Query rotating weekly inventories for Cyrodiil Golden Vendor, Luxury Furnisher, Filer Ool, Tel Var, and Scholarium scripts.
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={Boolean(config.weekly_vendors_enabled ?? true)}
                onClick={async () => {
                  const nextVal = !(config.weekly_vendors_enabled ?? true);
                  await updateConfig({ weekly_vendors_enabled: nextVal });
                  toast.success(nextVal ? "Weekly vendors enabled" : "Weekly vendors disabled");
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  (config.weekly_vendors_enabled ?? true) ? "bg-eso-gold" : "bg-eso-charcoal"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    (config.weekly_vendors_enabled ?? true) ? "translate-x-6" : "translate-x-1"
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
                Write cached weekly vendor rotations to the Mundus Advisor addon folder so in-game data stays fresh without relaunching.
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={Boolean(config.advisor_data_export ?? true)}
                onClick={async () => {
                  const nextVal = !(config.advisor_data_export ?? true);
                  await updateConfig({ advisor_data_export: nextVal });
                  toast.success(nextVal ? "Mundus Advisor data sync enabled" : "Mundus Advisor data sync disabled");
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  (config.advisor_data_export ?? true) ? "bg-eso-gold" : "bg-eso-charcoal"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    (config.advisor_data_export ?? true) ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Key className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                Minion Migration
              </h3>
              <p className="text-sm text-eso-stone">
                Import your addons from Minion by locating minion.xml.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                Select your <strong>minion.xml</strong> file to link all
                existing addons to Mundus.
              </span>

              <button
                onClick={async () => {
                  try {
                    await ImportMinionConfig();
                    toast.success(
                      "Minion import queued! Check the task queue for progress.",
                    );
                  } catch (e: any) {
                    toast.error("Error: " + e);
                  }
                }}
                className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
              >
                <span>Import from Minion</span>
              </button>
            </div>
          </div>
        </div>

        {/* Prompts & Dialogs */}
        <div className="p-6 border-t border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <MessageSquareOff className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">
                {t("prompts.title", "Prompts & Dialogs")}
              </h3>
              <p className="text-sm text-eso-stone">
                {t(
                  "prompts.subtitle",
                  "Manage confirmation dialogs and informational modals that have been dismissed permanently.",
                )}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-eso-charcoal/30">
              <span className="text-sm text-eso-stone">
                <strong>{t("prompts.showWhatsNewTitle", "Show What's New After Updates")}</strong>
                <br />
                {t(
                  "prompts.showWhatsNewDescription",
                  "Automatically display the release highlights modal the first time Mundus starts after an update.",
                )}
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={!config.suppressed_prompts?.["whats_new"]}
                onClick={async () => {
                  const currentlySuppressed = !!config.suppressed_prompts?.["whats_new"];
                  await updateConfig({
                    suppressed_prompts: {
                      ...(config.suppressed_prompts || {}),
                      whats_new: !currentlySuppressed,
                    },
                  });
                  toast.success(
                    currentlySuppressed
                      ? t(
                          "prompts.whatsNewEnabledToast",
                          "What's New modal enabled for future updates",
                        )
                      : t(
                          "prompts.whatsNewDisabledToast",
                          "What's New modal turned off permanently",
                        ),
                  );
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                  !config.suppressed_prompts?.["whats_new"]
                    ? "bg-eso-gold"
                    : "bg-eso-charcoal"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    !config.suppressed_prompts?.["whats_new"]
                      ? "translate-x-6"
                      : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {config.suppressed_prompts &&
            Object.keys(config.suppressed_prompts).length > 0 ? (
              <div className="bg-eso-charcoal/20 border border-eso-charcoal/50 rounded-lg p-3 text-xs text-eso-stone space-y-1">
                <p className="font-semibold text-eso-light">
                  Active Dismissed Prompts:
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-eso-stone/80">
                  {config.suppressed_prompts["whats_new"] && (
                    <li>{t("prompts.whatsNewSuppressed", "What's New modal is currently suppressed on updates")}</li>
                  )}
                  {config.suppressed_prompts["start_page_prompt"] && (
                    <li>{t("prompts.startPagePromptSuppressed", "Starting page selection prompt is suppressed")}</li>
                  )}
                  {config.suppressed_prompts["social_onboarding"] && (
                    <li>{t("prompts.socialOnboardingSuppressed", "Social handle onboarding modal is currently suppressed on startup")}</li>
                  )}
                  {Object.keys(config.suppressed_prompts)
                    .filter((k) => k !== "whats_new" && k !== "start_page_prompt" && k !== "social_onboarding")
                    .map((k) => (
                      <li key={k}>Custom confirmation suppressed: {k}</li>
                    ))}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-eso-stone/70">
                {t("prompts.noPromptsSuppressed", "No prompts or modals are currently suppressed.")}
              </p>
            )}

            <div className="flex justify-between items-center pt-2">
              <span className="text-sm text-eso-stone">
                Reset all opt-in <strong>"Never Show Again"</strong> choices across the application.
              </span>

              <button
                onClick={async () => {
                  try {
                    await resetAllSuppressedPrompts();
                    toast.success(
                      t("prompts.resetToast", "All 'Never Show Again' preferences have been reset."),
                    );
                  } catch (e: any) {
                    toast.error("Error resetting prompts: " + e);
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal rounded-lg transition-colors text-sm font-medium"
              >
                <RotateCcw className="w-4 h-4 text-eso-stone" />
                <span>{t("prompts.resetButton", "Reset 'Never Show Again' Prompts")}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
