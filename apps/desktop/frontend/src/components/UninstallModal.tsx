import React, { useState, useEffect } from "react";
import {
  X,
  Trash2,
  CheckSquare,
  Square,
  MinusSquare,
  Loader2,
  AlertTriangle,
  Library,
} from "lucide-react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { domain } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import { useHelpStore } from "../stores/helpStore";
import { HelpButton } from "./help/HelpButton";

export function UninstallModal() {
  const {
    uninstallModal,
    closeUninstallModal,
    removeAddon,
    removeAddons,
    activeAddonDetails,
    setActiveAddonDetails,
  } = useAddonStore();

  const isHelpDrawerOpen = useHelpStore((state) => state.isDrawerOpen);

  const [removeVars, setRemoveVars] = useState(false);
  const [selectedOrphanIds, setSelectedOrphanIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [isRemoving, setIsRemoving] = useState(false);

  const { isOpen, addon, folderName, orphanCandidates, isLoadingCandidates } =
    uninstallModal;

  const addonName =
    (addon as domain.AddonMetadata)?.name ||
    (addon as domain.Addon)?.metadata?.name ||
    folderName ||
    "Addon";

  const mainAddonId =
    (addon as domain.AddonMetadata)?.id ||
    (addon as domain.Addon)?.metadata?.id ||
    folderName ||
    "";

  // Helper to extract candidate unique ID
  const getCandidateId = (c: domain.Addon): string => {
    return (
      c.metadata?.id ||
      (c.installed_path ? c.installed_path.split(/[/\\]/).pop() : "") ||
      c.metadata?.name ||
      ""
    );
  };

  // Helper to extract candidate folder name
  const getCandidateFolder = (c: domain.Addon): string => {
    return c.installed_path ? c.installed_path.split(/[/\\]/).pop() || "" : "";
  };

  // Select all candidate orphans by default whenever new candidates arrive
  useEffect(() => {
    if (isOpen) {
      if (orphanCandidates && orphanCandidates.length > 0) {
        const allIds = new Set<string>();
        orphanCandidates.forEach((c) => {
          const id = getCandidateId(c);
          if (id) allIds.add(id);
        });
        setSelectedOrphanIds(allIds);
      } else {
        setSelectedOrphanIds(new Set());
      }
      setRemoveVars(false);
      setIsRemoving(false);
    }
  }, [isOpen, orphanCandidates]);

  if (!isOpen || !addon) return null;

  const totalCandidates = orphanCandidates?.length || 0;
  const selectedCount = selectedOrphanIds.size;
  const isAllSelected =
    totalCandidates > 0 && selectedCount === totalCandidates;
  const isPartiallySelected =
    selectedCount > 0 && selectedCount < totalCandidates;

  const handleToggleOrphan = (id: string) => {
    setSelectedOrphanIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    const all = new Set<string>();
    orphanCandidates.forEach((c) => {
      const id = getCandidateId(c);
      if (id) all.add(id);
    });
    setSelectedOrphanIds(all);
  };

  const handleSelectNone = () => {
    setSelectedOrphanIds(new Set());
  };

  const handleToggleMaster = () => {
    if (isAllSelected) {
      handleSelectNone();
    } else {
      handleSelectAll();
    }
  };

  const handleConfirm = async () => {
    if (!mainAddonId) {
      closeUninstallModal();
      return;
    }

    setIsRemoving(true);
    try {
      if (selectedOrphanIds.size > 0) {
        const idsToRemove = [mainAddonId, ...Array.from(selectedOrphanIds)];
        await removeAddons(idsToRemove, removeVars);
      } else {
        await removeAddon(mainAddonId, removeVars);
      }

      // Close active addon details modal if it corresponds to the uninstalled addon
      const currentActiveDetails = useAddonStore.getState().activeAddonDetails;
      if (currentActiveDetails) {
        const activeId =
          (currentActiveDetails as domain.AddonMetadata).id ||
          (currentActiveDetails as domain.Addon).metadata?.id;
        const activeFolderName = (currentActiveDetails as domain.Addon)
          .installed_path
          ? (currentActiveDetails as domain.Addon).installed_path
              .split(/[/\\]/)
              .pop()
          : (currentActiveDetails as domain.AddonMetadata).name;
        if (
          (activeId && activeId === mainAddonId) ||
          (folderName && activeFolderName === folderName)
        ) {
          useAddonStore.getState().setActiveAddonDetails(null);
        }
      }

      closeUninstallModal();
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={() => {
        if (!isHelpDrawerOpen) {
          closeUninstallModal();
        }
      }}
      className="relative z-[110]"
    >
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className={`bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl flex flex-col transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0 w-full ${
            totalCandidates > 0 ? "max-w-2xl" : "max-w-lg"
          }`}
        >
          {/* Header */}
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500/10 rounded-lg">
                <Trash2 className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-xl font-display text-eso-light">
                    Uninstall Addon
                  </DialogTitle>
                  <HelpButton topicId="managing-addons#uninstalling" />
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  Confirm uninstallation and manage dependent libraries
                </p>
              </div>
            </div>
            <button
              onClick={closeUninstallModal}
              disabled={isRemoving}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 text-eso-stone flex flex-col gap-5 overflow-y-auto max-h-[70vh] custom-scrollbar">
            <p className="text-sm text-eso-stone">
              Are you sure you want to uninstall{" "}
              <strong className="text-eso-light">{addonName}</strong>?
            </p>

            {/* SavedVariables checkbox */}
            <label className="flex items-center gap-3 p-3 bg-eso-charcoal/30 rounded-lg cursor-pointer hover:bg-eso-charcoal/50 transition-colors border border-eso-charcoal">
              <input
                type="checkbox"
                checked={removeVars}
                onChange={(e) => setRemoveVars(e.target.checked)}
                disabled={isRemoving}
                className="w-4 h-4 accent-red-500 rounded border-eso-charcoal bg-eso-navy text-red-500 focus:ring-red-500 cursor-pointer"
              />
              <span className="text-sm font-medium text-eso-light">
                Delete stored variables (SavedVariables)
              </span>
            </label>

            {/* Candidate Orphan Dependencies Section */}
            {isLoadingCandidates ? (
              <div className="flex items-center justify-center gap-2 p-4 bg-eso-charcoal/20 border border-eso-charcoal rounded-lg text-xs text-eso-stone">
                <Loader2 className="w-4 h-4 animate-spin text-eso-gold" />
                <span>Checking for unused library dependencies...</span>
              </div>
            ) : totalCandidates > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Library className="w-4 h-4 text-eso-gold" />
                    <span className="text-xs font-bold uppercase tracking-wider text-eso-light">
                      Unused Library Dependencies
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-eso-gold/10 text-eso-gold border border-eso-gold/30">
                      {selectedCount} of {totalCandidates} selected
                    </span>
                  </div>

                  {/* Selection controls */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      disabled={isRemoving || isAllSelected}
                      className="text-xs px-2 py-1 rounded bg-eso-charcoal text-eso-light hover:bg-eso-charcoal-light transition-colors disabled:opacity-40"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectNone}
                      disabled={isRemoving || selectedCount === 0}
                      className="text-xs px-2 py-1 rounded bg-eso-charcoal text-eso-stone hover:text-eso-light hover:bg-eso-charcoal-light transition-colors disabled:opacity-40"
                    >
                      Select None
                    </button>
                  </div>
                </div>

                <p className="text-xs text-eso-stone/80">
                  The following libraries were only used by this addon. You can
                  choose to uninstall them or keep them on disk:
                </p>

                {/* Table matching the rest of the application */}
                <div className="overflow-x-auto rounded-lg border border-eso-charcoal bg-eso-charcoal/20 max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-eso-charcoal/90 text-eso-stone text-xs uppercase font-semibold border-b border-eso-charcoal sticky top-0 z-10">
                      <tr>
                        <th className="w-10 px-4 py-3">
                          <button
                            type="button"
                            onClick={handleToggleMaster}
                            disabled={isRemoving}
                            className="text-eso-stone hover:text-eso-gold transition-colors flex items-center justify-center"
                            title={
                              isAllSelected ? "Deselect All" : "Select All"
                            }
                          >
                            {isAllSelected ? (
                              <CheckSquare className="w-4 h-4 text-eso-gold" />
                            ) : isPartiallySelected ? (
                              <MinusSquare className="w-4 h-4 text-eso-gold" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </th>
                        <th className="px-4 py-3">Library</th>
                        <th className="px-4 py-3">Version / Author</th>
                        <th className="px-4 py-3">Folder</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-eso-charcoal text-sm">
                      {orphanCandidates.map((c) => {
                        const id = getCandidateId(c);
                        const isSelected = selectedOrphanIds.has(id);
                        const cFolder = getCandidateFolder(c);
                        const cName = c.metadata?.name || cFolder || "Library";
                        const cAuthor = c.metadata?.author || "Unknown";
                        const cVersion = c.metadata?.version || "Installed";

                        return (
                          <tr
                            key={id}
                            onClick={() =>
                              !isRemoving && handleToggleOrphan(id)
                            }
                            className="hover:bg-eso-charcoal/30 transition-colors cursor-pointer"
                          >
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  !isRemoving && handleToggleOrphan(id)
                                }
                                disabled={isRemoving}
                                className="flex items-center justify-center transition-colors text-eso-stone hover:text-eso-gold"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-eso-gold" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                            <td className="px-4 py-3 font-medium text-eso-light">
                              {cName}
                            </td>
                            <td className="px-4 py-3 text-xs text-eso-stone">
                              <span className="font-mono text-eso-light">
                                {cVersion}
                              </span>
                              <span className="mx-1.5">•</span>
                              <span>{cAuthor}</span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-eso-stone/80">
                              {cFolder}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>

          {/* Footer actions */}
          <div className="p-4 border-t border-eso-charcoal bg-eso-charcoal/10 rounded-b-xl flex justify-end items-center gap-3">
            <button
              type="button"
              onClick={closeUninstallModal}
              disabled={isRemoving}
              className="px-4 py-2 font-medium text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isRemoving}
              className="flex items-center gap-2 px-5 py-2 font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors border border-transparent shadow-sm disabled:opacity-50"
            >
              {isRemoving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              <span>
                {selectedCount > 0
                  ? `Uninstall Addon & ${selectedCount} ${selectedCount === 1 ? "Library" : "Libraries"}`
                  : "Uninstall Addon Only"}
              </span>
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
