import React from "react";
import { HardDrive, Plus } from "lucide-react";
import { useBackupStore } from "../../stores/backupStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { WidgetRenderProps } from "../types";

function formatBytes(bytes: number, decimals = 1) {
  if (!+bytes) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export const BackupsPolicyWidget: React.FC<WidgetRenderProps> = () => {
  const { config } = useSettingsStore();
  const { backups, createBackup, isOperating } = useBackupStore();

  const totalBytes = backups.reduce((acc, b) => acc + (b.size || 0), 0);
  const autoSyncEnabled = config?.auto_sync_enabled ?? true;
  const retentionCount = config?.sync_retention_count || 15;

  const categories = [
    {
      label: "SavedVariables",
      enabled: config?.backup_include_saved_variables ?? true,
    },
    {
      label: "Addons",
      enabled: config?.backup_include_addon_list ?? true,
    },
    {
      label: "Profiles",
      enabled: config?.backup_include_profiles ?? true,
    },
    {
      label: "Preferences",
      enabled: config?.backup_include_preferences ?? true,
    },
    {
      label: "Identity",
      enabled: config?.backup_include_social_identity ?? false,
    },
  ];

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Storage &amp; Retention
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light">
              {formatBytes(totalBytes)}
            </span>
            <span className="text-xs text-eso-stone">
              used across {backups.length} snapshots (max {retentionCount})
            </span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <HardDrive className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Automatic Cloud Sync:</span>
          <span
            className={
              autoSyncEnabled
                ? "text-emerald-400 font-medium"
                : "text-eso-stone font-medium"
            }
          >
            {autoSyncEnabled ? "Enabled (Launch & Changes)" : "Manual Only"}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <span
              key={cat.label}
              className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                cat.enabled
                  ? "bg-eso-gold/10 text-eso-gold border-eso-gold/30"
                  : "bg-eso-charcoal/40 text-eso-stone/70 border-eso-charcoal"
              }`}
            >
              {cat.label}
            </span>
          ))}
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => void createBackup()}
            disabled={isOperating}
            className="w-full py-1.5 px-3 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Local Checkpoint</span>
          </button>
        </div>
      </div>
    </div>
  );
};
