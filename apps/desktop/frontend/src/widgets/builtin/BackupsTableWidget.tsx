import React, { useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import {
  Copy,
  Database,
  Download,
  Trash2,
  Lock,
  Cloud,
  CloudUpload,
  HardDrive,
  X,
} from "lucide-react";
import { useBackupStore } from "../../stores/backupStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { ConfirmModal } from "../../components/ConfirmModal";
import { AppContextMenu } from "../../components/ContextMenu";
import { writeClipboardText } from "../../utils/clipboard";
import { toast } from "react-hot-toast";
import { WidgetRenderProps } from "../types";
import {
  getEffectiveDestinations,
  getProviderMeta,
} from "../../utils/cloudDestinations";
import { backup } from "../../../wailsjs/go/models";

function formatBytes(bytes: number, decimals = 2) {
  if (!+bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function LocationBadge({
  location,
  providers,
}: {
  location?: string;
  providers?: string[];
}) {
  const remoteLabels = (providers || [])
    .filter((p) => p && p !== "local")
    .map((p) => getProviderMeta(p).label);
  const remoteSuffix =
    remoteLabels.length > 0 ? ` (${remoteLabels.join(", ")})` : "";

  switch (location) {
    case "both":
    case "synced":
      return (
        <span
          title={`Stored locally and in cloud${remoteSuffix}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
        >
          <HardDrive className="w-3 h-3" />
          <Cloud className="w-3 h-3" />
          <span>Local &amp; Cloud</span>
        </span>
      );
    case "cloud":
      return (
        <span
          title={`Stored in cloud only${remoteSuffix}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-300 border border-blue-500/30"
        >
          <Cloud className="w-3 h-3" />
          <span>Cloud</span>
        </span>
      );
    default:
      return (
        <span
          title="Stored locally on this PC"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-eso-charcoal/60 text-eso-stone border border-eso-charcoal"
        >
          <HardDrive className="w-3 h-3" />
          <span>Local</span>
        </span>
      );
  }
}

export const BackupsTableWidget: React.FC<WidgetRenderProps> = () => {
  const { config } = useSettingsStore();
  const {
    backups,
    destinations: storeDestinations,
    isLoading,
    isOperating,
    restoreBackup,
    deleteBackup,
    deleteBackupFromDestinations,
    uploadBackupToDestinations,
  } = useBackupStore();

  const [showRestoreModal, setShowRestoreModal] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<backup.BackupMeta | null>(
    null,
  );
  const [deleteSelectedDests, setDeleteSelectedDests] = useState<string[]>([]);
  const [uploadTarget, setUploadTarget] = useState<backup.BackupMeta | null>(
    null,
  );
  const [uploadSelectedDests, setUploadSelectedDests] = useState<string[]>([]);

  const enabledDestinations = getEffectiveDestinations(
    config,
    storeDestinations,
  ).filter((d) => d.enabled !== false);

  const openDeleteModal = (b: backup.BackupMeta) => {
    setDeleteTarget(b);
    const existing =
      b.destinations && b.destinations.length > 0
        ? b.destinations
        : ["local", ...enabledDestinations.map((d) => d.id)];
    setDeleteSelectedDests(existing);
  };

  const openUploadModal = (b: backup.BackupMeta) => {
    setUploadTarget(b);
    const missingRemotes = enabledDestinations
      .filter((d) => !(b.destinations || []).includes(d.id))
      .map((d) => d.id);
    setUploadSelectedDests(
      missingRemotes.length > 0
        ? missingRemotes
        : enabledDestinations.map((d) => d.id),
    );
  };

  if (backups.length === 0 && !isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-eso-stone p-12 bg-eso-navy/40 border border-eso-charcoal rounded-xl">
        <Database className="w-16 h-16 mb-4 opacity-50 text-eso-gold" />
        <h3 className="text-lg font-medium text-eso-light mb-1">
          No backups found
        </h3>
        <p className="text-sm text-center max-w-sm">
          Sync with the cloud or create a backup to build rolling version
          history for your addons, profiles, and SavedVariables.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-eso-navy/40 border border-eso-charcoal rounded-xl overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-eso-charcoal text-eso-stone text-xs uppercase font-semibold border-b border-eso-charcoal">
            <tr>
              <th className="px-6 py-4">Backup</th>
              <th className="px-6 py-4">Location</th>
              <th className="px-6 py-4">Date</th>
              <th className="px-6 py-4">Size</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-eso-charcoal">
            {backups.map((b) => (
              <AppContextMenu
                key={b.filename}
                sections={[
                  {
                    id: "backup-row-actions",
                    items: [
                      {
                        id: "backup-restore",
                        label: "Restore Backup...",
                        icon: Download,
                        disabled: isOperating,
                        onSelect: () => setShowRestoreModal(b.filename),
                      },
                      ...(enabledDestinations.length > 0
                        ? [
                            {
                              id: "backup-upload",
                              label: "Upload to Destination...",
                              icon: CloudUpload,
                              disabled: isOperating,
                              onSelect: () => openUploadModal(b),
                            },
                          ]
                        : []),
                      {
                        id: "backup-copy-name",
                        label: "Copy Backup Filename",
                        icon: Copy,
                        onSelect: async () => {
                          const ok = await writeClipboardText(b.filename);
                          if (ok) {
                            toast.success(`Copied "${b.filename}"`);
                          }
                        },
                      },
                    ],
                  },
                  {
                    id: "backup-row-danger",
                    items: [
                      {
                        id: "backup-delete",
                        label: "Delete Backup...",
                        icon: Trash2,
                        danger: true,
                        disabled: isOperating,
                        onSelect: () => openDeleteModal(b),
                      },
                    ],
                  },
                ]}
              >
                <tr className="hover:bg-eso-charcoal/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-mono text-sm text-eso-light flex items-center gap-2">
                      <span>{b.filename}</span>
                      {b.encrypted && (
                        <span
                          title="Encrypted with Zero-Knowledge AES-256-GCM"
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-sans font-semibold"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>Encrypted</span>
                        </span>
                      )}
                    </div>
                    {(b.device_name ||
                      b.revision ||
                      (b.included_sections &&
                        b.included_sections.length > 0)) && (
                      <div className="text-[11px] text-eso-stone mt-1 flex flex-wrap items-center gap-2">
                        {b.revision ? <span>Rev #{b.revision}</span> : null}
                        {b.device_name ? (
                          <span>Device: {b.device_name}</span>
                        ) : null}
                        {b.included_sections &&
                        b.included_sections.length > 0 ? (
                          <span>
                            Sections: {b.included_sections.join(", ")}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <LocationBadge
                        location={b.location}
                        providers={b.providers}
                      />
                      {(b.providers || [])
                        .filter((prov) => prov !== "local")
                        .map((prov) => {
                          const meta = getProviderMeta(prov);
                          return (
                            <span
                              key={prov}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}
                            >
                              {meta.shortLabel}
                            </span>
                          );
                        })}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-eso-stone">
                    {new Date(b.created_at as any).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-sm text-eso-stone">
                    {formatBytes(b.size)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {enabledDestinations.length > 0 && (
                        <button
                          onClick={() => openUploadModal(b)}
                          disabled={isOperating}
                          className="p-2 text-sky-300 hover:bg-sky-500/10 rounded transition-colors disabled:opacity-50 cursor-pointer"
                          title="Upload to cloud destination"
                        >
                          <CloudUpload className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => setShowRestoreModal(b.filename)}
                        disabled={isOperating}
                        className="p-2 text-eso-gold hover:bg-eso-gold/10 rounded transition-colors disabled:opacity-50 cursor-pointer"
                        title="Restore this backup"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openDeleteModal(b)}
                        disabled={isOperating}
                        className="p-2 text-red-400 hover:bg-red-400/10 rounded transition-colors disabled:opacity-50 cursor-pointer"
                        title="Delete this backup"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              </AppContextMenu>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        isOpen={!!showRestoreModal}
        title="Restore Backup"
        message={
          <>
            <p className="mb-2">
              Are you sure you want to restore{" "}
              <strong>{showRestoreModal}</strong>?
            </p>
            <p className="text-red-400 font-medium">
              Warning: This will overwrite your local ESO data covered by this
              backup (such as SavedVariables, loadout profiles, or preferences)
              and re-queue any missing addons included in the backup manifest.
            </p>
          </>
        }
        confirmText="Restore"
        isDestructive={true}
        onConfirm={async () => {
          if (showRestoreModal) await restoreBackup(showRestoreModal);
          setShowRestoreModal(null);
        }}
        onCancel={() => setShowRestoreModal(null)}
      />

      {/* Delete Backup Modal with optional per-destination selection */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        className="relative z-50"
      >
        <DialogBackdrop className="fixed inset-0 bg-black/75 backdrop-blur-sm" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="w-full max-w-md bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-eso-charcoal flex items-center justify-between">
              <DialogTitle className="text-base font-display text-eso-light">
                Delete Backup
              </DialogTitle>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1 text-eso-stone hover:text-eso-light rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-eso-stone">
                Delete{" "}
                <strong className="text-eso-light font-mono">
                  {deleteTarget?.filename}
                </strong>{" "}
                from the selected destinations:
              </p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(deleteTarget?.destinations &&
                deleteTarget.destinations.length > 0
                  ? deleteTarget.destinations
                  : ["local", ...enabledDestinations.map((d) => d.id)]
                ).map((destId) => {
                  const destObj = enabledDestinations.find(
                    (d) => d.id === destId,
                  );
                  const label =
                    destId === "local"
                      ? "Local Storage"
                      : destObj?.name || destId;
                  return (
                    <label
                      key={destId}
                      className="flex items-center gap-2 p-2 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal text-xs text-eso-light cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={deleteSelectedDests.includes(destId)}
                        onChange={() =>
                          setDeleteSelectedDests((prev) =>
                            prev.includes(destId)
                              ? prev.filter((x) => x !== destId)
                              : [...prev, destId],
                          )
                        }
                        className="accent-red-500"
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-eso-charcoal">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-3.5 py-1.5 rounded-lg bg-eso-charcoal text-eso-stone hover:text-eso-light text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteSelectedDests.length === 0 || isOperating}
                  onClick={async () => {
                    if (deleteTarget) {
                      if (deleteBackupFromDestinations) {
                        await deleteBackupFromDestinations(
                          deleteTarget.filename,
                          deleteSelectedDests,
                        );
                      } else {
                        await deleteBackup(deleteTarget.filename);
                      }
                    }
                    setDeleteTarget(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </DialogPanel>
        </div>
      </Dialog>

      {/* Upload Existing Backup to Destinations Modal */}
      <Dialog
        open={!!uploadTarget}
        onClose={() => setUploadTarget(null)}
        className="relative z-50"
      >
        <DialogBackdrop className="fixed inset-0 bg-black/75 backdrop-blur-sm" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="w-full max-w-md bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-eso-charcoal flex items-center justify-between">
              <DialogTitle className="text-base font-display text-eso-light">
                Upload Backup to Destinations
              </DialogTitle>
              <button
                type="button"
                onClick={() => setUploadTarget(null)}
                className="p-1 text-eso-stone hover:text-eso-light rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-eso-stone">
                Push{" "}
                <strong className="text-eso-light font-mono">
                  {uploadTarget?.filename}
                </strong>{" "}
                to additional cloud destinations:
              </p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {enabledDestinations.map((dest) => {
                  const meta = getProviderMeta(dest.provider);
                  return (
                    <label
                      key={dest.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal text-xs text-eso-light cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={uploadSelectedDests.includes(dest.id)}
                          onChange={() =>
                            setUploadSelectedDests((prev) =>
                              prev.includes(dest.id)
                                ? prev.filter((x) => x !== dest.id)
                                : [...prev, dest.id],
                            )
                          }
                          className="accent-eso-gold"
                        />
                        <span>{dest.name || meta.label}</span>
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-eso-charcoal">
                <button
                  type="button"
                  onClick={() => setUploadTarget(null)}
                  className="px-3.5 py-1.5 rounded-lg bg-eso-charcoal text-eso-stone hover:text-eso-light text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={uploadSelectedDests.length === 0 || isOperating}
                  onClick={async () => {
                    if (uploadTarget && uploadBackupToDestinations) {
                      await uploadBackupToDestinations(
                        uploadTarget.filename,
                        uploadSelectedDests,
                      );
                    }
                    setUploadTarget(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  Upload Backup
                </button>
              </div>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </div>
  );
};
