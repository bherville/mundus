import React, { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { AlertTriangle, HardDrive, Lock, ShieldAlert, X } from "lucide-react";
import { useBackupStore } from "../../stores/backupStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { usePrivacyService } from "../../privacy/usePrivacyService";
import {
  getEffectiveDestinations,
  getProviderMeta,
} from "../../utils/cloudDestinations";
import { HelpButton } from "../help/HelpButton";

export function CreateBackupModal() {
  const {
    isCreateModalOpen,
    createModalDefaultName,
    closeCreateBackupModal,
    destinations: storeDestinations,
    syncStatus,
    isOperating,
    fetchDestinations,
    fetchSyncStatus,
    createBackupToDestinations,
    createBackup,
  } = useBackupStore();
  const { config } = useSettingsStore();
  const { isEnabled: cloudBackupsPrivacyEnabled } =
    usePrivacyService("cloud_backups");

  const [backupName, setBackupName] = useState("");
  const [selectedRemoteIds, setSelectedRemoteIds] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const enabledDestinations = useMemo(
    () =>
      getEffectiveDestinations(config, storeDestinations).filter(
        (d) => d.enabled !== false,
      ),
    [config, storeDestinations],
  );

  const isVaultLocked = syncStatus?.state === "encrypted_locked";
  const canUseRemotes = cloudBackupsPrivacyEnabled && !isVaultLocked;

  useEffect(() => {
    if (!isCreateModalOpen) return;
    setBackupName(createModalDefaultName || "");
    setSubmitError(null);
    setIsSubmitting(false);
    void fetchDestinations?.();
    void fetchSyncStatus?.();
  }, [
    isCreateModalOpen,
    createModalDefaultName,
    fetchDestinations,
    fetchSyncStatus,
  ]);

  useEffect(() => {
    if (!isCreateModalOpen) return;
    if (canUseRemotes) {
      setSelectedRemoteIds(enabledDestinations.map((d) => d.id));
    } else {
      setSelectedRemoteIds([]);
    }
  }, [isCreateModalOpen, canUseRemotes, enabledDestinations]);

  const toggleRemote = (id: string) => {
    if (!canUseRemotes) return;
    setSelectedRemoteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleConfirmCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isOperating) return;

    const trimmedName = backupName.trim();
    const targets = canUseRemotes
      ? ["local", ...selectedRemoteIds]
      : ["local"];

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      if (createBackupToDestinations) {
        await createBackupToDestinations(trimmedName, targets);
      } else {
        await createBackup(trimmedName);
      }
      closeCreateBackupModal();
    } catch (err: any) {
      setSubmitError(err?.message || String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={isCreateModalOpen}
      onClose={() => {
        if (!isSubmitting) closeCreateBackupModal();
      }}
      className="relative z-50"
    >
      <DialogBackdrop className="fixed inset-0 bg-black/75 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-md max-h-[90vh] flex flex-col bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-eso-charcoal flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <DialogTitle className="text-base font-display text-eso-light">
                Create Backup
              </DialogTitle>
              <HelpButton topicId="backups-and-cloud#creating-backups" />
            </div>
            <button
              type="button"
              onClick={closeCreateBackupModal}
              disabled={isSubmitting}
              className="p-1 text-eso-stone hover:text-eso-light rounded cursor-pointer disabled:opacity-50"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={handleConfirmCreate}
            className="p-5 space-y-4 overflow-y-auto min-h-0 flex-1"
          >
            <div>
              <label
                htmlFor="create-backup-name"
                className="block text-xs font-medium text-eso-stone mb-1"
              >
                Backup Name (Optional)
              </label>
              <input
                id="create-backup-name"
                type="text"
                value={backupName}
                onChange={(e) => setBackupName(e.target.value)}
                placeholder="Auto-generated timestamped filename"
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-eso-stone">
                  Storage Locations
                </span>
                {enabledDestinations.length > 0 && canUseRemotes && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedRemoteIds(
                          enabledDestinations.map((d) => d.id),
                        )
                      }
                      className="text-eso-gold hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRemoteIds([])}
                      className="text-eso-stone hover:text-eso-light hover:underline cursor-pointer"
                    >
                      Local Only
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal text-xs text-eso-light opacity-90">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={true}
                      disabled={true}
                      readOnly
                      className="accent-eso-gold"
                    />
                    <HardDrive className="w-3.5 h-3.5 text-eso-stone" />
                    <span className="font-medium">Local Storage</span>
                  </span>
                  <span className="text-[10px] text-eso-stone uppercase">
                    Always included
                  </span>
                </label>

                {enabledDestinations.map((dest) => {
                  const meta = getProviderMeta(dest.provider);
                  const checked =
                    canUseRemotes && selectedRemoteIds.includes(dest.id);
                  return (
                    <label
                      key={dest.id}
                      className={`flex items-center justify-between p-2.5 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal text-xs text-eso-light ${
                        canUseRemotes
                          ? "cursor-pointer"
                          : "opacity-50 cursor-not-allowed"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canUseRemotes}
                          onChange={() => toggleRemote(dest.id)}
                          className="accent-eso-gold"
                        />
                        <span className="font-medium truncate">
                          {dest.name || meta.label}
                        </span>
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                    </label>
                  );
                })}
              </div>

              {enabledDestinations.length === 0 && (
                <p className="text-[11px] text-eso-stone">
                  This backup will be saved to Local Storage. Configure cloud
                  destinations in Account &amp; Sync settings to also back up
                  remotely.
                </p>
              )}

              {enabledDestinations.length > 0 && !cloudBackupsPrivacyEnabled && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-[11px] text-amber-200">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Remote uploads are disabled by Privacy Settings (Cloud Sync
                    &amp; Backups). Your backup will be saved locally only.
                  </span>
                </div>
              )}

              {enabledDestinations.length > 0 &&
                cloudBackupsPrivacyEnabled &&
                isVaultLocked && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-[11px] text-red-200">
                    <Lock className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    <span>
                      Your Zero-Knowledge Cloud Vault is locked. Unlock the
                      vault to upload backups to remote destinations, or create
                      a local-only backup now.
                    </span>
                  </div>
                )}
            </div>

            {submitError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-eso-charcoal">
              <button
                type="button"
                onClick={closeCreateBackupModal}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 rounded-lg bg-eso-charcoal text-eso-stone hover:text-eso-light text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isOperating}
                className="px-4 py-1.5 rounded-lg bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Creating..." : "Create Backup"}
              </button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
