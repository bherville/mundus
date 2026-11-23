import React, { useEffect, useState } from "react";
import { Cloud, FolderOpen, Plus, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { store } from "../../../../wailsjs/go/models";
import { isPrivacyServiceEnabled } from "../../../privacy/registry";
import { useAccountStore } from "../../../stores/accountStore";
import { useSettingsStore } from "../../../stores/settingsStore";
import { useBackupStore } from "../../../stores/backupStore";
import { useCloudDestinationActions } from "../../../hooks/useCloudDestinationActions";
import { HelpButton } from "../../../components/help/HelpButton";
import { SettingToggleRow } from "../../../components/privacy/PrivacyControls";
import { CloudDestinationModal } from "../../../components/backups/CloudDestinationModal";
import { getEffectiveDestinations } from "../../../utils/cloudDestinations";
import { CloudDestinationCard } from "./CloudDestinationCard";

export function CloudDestinationsSettings() {
  const { t } = useTranslation();
  const { config, updateConfig, selectBackupDirectory } = useSettingsStore();
  const {
    session,
    isLoading: isAccountLoading,
    isSigningIn,
    linkingProvider,
    fetchStatus,
    linkProvider,
  } = useAccountStore();
  const {
    syncStatus,
    destinations: storeDestinations,
    isSyncing,
    fetchSyncStatus,
    fetchDestinations,
    testDestination,
    openDestinationLocation,
    syncNow,
    syncDestination,
  } = useBackupStore();

  const [isDestModalOpen, setIsDestModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<store.CloudDestination | null>(
    null,
  );

  useEffect(() => {
    if (
      config?.mundus_account_enabled !== false &&
      !session &&
      !isAccountLoading
    ) {
      void fetchStatus();
    }
    void fetchSyncStatus();
    void fetchDestinations?.();
  }, [config?.mundus_account_enabled]);

  const isAccountEnabled = isPrivacyServiceEnabled(config, "mundus_account");
  const {
    testingDestId,
    authingDestId,
    handleSaveDestination,
    handleToggleEnabled,
    handleToggleSyncEnabled,
    handleAuthenticateDestination,
    handleDisconnectDestination,
    handleTestDestination,
    handleRemoveDestination,
  } = useCloudDestinationActions({ isAccountEnabled });

  if (!config) return null;

  const effectiveDestinations = getEffectiveDestinations(
    config,
    storeDestinations,
  );
  const autoSyncEnabled = config.auto_sync_enabled !== false;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
            <Cloud className="w-5 h-5 text-eso-gold" />
            <span>
              {t("settings.nav.cloudDestinations", "Cloud Destinations")}
            </span>
          </h2>
          <p className="text-sm text-eso-stone mt-1">
            Link one or more remote cloud destinations (Google Drive, OneDrive,
            Dropbox, S3, or Azure Storage) to sync and back up simultaneously.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <HelpButton topicId="backups-and-cloud#cloud-destinations" />
          <button
            type="button"
            onClick={() => {
              setEditingDest(null);
              setIsDestModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Destination</span>
          </button>
        </div>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal space-y-4">
          <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-eso-light">
                Active Remote Destinations
              </div>
              <div className="text-[11px] text-eso-stone">
                {effectiveDestinations.length === 0
                  ? "Local Snapshots Only (no remote destinations configured)"
                  : `${effectiveDestinations.filter((d) => d.enabled).length} enabled · ${effectiveDestinations.filter((d) => d.enabled && d.sync_enabled).length} auto-syncing`}
              </div>
            </div>
            {effectiveDestinations.some(
              (d) => d.enabled && d.sync_enabled,
            ) && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => syncNow("auto")}
                className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 cursor-pointer shrink-0 disabled:opacity-50"
              >
                {isSyncing ? "Syncing..." : "Sync All"}
              </button>
            )}
          </div>

          <SettingToggleRow
            icon={RefreshCw}
            title="Automatic Multi-Machine Sync"
            description="Automatically pull newer revisions on launch and push updates when addons, profiles, or preferences change."
            checked={autoSyncEnabled}
            onChange={(val) => updateConfig({ auto_sync_enabled: val })}
          />

          {effectiveDestinations.length > 0 && (
            <div className="space-y-3 pt-1">
              {effectiveDestinations.map((dest) => {
                const destSync = syncStatus?.destinations?.find(
                  (ds) => ds.destination_id === dest.id,
                );
                return (
                  <CloudDestinationCard
                    key={dest.id}
                    destination={dest}
                    destSync={destSync}
                    session={session}
                    isAccountEnabled={isAccountEnabled}
                    isSigningIn={isSigningIn}
                    linkingProvider={linkingProvider}
                    isSyncing={isSyncing}
                    isTesting={testingDestId === dest.id}
                    isAuthing={authingDestId === dest.id}
                    onToggleEnabled={handleToggleEnabled}
                    onToggleSyncEnabled={handleToggleSyncEnabled}
                    onLinkProvider={(provider) => linkProvider(provider)}
                    onAuthenticate={handleAuthenticateDestination}
                    onDisconnect={handleDisconnectDestination}
                    onTest={handleTestDestination}
                    onSyncNow={(destId) => syncDestination(destId, "auto")}
                    onOpenLocation={(destId) => openDestinationLocation(destId)}
                    onEdit={(d) => {
                      setEditingDest(d);
                      setIsDestModalOpen(true);
                    }}
                    onRemove={handleRemoveDestination}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Local Cache Folder */}
        <div className="p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-eso-light">
            <FolderOpen className="w-4 h-4 text-eso-gold" />
            <span>Local Backup Cache Directory</span>
          </div>
          <div className="flex gap-3">
            <input
              type="text"
              readOnly
              value={config.backup_path || "Auto-detect (~/.mundus/backups)"}
              className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2 text-eso-light font-mono text-xs"
            />
            <button
              type="button"
              onClick={selectBackupDirectory}
              className="px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-white text-xs font-medium cursor-pointer"
            >
              Browse...
            </button>
          </div>
        </div>
      </div>

      <CloudDestinationModal
        isOpen={isDestModalOpen}
        initialDestination={editingDest}
        onClose={() => {
          setIsDestModalOpen(false);
          setEditingDest(null);
        }}
        onSave={handleSaveDestination}
        onTest={async (dest) => {
          await testDestination(dest);
        }}
      />
    </div>
  );
}
