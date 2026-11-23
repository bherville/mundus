import React from "react";
import { Database, Plus } from "lucide-react";
import { useBackupStore } from "../../stores/backupStore";
import { useSettingsStore } from "../../stores/settingsStore";
import {
  getEffectiveDestinations,
  getProviderMeta,
} from "../../utils/cloudDestinations";
import { WidgetRenderProps } from "../types";

export const DataProtectionWidget: React.FC<WidgetRenderProps> = () => {
  const { backups, destinations, openCreateBackupModal, isOperating } =
    useBackupStore();
  const { config } = useSettingsStore();

  const enabledDestinations = getEffectiveDestinations(
    config,
    destinations,
  ).filter((d) => d.enabled !== false);
  const cloudSyncLabel =
    enabledDestinations.length === 0
      ? "Local"
      : enabledDestinations.length === 1
        ? getProviderMeta(enabledDestinations[0].provider).shortLabel
        : `${enabledDestinations.length} Destinations`;

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Data Protection
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light">
              {backups.length}
            </span>
            <span className="text-xs text-eso-stone">backups saved</span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <Database className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Cloud Sync:</span>
          <span className="text-eso-light font-mono font-medium">
            {cloudSyncLabel}
          </span>
        </div>
        <div className="pt-1 flex gap-2">
          <button
            type="button"
            onClick={() => openCreateBackupModal()}
            disabled={isOperating}
            className="flex-1 py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-eso-gold" />
            <span>Create Backup</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/backups";
            }}
            className="py-1.5 px-2.5 bg-eso-charcoal/40 hover:bg-eso-charcoal text-eso-stone hover:text-eso-light rounded text-[11px] font-medium transition-colors cursor-pointer"
            title="Open Data Management"
          >
            Manage
          </button>
        </div>
      </div>
    </div>
  );
};
