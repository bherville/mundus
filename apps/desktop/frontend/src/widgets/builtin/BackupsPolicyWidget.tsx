import React from "react";
import { ShieldCheck, HardDrive, Plus } from "lucide-react";
import { useBackupStore } from "../../stores/backupStore";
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
  const { backups, createBackup, isOperating } = useBackupStore();

  const totalBytes = backups.reduce((acc, b) => acc + (b.size || 0), 0);

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Storage & Retention
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light">
              {formatBytes(totalBytes)}
            </span>
            <span className="text-xs text-eso-stone">used across snapshots</span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <HardDrive className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Automatic Backups:</span>
          <span className="text-emerald-400 font-medium">Enabled on upgrade</span>
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => createBackup()}
            disabled={isOperating}
            className="w-full py-1.5 px-3 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Snapshot</span>
          </button>
        </div>
      </div>
    </div>
  );
};
