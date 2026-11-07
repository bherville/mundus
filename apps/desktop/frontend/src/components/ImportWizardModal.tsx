import React, { useState, useMemo } from "react";
import {
  X,
  Download,
  ArrowUpDown,
  CheckSquare,
  Square,
  PackageCheck,
  FileInput,
  Loader2,
  Info,
} from "lucide-react";
import { domain } from "../../wailsjs/go/models";
import { AddonCard } from "./AddonCard";
import { useAddonStore } from "../stores/addonStore";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";

type SortOption =
  | "not-installed-first"
  | "title-asc"
  | "title-desc"
  | "author-asc";

interface ImportEntry {
  addon: domain.Addon;
  isInstalled: boolean;
}

interface ImportWizardModalProps {
  isOpen: boolean;
  addons: domain.Addon[];
  onConfirm: (selectedIds: string[]) => void;
  onCancel: () => void;
  title?: string;
  subtitle?: string;
  confirmText?: string;
}

export function ImportWizardModal({
  isOpen,
  addons,
  onConfirm,
  onCancel,
  title = "Import Wizard",
  subtitle = "Review addons from your export file before importing",
  confirmText = "Import",
}: ImportWizardModalProps) {
  const { installed, setActiveAddonDetails } = useAddonStore();
  const [sortOption, setSortOption] = useState<SortOption>("not-installed-first");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isConfirming, setIsConfirming] = useState(false);

  // Build a set of installed IDs / folder names for fast lookup
  const installedKeys = useMemo(() => {
    const keys = new Set<string>();
    installed.forEach((a) => {
      if (a.metadata?.id) keys.add(a.metadata.id.toLowerCase());
      if (a.metadata?.name) keys.add(a.metadata.name.toLowerCase());
      if (a.installed_path) {
        const folder = a.installed_path.split(/[/\\]/).pop() || "";
        if (folder) keys.add(folder.toLowerCase());
      }
    });
    return keys;
  }, [installed]);

  // Annotate each addon with whether it's already installed
  const entries: ImportEntry[] = useMemo(() => {
    return addons.map((addon) => {
      const id = (addon.metadata?.id || "").toLowerCase();
      const name = (addon.metadata?.name || "").toLowerCase();
      const folder = addon.installed_path
        ? (addon.installed_path.split(/[/\\]/).pop() || "").toLowerCase()
        : "";
      const isInstalled = !!(
        (id && installedKeys.has(id)) ||
        (name && installedKeys.has(name)) ||
        (folder && installedKeys.has(folder))
      );
      return { addon, isInstalled };
    });
  }, [addons, installedKeys]);

  // Initialise selection to not-installed addons on first open
  React.useEffect(() => {
    if (isOpen) {
      const defaultSelected = new Set(
        entries
          .filter((e) => !e.isInstalled && e.addon.metadata?.id)
          .map((e) => e.addon.metadata.id),
      );
      setSelectedIds(defaultSelected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const sorted = useMemo(() => {
    const copy = [...entries];
    copy.sort((a, b) => {
      const nameA = (a.addon.metadata?.name || "").toLowerCase();
      const nameB = (b.addon.metadata?.name || "").toLowerCase();
      switch (sortOption) {
        case "not-installed-first":
          if (!a.isInstalled && b.isInstalled) return -1;
          if (a.isInstalled && !b.isInstalled) return 1;
          return nameA.localeCompare(nameB);
        case "title-asc":
          return nameA.localeCompare(nameB);
        case "title-desc":
          return nameB.localeCompare(nameA);
        case "author-asc": {
          const authA = (a.addon.metadata?.author || "").toLowerCase();
          const authB = (b.addon.metadata?.author || "").toLowerCase();
          return authA.localeCompare(authB) || nameA.localeCompare(nameB);
        }
        default:
          return 0;
      }
    });
    return copy;
  }, [entries, sortOption]);

  const notInstalledCount = entries.filter((e) => !e.isInstalled).length;
  const selectedCount = selectedIds.size;

  const toggleAddon = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(
      new Set(
        entries
          .filter((e) => e.addon.metadata?.id)
          .map((e) => e.addon.metadata.id),
      ),
    );
  };

  const selectNone = () => setSelectedIds(new Set());

  const selectNotInstalled = () => {
    setSelectedIds(
      new Set(
        entries
          .filter((e) => !e.isInstalled && e.addon.metadata?.id)
          .map((e) => e.addon.metadata.id),
      ),
    );
  };

  const handleConfirm = async () => {
    if (selectedIds.size === 0) {
      toast.error("No addons selected to import.");
      return;
    }
    setIsConfirming(true);
    try {
      onConfirm(Array.from(selectedIds));
    } finally {
      setIsConfirming(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/70 backdrop-blur-sm">
      {/* Modal panel */}
      <div className="relative flex flex-col w-full max-w-5xl m-4 bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-eso-charcoal bg-eso-navy/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-eso-gold/10 rounded-lg">
              <FileInput className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-display font-semibold text-eso-light">
                  {title}
                </h2>
                <HelpButton topicId="managing-addons#export-and-import" />
              </div>
              <p className="text-xs text-eso-stone mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-2 rounded-lg text-eso-stone hover:text-eso-light hover:bg-eso-charcoal transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats bar */}
        <div className="flex flex-wrap items-center gap-4 px-6 py-3 bg-eso-charcoal/30 border-b border-eso-charcoal shrink-0">
          <div className="flex items-center gap-2 text-sm text-eso-stone">
            <PackageCheck className="w-4 h-4 text-eso-gold" />
            <span>
              <span className="font-semibold text-eso-light">{addons.length}</span>{" "}
              addons in file
            </span>
          </div>
          <div className="h-4 w-px bg-eso-charcoal" />
          <div className="flex items-center gap-2 text-sm text-eso-stone">
            <Info className="w-4 h-4 text-blue-400" />
            <span>
              <span className="font-semibold text-blue-300">{notInstalledCount}</span>{" "}
              not yet installed
            </span>
          </div>
          <div className="h-4 w-px bg-eso-charcoal" />
          <div className="flex items-center gap-2 text-sm text-eso-stone">
            <CheckSquare className="w-4 h-4 text-eso-gold" />
            <span>
              <span className="font-semibold text-eso-light">{selectedCount}</span>{" "}
              selected
            </span>
          </div>

          {/* Sort + selection controls pushed to the right */}
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <span className="text-xs text-eso-stone whitespace-nowrap">Select:</span>
            <button
              onClick={selectNotInstalled}
              className="text-xs px-2 py-1 rounded bg-eso-charcoal text-eso-light hover:bg-eso-charcoal-light transition-colors whitespace-nowrap"
            >
              Not Installed
            </button>
            <button
              onClick={selectAll}
              className="text-xs px-2 py-1 rounded bg-eso-charcoal text-eso-light hover:bg-eso-charcoal-light transition-colors"
            >
              All
            </button>
            <button
              onClick={selectNone}
              className="text-xs px-2 py-1 rounded bg-eso-charcoal text-eso-stone hover:text-eso-light hover:bg-eso-charcoal-light transition-colors"
            >
              None
            </button>

            <div className="h-4 w-px bg-eso-charcoal" />

            <div className="relative">
              <ArrowUpDown className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-eso-stone pointer-events-none" />
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="appearance-none pl-7 pr-6 py-1 text-xs bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors cursor-pointer"
              >
                <option value="not-installed-first">Not Installed First</option>
                <option value="title-asc">Title (A–Z)</option>
                <option value="title-desc">Title (Z–A)</option>
                <option value="author-asc">Author (A–Z)</option>
              </select>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 text-eso-stone pointer-events-none text-[10px]">
                ▼
              </div>
            </div>
          </div>
        </div>

        {/* Addon list */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 min-h-0">
          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-eso-stone gap-2">
              <PackageCheck className="w-10 h-10 opacity-30" />
              <p className="text-sm">No addons found in file.</p>
            </div>
          ) : (
            sorted.map((entry) => {
              const id = entry.addon.metadata?.id || "";
              const isSelected = selectedIds.has(id);
              const addonMeta = entry.addon.metadata || ({} as domain.AddonMetadata);

              return (
                <div key={id || entry.addon.metadata?.name} className="flex items-start gap-3">
                  {/* Checkbox */}
                  <button
                    onClick={() => id && toggleAddon(id)}
                    disabled={!id}
                    className={`shrink-0 mt-5 transition-colors ${
                      !id
                        ? "text-eso-stone/30 cursor-not-allowed"
                        : isSelected
                          ? "text-eso-gold"
                          : "text-eso-stone hover:text-eso-light"
                    }`}
                    title={id ? (isSelected ? "Deselect" : "Select") : "No ID — cannot import"}
                  >
                    {isSelected ? (
                      <CheckSquare className="w-5 h-5" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>

                  {/* Card wrapper with installed badge overlay */}
                  <div className="flex-1 min-w-0 relative">
                    {entry.isInstalled && (
                      <div className="absolute top-3 right-3 z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-500/20 text-green-300 border border-green-500/30 pointer-events-none">
                        Already Installed
                      </div>
                    )}
                    <div className={entry.isInstalled ? "opacity-60" : ""}>
                      <AddonCard
                        addon={addonMeta}
                        status="available"
                        compact={false}
                        onClick={() => setActiveAddonDetails(entry.addon)}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-eso-charcoal bg-eso-navy/80 shrink-0">
          <p className="text-xs text-eso-stone">
            Only addons with a known ID can be imported. Addons without IDs are
            greyed out.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-eso-stone hover:text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={selectedCount === 0 || isConfirming}
              className="flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-eso-gold text-eso-navy rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isConfirming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {confirmText} {selectedCount > 0 ? `(${selectedCount})` : ""}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
