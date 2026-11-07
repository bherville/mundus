import React, { useEffect, useState } from "react";
import { useBackupStore } from "../stores/backupStore";
import {
  Database,
  Plus,
  RefreshCw,
  Trash2,
  Download,
  FolderOpen,
  ExternalLink,
} from "lucide-react";
import { useSettingsStore } from "../stores/settingsStore";
import { ConfirmModal } from "../components/ConfirmModal";
import { HelpButton } from "../components/help/HelpButton";

function formatBytes(bytes: number, decimals = 2) {
  if (!+bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function BackupsView() {
  const {
    backups,
    isLoading,
    isOperating,
    fetchBackups,
    createBackup,
    restoreBackup,
    deleteBackup,
    openBackupFolder,
  } = useBackupStore();
  const { config } = useSettingsStore();
  const [showRestoreModal, setShowRestoreModal] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);

  const cloudProvider = config?.cloud_provider || "";
  let folderButtonText = "Open Folder";
  let FolderIcon = FolderOpen;

  if (cloudProvider === "gdrive") {
    folderButtonText = "Open Google Drive";
    FolderIcon = ExternalLink;
  } else if (cloudProvider === "s3") {
    folderButtonText = "Open AWS Console";
    FolderIcon = ExternalLink;
  }

  useEffect(() => {
    fetchBackups();
  }, [fetchBackups]);

  return (
    <div className="space-y-6 h-full flex flex-col w-full max-w-[1600px] mx-auto">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-display text-eso-light mb-2 flex items-center gap-2">
            <span>Data Management</span>
            <HelpButton topicId="backups-and-cloud#creating-and-restoring" />
          </h1>
          <p className="text-eso-stone">
            Backup and restore your ESO SavedVariables (Addon settings & data).
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => fetchBackups()}
            disabled={isLoading || isOperating}
            className="p-2.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`}
            />
          </button>
          <button
            onClick={() => openBackupFolder()}
            className="flex items-center gap-2 px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors"
          >
            <FolderIcon className="w-5 h-5" />
            <span>{folderButtonText}</span>
          </button>
          <button
            onClick={() => createBackup()}
            disabled={isOperating}
            className="flex items-center gap-2 px-4 py-2.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg transition-colors disabled:opacity-50"
          >
            {isOperating ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <Plus className="w-5 h-5" />
            )}
            <span>Create Backup</span>
          </button>
        </div>
      </div>

      <div className="flex-1 bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden flex flex-col">
        {backups.length === 0 && !isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-eso-stone p-12">
            <Database className="w-16 h-16 mb-4 opacity-50 text-eso-gold" />
            <h3 className="text-lg font-medium text-eso-light mb-1">
              No backups found
            </h3>
            <p className="text-sm text-center max-w-sm">
              Create a backup to safely store all your current addon
              configurations and data.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-eso-charcoal text-eso-stone text-xs uppercase font-semibold border-b border-eso-charcoal">
                <tr>
                  <th className="px-6 py-4">Filename</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Size</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-eso-charcoal">
                {backups.map((b) => (
                  <tr
                    key={b.filename}
                    className="hover:bg-eso-charcoal/30 transition-colors"
                  >
                    <td className="px-6 py-4 font-mono text-sm text-eso-light">
                      {b.filename}
                    </td>
                    <td className="px-6 py-4 text-sm text-eso-stone">
                      {new Date(b.created_at as any).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-eso-stone">
                      {formatBytes(b.size)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setShowRestoreModal(b.filename)}
                          disabled={isOperating}
                          className="p-2 text-eso-gold hover:bg-eso-gold/10 rounded transition-colors disabled:opacity-50"
                          title="Restore this backup"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setShowDeleteModal(b.filename)}
                          disabled={isOperating}
                          className="p-2 text-red-400 hover:bg-red-400/10 rounded transition-colors disabled:opacity-50"
                          title="Delete this backup"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
              Warning: This will overwrite your current SavedVariables. All
              current addon settings and data will be replaced by the contents
              of this backup.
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

      <ConfirmModal
        isOpen={!!showDeleteModal}
        title="Delete Backup"
        message={`Are you sure you want to permanently delete the backup "${showDeleteModal}"?`}
        confirmText="Delete"
        isDestructive={true}
        onConfirm={async () => {
          if (showDeleteModal) await deleteBackup(showDeleteModal);
          setShowDeleteModal(null);
        }}
        onCancel={() => setShowDeleteModal(null)}
      />
    </div>
  );
}
