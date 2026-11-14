import React from "react";
import { Cloud, FolderOpen, ExternalLink } from "lucide-react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useBackupStore } from "../../stores/backupStore";
import { WidgetRenderProps } from "../types";

export const BackupsCloudWidget: React.FC<WidgetRenderProps> = () => {
  const { config } = useSettingsStore();
  const { openBackupFolder } = useBackupStore();

  const cloudProvider = config?.cloud_provider || "local";
  let folderButtonText = "Open Folder";
  let FolderIcon = FolderOpen;

  if (cloudProvider === "gdrive") {
    folderButtonText = "Open Google Drive";
    FolderIcon = ExternalLink;
  } else if (cloudProvider === "s3") {
    folderButtonText = "Open AWS Console";
    FolderIcon = ExternalLink;
  }

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Cloud Sync Provider
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-eso-light capitalize">
              {cloudProvider}
            </span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <Cloud className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Target Storage:</span>
          <span className="text-eso-light font-mono truncate max-w-[150px]">
            {config?.cloud_backup_prefix || "Default directory"}
          </span>
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => openBackupFolder()}
            className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FolderIcon className="w-3.5 h-3.5 text-eso-gold" />
            <span>{folderButtonText}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
