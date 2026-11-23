import React, { useEffect, useState } from "react";
import { useBackupStore } from "../stores/backupStore";
import {
  Plus,
  RefreshCw,
  FolderOpen,
  ExternalLink,
  SlidersHorizontal,
  HelpCircle,
  AlertTriangle,
  Lock,
  CloudDownload,
  CloudUpload,
  Settings,
  Key,
  ShieldAlert,
} from "lucide-react";
import { useSettingsStore } from "../stores/settingsStore";
import { HelpButton } from "../components/help/HelpButton";
import { WidgetGrid } from "../widgets/WidgetGrid";
import { WidgetCustomizer } from "../widgets/WidgetCustomizer";
import { useWidgetStore } from "../widgets/useWidgetStore";
import { useOnboardingStore } from "../onboarding/useOnboardingStore";
import { AppContextMenu } from "../components/ContextMenu";
import { PrivacyGate } from "../privacy/PrivacyGate";
import { useTranslation } from "react-i18next";
import {
  getEffectiveDestinations,
  getProviderMeta,
} from "../utils/cloudDestinations";

export function BackupsView() {
  const { t } = useTranslation();
  const {
    syncStatus,
    destinations: storeDestinations,
    isLoading,
    isOperating,
    isSyncing,
    fetchBackups,
    fetchSyncStatus,
    fetchDestinations,
    syncNow,
    openCreateBackupModal,
    openBackupFolder,
    unlockEncryption,
  } = useBackupStore();
  const { config } = useSettingsStore();
  const { customizingSurfaces, setCustomizing } = useWidgetStore();

  const [unlockSecret, setUnlockSecret] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  const isCustomizeOpen = !!customizingSurfaces["backups"];

  const effectiveDestinations = getEffectiveDestinations(
    config,
    storeDestinations,
  );
  const enabledDestinations = effectiveDestinations.filter(
    (d) => d.enabled !== false,
  );
  const hasAnyCloud = enabledDestinations.length > 0;
  const hasAnySyncCloud = enabledDestinations.some(
    (d) => d.sync_enabled !== false,
  );
  const primaryProvider =
    enabledDestinations.length === 1
      ? enabledDestinations[0].provider
      : enabledDestinations.length > 1
        ? "multi"
        : "local";

  let folderButtonText = "Open Folder";
  let FolderIcon = FolderOpen;
  if (enabledDestinations.length === 1) {
    const p = enabledDestinations[0].provider;
    folderButtonText = `Open ${getProviderMeta(p).shortLabel}`;
    FolderIcon = ExternalLink;
  } else if (enabledDestinations.length > 1) {
    folderButtonText = "Open Primary Storage";
    FolderIcon = ExternalLink;
  }

  useEffect(() => {
    void fetchBackups();
    void fetchSyncStatus();
    void fetchDestinations?.();
  }, [fetchBackups, fetchSyncStatus, fetchDestinations]);

  const handleStartTour = () => {
    useOnboardingStore.getState().triggerFlow("backups_tour");
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockSecret.trim()) return;
    setIsUnlocking(true);
    try {
      await unlockEncryption(unlockSecret.trim());
      setUnlockSecret("");
    } catch {
      // store handles toast/error
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <>
      <AppContextMenu
        getSections={() => [
        {
          id: "backups-view-actions",
          items: [
            ...(hasAnySyncCloud
              ? [
                  {
                    id: "backups-sync-now",
                    label: "Sync Now",
                    icon: RefreshCw,
                    disabled: isSyncing || isOperating,
                    onSelect: () => {
                      void syncNow("auto");
                    },
                  },
                ]
              : []),
            {
              id: "backups-create",
              label: "Create Backup...",
              icon: Plus,
              disabled: isOperating,
              onSelect: () => openCreateBackupModal(),
            },
            {
              id: "backups-refresh",
              label: "Refresh Version History",
              icon: RefreshCw,
              disabled: isLoading || isOperating,
              onSelect: () => {
                void fetchBackups();
                void fetchSyncStatus();
              },
            },
            {
              id: "backups-open-folder",
              label: folderButtonText,
              icon: FolderIcon,
              onSelect: () => {
                void openBackupFolder();
              },
            },
          ],
        },
      ]}
    >
      <div className="space-y-6 h-full flex flex-col w-full max-w-[1600px] mx-auto select-none">
        <div
          data-tour="backups-header"
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <h1 className="text-3xl font-display text-eso-light mb-1 flex items-center gap-2">
              <span>{t("backups.title", "Cloud Sync & Version History")}</span>
              <HelpButton topicId="backups-and-cloud#cloud-sync" />
            </h1>
            <p className="text-eso-stone text-sm">
              {t(
                "backups.subtitle",
                "Automatically synchronize your addons, SavedVariables, profiles, and backups across machines.",
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleStartTour}
              className="flex items-center gap-1.5 px-3 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-stone hover:text-eso-light text-xs font-semibold transition-colors cursor-pointer"
              title="Take a quick tour of Cloud Sync controls"
            >
              <HelpCircle className="w-4 h-4 text-eso-gold" />
              <span>Tour</span>
            </button>
            <button
              type="button"
              data-tour="backups-customize"
              onClick={() => setCustomizing("backups", !isCustomizeOpen)}
              className={`flex items-center gap-1.5 px-3 py-2 border rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isCustomizeOpen
                  ? "bg-eso-gold text-eso-navy border-eso-gold shadow-sm"
                  : "bg-eso-charcoal hover:bg-eso-charcoal-light border-eso-charcoal text-eso-light"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Customize</span>
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.hash = "#/settings/account";
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light text-xs font-medium transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 text-eso-gold" />
              <span>Account &amp; Sync</span>
            </button>
            <button
              onClick={() => {
                void fetchBackups();
                void fetchSyncStatus();
              }}
              disabled={isLoading || isOperating}
              title="Refresh Version History"
              className="p-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              onClick={() => void openBackupFolder()}
              className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light text-xs font-medium transition-colors cursor-pointer"
            >
              <FolderIcon className="w-4 h-4 text-eso-gold" />
              <span>{folderButtonText}</span>
            </button>
            <button
              data-tour="backups-create"
              onClick={() => openCreateBackupModal()}
              disabled={isOperating}
              className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isOperating ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 text-eso-gold" />
              )}
              <span>Create Backup</span>
            </button>
            {hasAnySyncCloud && (
              <PrivacyGate service="cloud_backups">
                <button
                  onClick={() => void syncNow("auto")}
                  disabled={
                    isSyncing ||
                    isOperating ||
                    syncStatus?.state === "encrypted_locked"
                  }
                  className="flex items-center gap-2 px-4 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`}
                  />
                  <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
                </button>
              </PrivacyGate>
            )}
          </div>
        </div>

        {/* Privacy Opt-Out Notice for Cloud Sync */}
        {hasAnyCloud && (
          <PrivacyGate
            service="cloud_backups"
            fallback={
              <div className="p-4 rounded-xl bg-eso-charcoal/40 border border-eso-charcoal-light flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-eso-light">
                      Remote Cloud Sync is Paused by Privacy Settings
                    </h3>
                    <p className="text-xs text-eso-stone mt-0.5">
                      You have opted out of outbound Cloud Sync network
                      transfers. Local backups remain active; enable
                      &ldquo;Cloud Sync &amp; Backups&rdquo; in Privacy Settings
                      to resume syncing with{" "}
                      {primaryProvider === "multi"
                        ? "your configured cloud destinations"
                        : getProviderMeta(primaryProvider).label}
                      .
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = "#/settings/privacy";
                  }}
                  className="px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-gold text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  Open Privacy Settings
                </button>
              </div>
            }
          >
            <></>
          </PrivacyGate>
        )}

        {/* Encrypted Vault Locked Banner */}
        {syncStatus?.state === "encrypted_locked" && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-red-200">
                  Zero-Knowledge Cloud Vault Locked
                </h3>
                <p className="text-xs text-red-200/80 mt-0.5">
                  Your remote cloud sync archive is encrypted. Enter your
                  Encryption Passphrase or Mundus Recovery Key (
                  <code>mundus-key-v1:...</code>) to unlock this device.
                </p>
              </div>
            </div>
            <form
              onSubmit={handleUnlockSubmit}
              className="flex flex-wrap items-center gap-2 shrink-0"
            >
              <input
                type="password"
                value={unlockSecret}
                onChange={(e) => setUnlockSecret(e.target.value)}
                placeholder="Passphrase or mundus-key-v1:..."
                className="w-64 bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
              />
              <button
                type="submit"
                disabled={isUnlocking || !unlockSecret.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Key className="w-3.5 h-3.5" />
                <span>{isUnlocking ? "Unlocking..." : "Unlock Vault"}</span>
              </button>
            </form>
          </div>
        )}

        {/* Conflict Resolution Banner */}
        {syncStatus?.state === "conflict" && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-amber-200">
                  Cloud Sync Conflict Detected
                </h3>
                <p className="text-xs text-amber-200/80 mt-0.5">
                  Both this machine and cloud backup{" "}
                  {syncStatus.remote_revision
                    ? `Rev #${syncStatus.remote_revision}`
                    : ""}
                  {syncStatus.remote_device_name
                    ? ` (from ${syncStatus.remote_device_name})`
                    : ""}{" "}
                  have changed since your last sync. Pulling creates a local{" "}
                  <code>pre_sync_</code> safety backup automatically.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSyncing || isOperating}
                onClick={() => void syncNow("pull")}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                <span>Pull Cloud Version</span>
              </button>
              <button
                type="button"
                disabled={isSyncing || isOperating}
                onClick={() => void syncNow("push")}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5 text-eso-gold" />
                <span>Push Local Version</span>
              </button>
            </div>
          </div>
        )}

        {isCustomizeOpen && <WidgetCustomizer surface="backups" />}

        <div data-tour="backups-grid" className="flex-1">
          <WidgetGrid
            surface="backups"
            emptyStateTitle="All sync widgets are currently hidden"
            emptyStateDesc="You can customize and re-enable widgets at any time by clicking Customize above."
          />
        </div>
      </div>
      </AppContextMenu>
    </>
  );
}
