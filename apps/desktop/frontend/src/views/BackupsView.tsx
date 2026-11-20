import React, { useEffect } from "react";
import { useBackupStore } from "../stores/backupStore";
import {
  Plus,
  RefreshCw,
  FolderOpen,
  ExternalLink,
  SlidersHorizontal,
  HelpCircle,
} from "lucide-react";
import { useSettingsStore } from "../stores/settingsStore";
import { HelpButton } from "../components/help/HelpButton";
import { WidgetGrid } from "../widgets/WidgetGrid";
import { WidgetCustomizer } from "../widgets/WidgetCustomizer";
import { useWidgetStore } from "../widgets/useWidgetStore";
import { useOnboardingStore } from "../onboarding/useOnboardingStore";
import { AppContextMenu } from "../components/ContextMenu";

export function BackupsView() {
  const {
    isLoading,
    isOperating,
    fetchBackups,
    createBackup,
    openBackupFolder,
  } = useBackupStore();
  const { config } = useSettingsStore();
  const { customizingSurfaces, setCustomizing } = useWidgetStore();

  const isCustomizeOpen = !!customizingSurfaces["backups"];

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

  const handleStartTour = () => {
    useOnboardingStore.getState().triggerFlow("backups_tour");
  };

  return (
    <AppContextMenu
      getSections={() => [
        {
          id: "backups-view-actions",
          items: [
            {
              id: "backups-create",
              label: "Create Backup",
              icon: Plus,
              disabled: isOperating,
              onSelect: () => {
                void createBackup();
              },
            },
            {
              id: "backups-refresh",
              label: "Refresh Backups",
              icon: RefreshCw,
              disabled: isLoading || isOperating,
              onSelect: () => {
                void fetchBackups();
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
            <span>Data Management</span>
            <HelpButton topicId="backups-and-cloud#creating-and-restoring" />
          </h1>
          <p className="text-eso-stone text-sm">
            Backup and restore your ESO SavedVariables (Addon settings & data).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleStartTour}
            className="flex items-center gap-1.5 px-3 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-stone hover:text-eso-light text-xs font-semibold transition-colors cursor-pointer"
            title="Take a quick tour of Backup controls"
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
            onClick={() => fetchBackups()}
            disabled={isLoading || isOperating}
            title="Refresh Backups"
            className="p-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
            />
          </button>
          <button
            onClick={() => openBackupFolder()}
            className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal rounded-lg text-eso-light text-xs font-medium transition-colors cursor-pointer"
          >
            <FolderIcon className="w-4 h-4 text-eso-gold" />
            <span>{folderButtonText}</span>
          </button>
          <button
            data-tour="backups-create"
            onClick={() => createBackup()}
            disabled={isOperating}
            className="flex items-center gap-2 px-4 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isOperating ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>Create Backup</span>
          </button>
        </div>
      </div>

      {isCustomizeOpen && <WidgetCustomizer surface="backups" />}

      <div data-tour="backups-grid" className="flex-1">
        <WidgetGrid
          surface="backups"
          emptyStateTitle="All backup widgets are currently hidden"
          emptyStateDesc="You can customize and re-enable widgets at any time by clicking Customize above."
        />
      </div>
    </div>
    </AppContextMenu>
  );
}
