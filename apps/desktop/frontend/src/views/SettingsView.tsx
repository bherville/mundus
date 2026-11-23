import React, { useCallback, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CollapsibleNavTree } from "../components/navigation/CollapsibleNavTree";
import type { NavNode } from "../components/navigation/types";
import { useCollapsibleNav } from "../components/navigation/useCollapsibleNav";
import { filterNavTree } from "../components/navigation/utils";
import { ROUTES } from "../navigation/routes";
import { AppearanceSettings } from "./settings/AppearanceSettings";
import { DirectorySettings } from "./settings/DirectorySettings";
import { PrivacySettings } from "./settings/PrivacySettings";
import { GeneralStartupSettings } from "./settings/general/GeneralStartupSettings";
import { GeneralAutomationSettings } from "./settings/general/GeneralAutomationSettings";
import { GeneralPromptsSettings } from "./settings/general/GeneralPromptsSettings";
import { AccountProfileSettings } from "./settings/account/AccountProfileSettings";
import { CloudDestinationsSettings } from "./settings/account/CloudDestinationsSettings";
import { SyncedCategoriesSettings } from "./settings/account/SyncedCategoriesSettings";
import { ZeroKnowledgeEncryptionSettings } from "./settings/account/ZeroKnowledgeEncryptionSettings";
import { AdvancedQueueSettings } from "./settings/advanced/AdvancedQueueSettings";
import { AdvancedMCPSettings } from "./settings/advanced/AdvancedMCPSettings";
import { AdvancedTroubleshootingSettings } from "./settings/advanced/AdvancedTroubleshootingSettings";
import {
  SETTINGS_NAV_NODES,
  SETTINGS_NAV_STORAGE_KEY,
} from "./settings/settingsNavigationConfig";

export function SettingsView() {
  const [searchQuery, setSearchQuery] = useState("");
  const { t } = useTranslation();

  const { expandedIds, setGroupExpanded } = useCollapsibleNav({
    nodes: SETTINGS_NAV_NODES,
    storageKey: SETTINGS_NAV_STORAGE_KEY,
  });

  const resolveLabel = useCallback(
    (node: NavNode): string => {
      if (node.type === "item" && node.label !== undefined) {
        return node.label;
      }
      return node.labelKey
        ? t(node.labelKey, node.defaultLabel)
        : node.defaultLabel;
    },
    [t],
  );

  const { nodes: filteredNodes, matchedGroupIds } = useMemo(
    () => filterNavTree(SETTINGS_NAV_NODES, searchQuery, resolveLabel),
    [searchQuery, resolveLabel],
  );

  const effectiveExpandedIds = useMemo(() => {
    if (!searchQuery.trim()) {
      return expandedIds;
    }
    return new Set([...expandedIds, ...matchedGroupIds]);
  }, [searchQuery, expandedIds, matchedGroupIds]);

  return (
    <div className="max-w-5xl mx-auto h-full flex flex-col">
      <div className="mb-6">
        <h1 className="text-3xl font-display text-eso-light mb-2">
          {t("settings.title")}
        </h1>
        <p className="text-eso-stone">{t("settings.subtitle")}</p>
      </div>

      <div className="flex-1 flex gap-8 min-h-0">
        {/* Left Sidebar Navigation */}
        <div className="w-64 flex-shrink-0 flex flex-col space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-eso-stone" />
            <input
              type="text"
              placeholder={t("settings.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-eso-navy/50 border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-eso-light text-sm focus:outline-none focus:border-eso-gold/50 transition-colors"
            />
          </div>

          <nav
            aria-label={t("settings.title")}
            className="space-y-1 overflow-y-auto pr-2 pb-8"
          >
            {filteredNodes.length === 0 ? (
              <div className="text-eso-stone text-sm px-3 py-2">
                {t("settings.noSettingsFound")}
              </div>
            ) : (
              <CollapsibleNavTree
                nodes={filteredNodes}
                expandedIds={effectiveExpandedIds}
                onToggleGroup={setGroupExpanded}
                variant="settings"
                scrollContainerId="settings-scroll-container"
              />
            )}
          </nav>
        </div>

        {/* Main Content Area */}
        <div
          id="settings-scroll-container"
          className="flex-1 min-w-0 overflow-y-auto pb-8 pr-4"
        >
          <Routes>
            <Route
              index
              element={<Navigate to={ROUTES.SETTINGS_GENERAL_STARTUP} replace />}
            />
            <Route
              path="general"
              element={<Navigate to={ROUTES.SETTINGS_GENERAL_STARTUP} replace />}
            />
            <Route
              path="general/startup"
              element={<GeneralStartupSettings />}
            />
            <Route
              path="general/automation"
              element={<GeneralAutomationSettings />}
            />
            <Route
              path="general/prompts"
              element={<GeneralPromptsSettings />}
            />
            <Route path="appearance" element={<AppearanceSettings />} />
            <Route path="directories" element={<DirectorySettings />} />
            <Route
              path="account"
              element={<Navigate to={ROUTES.SETTINGS_ACCOUNT_PROFILE} replace />}
            />
            <Route
              path="backups"
              element={
                <Navigate to={ROUTES.SETTINGS_ACCOUNT_DESTINATIONS} replace />
              }
            />
            <Route
              path="sync"
              element={
                <Navigate to={ROUTES.SETTINGS_ACCOUNT_DESTINATIONS} replace />
              }
            />
            <Route
              path="account/profile"
              element={<AccountProfileSettings />}
            />
            <Route
              path="account/destinations"
              element={<CloudDestinationsSettings />}
            />
            <Route
              path="account/categories"
              element={<SyncedCategoriesSettings />}
            />
            <Route
              path="account/encryption"
              element={<ZeroKnowledgeEncryptionSettings />}
            />
            <Route path="privacy" element={<PrivacySettings />} />
            <Route
              path="advanced"
              element={<Navigate to={ROUTES.SETTINGS_ADVANCED_QUEUE} replace />}
            />
            <Route path="advanced/queue" element={<AdvancedQueueSettings />} />
            <Route path="advanced/mcp" element={<AdvancedMCPSettings />} />
            <Route
              path="advanced/troubleshooting"
              element={<AdvancedTroubleshootingSettings />}
            />
            <Route
              path="*"
              element={<Navigate to={ROUTES.SETTINGS_GENERAL_STARTUP} replace />}
            />
          </Routes>
        </div>
      </div>
    </div>
  );
}
