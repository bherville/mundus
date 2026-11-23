import React from "react";
import { Database, Key, Layers, Package, Sliders } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../../stores/settingsStore";
import { HelpButton } from "../../../components/help/HelpButton";
import { SettingToggleRow } from "../../../components/privacy/PrivacyControls";

export function SyncedCategoriesSettings() {
  const { t } = useTranslation();
  const { config, updateConfig } = useSettingsStore();

  if (!config) return null;

  const includeSavedVars = config.backup_include_saved_variables !== false;
  const includeAddons = config.backup_include_addon_list !== false;
  const includeProfiles = config.backup_include_profiles !== false;
  const includePrefs = config.backup_include_preferences !== false;
  const includeIdentity = Boolean(config.backup_include_social_identity);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
            <Database className="w-5 h-5 text-eso-gold" />
            <span>
              {t(
                "settings.nav.syncedCategories",
                "Synced Categories & Retention",
              )}
            </span>
          </h2>
          <p className="text-sm text-eso-stone mt-1">
            Choose which data categories are included in Cloud Sync and how many
            rolling revisions are retained.
          </p>
        </div>
        <HelpButton topicId="backups-and-cloud#what-to-sync" />
      </div>

      {/* Version History Retention */}
      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl p-6 space-y-2">
        <label
          htmlFor="sync-retention-count"
          className="block text-sm font-semibold text-eso-light"
        >
          Version History Retention (Revisions)
        </label>
        <p className="text-xs text-eso-stone">
          Maximum number of rolling snapshots retained locally and on each
          synced destination.
        </p>
        <input
          id="sync-retention-count"
          type="number"
          min={1}
          max={100}
          value={config.sync_retention_count || 15}
          onChange={(e) =>
            updateConfig({
              sync_retention_count: Math.max(
                1,
                parseInt(e.target.value || "15", 10),
              ),
            })
          }
          className="w-40 bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none focus:border-eso-gold"
        />
      </div>

      {/* 5 Granular Content Toggles */}
      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl p-6 space-y-2">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-base font-semibold text-white">
              What to Save in Cloud Sync
            </h3>
            <p className="text-xs text-eso-stone">
              Choose which categories are synchronized to your cloud storage and
              version history.
            </p>
          </div>
          <HelpButton topicId="backups-and-cloud#what-to-sync" />
        </div>

        <div className="divide-y divide-eso-charcoal/40">
          <SettingToggleRow
            icon={Database}
            title="SavedVariables (.lua Addon Settings & Game Data)"
            description="In-game addon settings, UI layouts, and character variable tables."
            helpTopicId="backups-and-cloud#sync-saved-variables"
            checked={includeSavedVars}
            onChange={(val) =>
              updateConfig({ backup_include_saved_variables: val })
            }
          />
          <SettingToggleRow
            icon={Package}
            title="Installed Addons Manifest"
            description="Record installed addon IDs so a new PC automatically downloads and installs them on restore."
            helpTopicId="backups-and-cloud#sync-addons-manifest"
            checked={includeAddons}
            onChange={(val) =>
              updateConfig({ backup_include_addon_list: val })
            }
          />
          <SettingToggleRow
            icon={Layers}
            title="Loadout Profiles & Character Assignments"
            description="Saved addon profiles, sub-profiles, and AddOnSettings.txt character links."
            helpTopicId="backups-and-cloud#sync-profiles"
            checked={includeProfiles}
            onChange={(val) => updateConfig({ backup_include_profiles: val })}
          />
          <SettingToggleRow
            icon={Sliders}
            title="App Preferences, Vendor Watchlist & Followed Authors"
            description="Theme, language, dashboard widget layout, vendor watchlist items, and author links."
            helpTopicId="backups-and-cloud#sync-preferences"
            checked={includePrefs}
            onChange={(val) =>
              updateConfig({ backup_include_preferences: val })
            }
          />
          <SettingToggleRow
            icon={Key}
            title="Mundus Social Identity (@handle & login key — password protection recommended)"
            description="Optionally include your @handle login key inside cloud backups so a new PC signs into your social profile automatically. We recommend turning on Password Protection under Zero-Knowledge Encryption when this is enabled."
            helpTopicId="backups-and-cloud#sync-social-identity"
            checked={includeIdentity}
            onChange={(val) =>
              updateConfig({ backup_include_social_identity: val })
            }
          />
        </div>
      </div>
    </div>
  );
}
