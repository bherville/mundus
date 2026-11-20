import React, { useState } from "react";
import { Copy, Database, Download, Trash2 } from "lucide-react";
import { useBackupStore } from "../../stores/backupStore";
import { ConfirmModal } from "../../components/ConfirmModal";
import { AppContextMenu } from "../../components/ContextMenu";
import { writeClipboardText } from "../../utils/clipboard";
import { toast } from "react-hot-toast";
import { WidgetRenderProps } from "../types";

function formatBytes(bytes: number, decimals = 2) {
  if (!+bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export const BackupsTableWidget: React.FC<WidgetRenderProps> = () => {
  const {
    backups,
    isLoading,
    isOperating,
    restoreBackup,
    deleteBackup,
  } = useBackupStore();

  const [showRestoreModal, setShowRestoreModal] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);

  if (backups.length === 0 && !isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-eso-stone p-12 bg-eso-navy/40 border border-eso-charcoal rounded-xl">
        <Database className="w-16 h-16 mb-4 opacity-50 text-eso-gold" />
        <h3 className="text-lg font-medium text-eso-light mb-1">
          No backups found
        </h3>
        <p className="text-sm text-center max-w-sm">
          Create a backup to safely store all your current addon configurations and data.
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
              <th className="px-6 py-4">Filename</th>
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
                        onSelect: () => setShowDeleteModal(b.filename),
                      },
                    ],
                  },
                ]}
              >
                <tr className="hover:bg-eso-charcoal/30 transition-colors">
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
                      className="p-2 text-eso-gold hover:bg-eso-gold/10 rounded transition-colors disabled:opacity-50 cursor-pointer"
                      title="Restore this backup"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setShowDeleteModal(b.filename)}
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
};
