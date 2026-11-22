import React from "react";
import {
  Cloud,
  FolderOpen,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Settings,
} from "lucide-react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useBackupStore } from "../../stores/backupStore";
import { PrivacyGate } from "../../privacy/PrivacyGate";
import { WidgetRenderProps } from "../types";
import {
  getEffectiveDestinations,
  getProviderMeta,
} from "../../utils/cloudDestinations";

function formatSyncState(state?: string) {
  switch (state) {
    case "synced":
      return {
        label: "Synced",
        color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
      };
    case "ahead":
    case "local_ahead":
      return {
        label: "Local Ahead",
        color: "text-blue-400 bg-blue-500/10 border-blue-500/30",
      };
    case "behind":
    case "cloud_ahead":
      return {
        label: "Cloud Update Available",
        color: "text-eso-gold bg-eso-gold/10 border-eso-gold/30",
      };
    case "conflict":
      return {
        label: "Conflict",
        color: "text-amber-300 bg-amber-500/10 border-amber-500/30",
      };
    case "encrypted_locked":
      return {
        label: "Vault Locked",
        color: "text-red-300 bg-red-500/10 border-red-500/30",
      };
    case "error":
      return {
        label: "Sync Error",
        color: "text-red-300 bg-red-500/10 border-red-500/30",
      };
    default:
      return {
        label: "Local Only",
        color: "text-eso-stone bg-eso-charcoal/50 border-eso-charcoal",
      };
  }
}

export const BackupsCloudWidget: React.FC<WidgetRenderProps> = () => {
  const { config } = useSettingsStore();
  const {
    syncStatus,
    destinations: storeDestinations,
    isSyncing,
    isOperating,
    syncNow,
    openBackupFolder,
    openDestinationLocation,
  } = useBackupStore();

  const effectiveDestinations = getEffectiveDestinations(
    config,
    storeDestinations,
  ).filter((d) => d.enabled !== false);

  let providerLabel = "Local Storage Only";
  let folderButtonText = "Open Folder";
  let FolderIcon = FolderOpen;

  if (effectiveDestinations.length === 1) {
    const meta = getProviderMeta(effectiveDestinations[0].provider);
    providerLabel = effectiveDestinations[0].name || meta.label;
    folderButtonText = `Open ${meta.shortLabel}`;
    FolderIcon = ExternalLink;
  } else if (effectiveDestinations.length > 1) {
    providerLabel = `${effectiveDestinations.length} Cloud Destinations`;
    folderButtonText = "Open Primary";
    FolderIcon = ExternalLink;
  }

  const stateBadge = formatSyncState(syncStatus?.state);
  const lastSyncedRaw =
    syncStatus?.last_synced_at || syncStatus?.remote_updated_at;
  const lastSyncedTime = lastSyncedRaw
    ? new Date(lastSyncedRaw).toLocaleString()
    : "Never";
  const displayRevision =
    syncStatus?.local_revision || syncStatus?.remote_revision || 0;

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Cloud Sync Provider
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold text-eso-light">
              {providerLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${stateBadge.color}`}
            >
              {syncStatus?.state === "synced" ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : syncStatus?.state === "conflict" ? (
                <AlertTriangle className="w-3 h-3" />
              ) : syncStatus?.state === "encrypted_locked" ? (
                <Lock className="w-3 h-3" />
              ) : null}
              <span>{stateBadge.label}</span>
            </span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold shrink-0">
          <Cloud className="w-5 h-5" />
        </div>
      </div>

      {syncStatus?.destinations && syncStatus.destinations.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {syncStatus.destinations.map((ds) => {
            const meta = getProviderMeta(ds.provider);
            const st = formatSyncState(ds.state);
            return (
              <button
                key={ds.destination_id}
                type="button"
                onClick={() => void openDestinationLocation(ds.destination_id)}
                title={ds.error || `${ds.destination_name}: ${st.label}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer hover:opacity-80 ${st.color}`}
              >
                <span>{ds.destination_name || meta.shortLabel}</span>
                <span>·</span>
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Encryption:</span>
          {config?.backup_encryption_enabled ? (
            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Zero-Knowledge AES-256
            </span>
          ) : (
            <span className="text-eso-stone/80">Standard (Unencrypted)</span>
          )}
        </div>
        <div className="flex justify-between items-center text-eso-stone">
          <span>Target Storage:</span>
          <span className="text-eso-light font-mono truncate max-w-[150px]">
            {effectiveDestinations.length > 1
              ? effectiveDestinations
                  .map((d) => getProviderMeta(d.provider).shortLabel)
                  .join(", ")
              : effectiveDestinations[0]?.prefix ||
                config?.cloud_backup_prefix ||
                "Default directory"}
          </span>
        </div>
        <div className="flex justify-between items-center text-eso-stone">
          <span>Last Synced:</span>
          <span className="text-eso-light truncate max-w-[160px]">
            {lastSyncedTime}
            {displayRevision ? ` (Rev #${displayRevision})` : ""}
          </span>
        </div>

        <div className="pt-1 flex items-center gap-2">
          {effectiveDestinations.some((d) => d.sync_enabled !== false) && (
            <PrivacyGate service="cloud_backups">
              <button
                type="button"
                onClick={() => void syncNow("auto")}
                disabled={
                  isSyncing ||
                  isOperating ||
                  syncStatus?.state === "encrypted_locked"
                }
                className="flex-1 py-1.5 px-3 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
                />
                <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
              </button>
            </PrivacyGate>
          )}
          <button
            type="button"
            onClick={() => void openBackupFolder()}
            className="flex-1 py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FolderIcon className="w-3.5 h-3.5 text-eso-gold" />
            <span>{folderButtonText}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/settings/account";
            }}
            title="Configure Account & Sync"
            className="p-1.5 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-stone hover:text-eso-light rounded transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
