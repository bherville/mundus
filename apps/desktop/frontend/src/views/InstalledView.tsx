import React, { useEffect } from "react";
import { LogInfo, LogError } from "../../wailsjs/runtime/runtime";
import { useAddonStore, type AddonExportFormat } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useSettingsStore } from "../stores/settingsStore";
import { isPrivacyServiceEnabled } from "../privacy/registry";
import { AppContextMenu } from "../components/ContextMenu";
import { PrivacyGate } from "../privacy/PrivacyGate";
import { ScopeSelector } from "../components/ScopeSelector";
import { AddonCard } from "../components/AddonCard";
import { useQueueStore, getAddonQueueStatus } from "../stores/queueStore";
import { DependencyResolver } from "../components/DependencyResolver";
import { LinkingWizardModal } from "../components/LinkingWizardModal";
import { LinkCharactersModal } from "../components/LinkCharactersModal";
import { ProfileAddonRulesModal } from "../components/ProfileAddonRulesModal";
import { AutocompleteSearch } from "../components/AutocompleteSearch";
import { HelpButton } from "../components/help/HelpButton";
import {
  PackageOpen,
  Download,
  Share2,
  Send,
  RefreshCw,
  Loader2,
  Search,
  X,
  Filter,
  ArrowUpDown,
  Menu,
  Wand2,
  Activity,
  Info,
  ChevronRight,
  Copy,
  Layers,
  Link2,
  GitBranch,
  Tag,
  Sparkles,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { LoadingView, ErrorBox, EmptyState } from "../components/UIComponents";
import {
  QueueAutoLink,
  GetInstalledShareLinks,
  GetProfileAddonDetails,
} from "../../wailsjs/go/main/App";
import { domain, profile } from "../../wailsjs/go/models";
import {
  computeAddonSourceTags,
  mergeEffectiveTags,
} from "../components/tags/tagUtils";
import { toast } from "react-hot-toast";
import { useSocialStore } from "../stores/socialStore";
import {
  buildInstalledDependencyKeys,
  isDependencySatisfied,
} from "../utils/dependencies";
import { filterInstalledAddons, parseQuery } from "../utils/searchQuery";

export function InstalledView() {
  const {
    installed,
    isLoading,
    error,
    fetchInstalled,
    fetchDependencyGraph,
    dependencyGraph,
    removeAddon,
    openUninstallModal,
    isInstalling,
    upgradingAddons,
    exportAddons,
    getAddonsExport,
    previewImportAddons,
    queueImportSelected,
    relinkAllAddons,
    updates,
    updateAll,
    isScanningUpdates,
    queueAnalyzeUnmanaged,
    resolveSingleConflict,
    checkUpdates,
    setActiveAddonDetails,
    searchQuery,
    setSearchQuery,
    openMissingDependenciesModal,
    updateAllMetadata,
    setImportWizardAddons,
    openShareLink,
    activeScope,
    setActiveScope,
    setAddonsEnabledByTag,
  } = useAddonStore();
  const { profiles } = useProfileStore();
  const config = useSettingsStore((s) => s.config);
  const addonUpdatesEnabled = isPrivacyServiceEnabled(config, "addon_updates");
  const [managingProfileLinks, setManagingProfileLinks] =
    React.useState<profile.Profile | null>(null);
  const [managingProfileRules, setManagingProfileRules] =
    React.useState<profile.Profile | null>(null);
  const [profileAddonDetails, setProfileAddonDetails] = React.useState<
    Record<string, profile.ProfileAddonDetail>
  >({});

  const activeProfile = React.useMemo(() => {
    if (!activeScope || !activeScope.startsWith("profile:")) return null;
    const pId = activeScope.replace("profile:", "");
    return profiles.find((p) => p.id === pId) || null;
  }, [activeScope, profiles]);
  const tasks = useQueueStore((s) => s.tasks);
  const [showMenu, setShowMenu] = React.useState(false);
  const [showShareSubmenu, setShowShareSubmenu] = React.useState(false);
  const [showExportSubmenu, setShowExportSubmenu] = React.useState(false);
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [authorFilter, setAuthorFilter] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState("");
  const [isBulkTagging, setIsBulkTagging] = React.useState(false);
  const [sortOption, setSortOption] = React.useState("needs-attention");

  useEffect(() => {
    fetchInstalled();
    fetchDependencyGraph();
  }, [fetchInstalled, fetchDependencyGraph]);

  useEffect(() => {
    let cancelled = false;
    if (!activeProfile) {
      setProfileAddonDetails({});
      return;
    }
    GetProfileAddonDetails(activeProfile.id)
      .then((details) => {
        if (cancelled || !Array.isArray(details)) return;
        const map: Record<string, profile.ProfileAddonDetail> = {};
        for (const d of details) {
          if (d.addon_dir) map[d.addon_dir.toLowerCase()] = d;
        }
        setProfileAddonDetails(map);
      })
      .catch(() => {
        if (!cancelled) setProfileAddonDetails({});
      });
    return () => {
      cancelled = true;
    };
  }, [activeProfile, installed]);

  const { categories, authors, allTags } = React.useMemo(() => {
    const cats = new Set<string>();
    const auths = new Set<string>();
    const tagSet = new Set<string>();
    installed.forEach((a) => {
      if (a.metadata?.category) {
        cats.add(a.metadata.category);
      }
      if (a.metadata?.author && typeof a.metadata.author === "string") {
        // Handle comma-separated authors or just raw string
        const authorList = a.metadata.author
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        authorList.forEach((auth) => auths.add(auth));
      }
      const eff = mergeEffectiveTags(
        a.tags,
        a.source_tags,
        computeAddonSourceTags(a.metadata?.category, a.is_library, a.metadata?.tags),
      );
      eff.forEach((t) => tagSet.add(t));
    });
    return {
      categories: Array.from(cats).sort(),
      authors: Array.from(auths).sort(),
      allTags: Array.from(tagSet).sort(),
    };
  }, [installed]);

  const installedNamesAndFolders = React.useMemo(() => {
    return buildInstalledDependencyKeys(installed);
  }, [installed]);

  const filteredAndSorted = React.useMemo(() => {
    let result = [...installed];

    if (searchQuery.trim()) {
      result = filterInstalledAddons(result, searchQuery, {
        dependencyGraph,
      });
    }

    if (categoryFilter) {
      result = result.filter((a) => a.metadata?.category === categoryFilter);
    }

    if (authorFilter) {
      result = result.filter((a) => {
        if (!a.metadata?.author || typeof a.metadata.author !== "string")
          return false;
        const authorList = a.metadata.author.split(",").map((s) => s.trim());
        return authorList.includes(authorFilter);
      });
    }

    if (sourceFilter) {
      result = result.filter((a) => {
        const prov = (a.metadata?.provider_name || "").toLowerCase();
        const id = (a.metadata?.id || "").toLowerCase();
        if (sourceFilter === "mundus") {
          return prov === "mundus" || id.startsWith("mundus:");
        }
        if (sourceFilter === "esoui") {
          return (
            (prov === "esoui" || (id !== "" && !id.startsWith("mundus:"))) &&
            a.status !== "Unmanaged"
          );
        }
        if (sourceFilter === "unmanaged") {
          return a.status === "Unmanaged" || (!prov && !id);
        }
        return true;
      });
    }

    if (tagFilter) {
      if (tagFilter === "__untagged__") {
        result = result.filter((a) => !a.tags || a.tags.length === 0);
      } else {
        result = result.filter((a) => {
          const eff = mergeEffectiveTags(
            a.tags,
            a.source_tags,
            computeAddonSourceTags(
              a.metadata?.category,
              a.is_library,
              a.metadata?.tags,
            ),
          );
          return eff.includes(tagFilter);
        });
      }
    }

    // When free-text search is active in default "needs-attention" sort, preserve Fuse relevance ranking
    if (
      sortOption === "needs-attention" &&
      parseQuery(searchQuery).tokens.length > 0
    ) {
      return result;
    }

    result.sort((a, b) => {
      if (sortOption === "needs-attention") {
        const checkAttention = (addon: any) => {
          const id = addon.metadata?.id;
          const folderName = addon.installed_path
            ? addon.installed_path.split(/[\\/]/).pop() || ""
            : "";
          const isUpgrading =
            (id && upgradingAddons?.[id]) ||
            getAddonQueueStatus(id, folderName, tasks) !== undefined;

          if (isUpgrading) return true;

          if (updates && updates.some((u) => u.id === addon.metadata?.id))
            return true;
          if (addon.status === "Conflict" || addon.status === "Unmanaged")
            return true;
          if (
            Array.isArray(addon.metadata?.dependencies) &&
            addon.metadata.dependencies.length > 0
          ) {
            return addon.metadata.dependencies.some(
              (dep: string) =>
                typeof dep === "string" &&
                !isDependencySatisfied(dep, installedNamesAndFolders),
            );
          }
          return false;
        };

        const aNeedsAtt = checkAttention(a);
        const bNeedsAtt = checkAttention(b);

        if (aNeedsAtt && !bNeedsAtt) return -1;
        if (!aNeedsAtt && bNeedsAtt) return 1;
      }

      const nameA = String(a?.metadata?.name || "").toLowerCase();
      const nameB = String(b?.metadata?.name || "").toLowerCase();

      let cmp = 0;
      if (sortOption === "title-desc") {
        cmp = nameB.localeCompare(nameA);
      } else if (sortOption === "recently-added") {
        const dateA = a.metadata?.install_date || 0;
        const dateB = b.metadata?.install_date || 0;
        cmp = dateB - dateA || nameA.localeCompare(nameB);
      } else if (sortOption === "author-asc") {
        const authA = a.metadata?.author || "";
        const authB = b.metadata?.author || "";
        cmp = authA.localeCompare(authB) || nameA.localeCompare(nameB);
      } else if (sortOption === "author-desc") {
        const authA = a.metadata?.author || "";
        const authB = b.metadata?.author || "";
        cmp = authB.localeCompare(authA) || nameA.localeCompare(nameB);
      } else if (sortOption === "enabled-first") {
        const aEnabled = (a as any).is_enabled ?? true;
        const bEnabled = (b as any).is_enabled ?? true;
        if (aEnabled && !bEnabled) return -1;
        if (!aEnabled && bEnabled) return 1;
        cmp = nameA.localeCompare(nameB);
      } else if (sortOption === "disabled-first") {
        const aEnabled = (a as any).is_enabled ?? true;
        const bEnabled = (b as any).is_enabled ?? true;
        if (!aEnabled && bEnabled) return -1;
        if (aEnabled && !bEnabled) return 1;
        cmp = nameA.localeCompare(nameB);
      } else {
        cmp = nameA.localeCompare(nameB);
      }

      if (cmp === 0) {
        const folderA = a.installed_path
          ? a.installed_path.split(/[\\/]/).pop() || ""
          : "";
        const folderB = b.installed_path
          ? b.installed_path.split(/[\\/]/).pop() || ""
          : "";
        return folderA.localeCompare(folderB);
      }
      return cmp;
    });

    return result;
  }, [
    installed,
    searchQuery,
    categoryFilter,
    authorFilter,
    sourceFilter,
    tagFilter,
    sortOption,
    updates,
    installedNamesAndFolders,
    dependencyGraph,
    upgradingAddons,
    tasks,
  ]);

  const hasActiveFilters =
    searchQuery !== "" ||
    categoryFilter !== "" ||
    authorFilter !== "" ||
    sourceFilter !== "" ||
    tagFilter !== "" ||
    sortOption !== "needs-attention";

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("");
    setAuthorFilter("");
    setSourceFilter("");
    setTagFilter("");
    setSortOption("needs-attention");
  };

  const handleBulkToggleTag = async (enabled: boolean) => {
    if (!tagFilter || tagFilter === "__untagged__") return;
    setIsBulkTagging(true);
    try {
      await setAddonsEnabledByTag(tagFilter, enabled);
    } catch (err: any) {
      toast.error(`Bulk tag update failed: ${err.message || err}`);
    } finally {
      setIsBulkTagging(false);
    }
  };

  const allMissingDeps = React.useMemo(() => {
    const missing = new Set<string>();
    installed.forEach((addon) => {
      if (Array.isArray(addon.metadata?.dependencies)) {
        addon.metadata.dependencies.forEach((dep: string) => {
          if (
            typeof dep === "string" &&
            !isDependencySatisfied(dep, installedNamesAndFolders)
          ) {
            missing.add(dep);
          }
        });
      }
    });
    return Array.from(missing);
  }, [installed, installedNamesAndFolders]);

  if (isLoading && installed.length === 0) {
    return <LoadingView />;
  }

  if (error) {
    return <ErrorBox error={error} prefix="Error loading addons" />;
  }

  if (installed.length === 0) {
    return (
      <EmptyState
        icon={PackageOpen}
        title="No Addons Installed"
        message="Head over to the Browse tab to install addons."
      />
    );
  }

  const unmanagedCount = installed.filter(
    (a) => a.status === "Unmanaged",
  ).length;

  const handleResolveMissingDeps = async () => {
    setShowMenu(false);
    try {
      await openMissingDependenciesModal(allMissingDeps);
    } catch (e: any) {
      toast.error("Failed to open dependency resolution modal: " + e);
    }
  };

  const handleAutoLink = async () => {
    try {
      await QueueAutoLink();
      toast.success(
        "Auto-link batch task queued! Check the task queue for progress.",
      );
    } catch (e: any) {
      toast.error("Failed to queue auto-link: " + e);
    }
  };

  const handleResolveUnmanaged = async () => {
    setShowMenu(false);
    try {
      await queueAnalyzeUnmanaged();
      toast.success("Analyzing unmanaged addons... Please wait.");
    } catch (e: any) {
      toast.error("Failed to start wizard: " + e);
    }
  };

  const handleExport = async (format: AddonExportFormat) => {
    try {
      const savePath = await exportAddons(format);
      if (savePath) {
        toast.success(`Exported addons successfully!`);
      }
    } catch (err) {
      LogError(`Export failed: ${err}`);
      toast.error(`Export failed: ${err}`);
    }
  };

  const handleCopyAIExport = async () => {
    try {
      const content = await getAddonsExport("markdown");
      await navigator.clipboard.writeText(content);
      toast.success("AI Summary copied to clipboard!");
    } catch (err: any) {
      LogError(`Failed to copy AI summary: ${err}`);
      toast.error(`Copy failed: ${err?.message || String(err)}`);
    }
  };

  const handleShareList = async () => {
    try {
      const result = await GetInstalledShareLinks();
      await navigator.clipboard.writeText(result.web);
      const skippedNote =
        result.skipped_count && result.skipped_count > 0
          ? ` (${result.skipped_count} unmanaged addon${result.skipped_count !== 1 ? "s" : ""} skipped)`
          : "";
      toast.success(
        `Copied share link for ${result.count} addon${result.count !== 1 ? "s" : ""} to clipboard!${skippedNote}`,
      );
    } catch (err: any) {
      LogError(`Failed to share addon list: ${err}`);
      toast.error(`Share failed: ${err.message || String(err)}`);
    }
  };

  const handleImport = async () => {
    try {
      const addons = await previewImportAddons();
      if (addons && addons.length > 0) {
        setImportWizardAddons(addons, {
          title: "Import Addons",
          subtitle: "Review addons from your export file before importing",
          confirmText: "Import",
        });
      } else if (addons !== null) {
        // File parsed but contained no addons
        toast.error("No addons found in the selected file.");
      }
      // null means user cancelled the file dialog — do nothing
    } catch (err) {
      LogError(`Import preview failed: ${err}`);
      toast.error(`Import failed: ${err}`);
    }
  };

  const handleUpdateMetadata = async () => {
    try {
      await updateAllMetadata();
      toast.success(
        "Metadata update task queued! Check the task queue for progress.",
      );
    } catch (err) {
      LogError(`Update metadata failed: ${err}`);
      toast.error(`Update metadata failed: ${err}`);
    }
  };

  return (
    <>
      <AppContextMenu
        getSections={() => [
          {
            id: "installed-view-actions",
            items: [
              ...(addonUpdatesEnabled
                ? [
                    {
                      id: "installed-check-updates",
                      label: "Check for Updates",
                      icon: RefreshCw,
                      disabled: isScanningUpdates,
                      onSelect: () => checkUpdates(true),
                    },
                  ]
                : []),
              ...(updates && updates.length > 0
                ? [
                    {
                      id: "installed-update-all",
                      label: `Update All (${updates.length})`,
                      icon: Download,
                      onSelect: () => updateAll(),
                    },
                  ]
                : []),
              {
                id: "installed-refresh",
                label: "Refresh Addons",
                icon: RefreshCw,
                onSelect: () => fetchInstalled(),
              },
              ...(searchQuery
                ? [
                    {
                      id: "installed-clear-search",
                      label: "Clear Search",
                      icon: X,
                      onSelect: () => setSearchQuery(""),
                    },
                  ]
                : []),
            ],
          },
        ]}
      >
        <div className="space-y-6 w-full max-w-[1600px] mx-auto h-full flex flex-col pt-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full min-w-0">
          <div className="flex-1 min-w-0 w-full flex items-center gap-4">
            <div className="min-w-0 w-full">
              <h1 className="text-3xl font-display text-eso-light mb-2 truncate flex items-center gap-2">
                <span>My Addons</span>
                <HelpButton topicId="managing-addons#installed-addons" />
              </h1>
              <p className="text-eso-stone truncate">
                Manage your currently installed ESO addons.
              </p>
            </div>
          </div>
          <div className="flex flex-row items-center gap-2 shrink-0">
            <ScopeSelector />
            <button
              onClick={() => checkUpdates(true)}
              disabled={isScanningUpdates}
              className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal text-eso-light font-bold rounded-lg hover:bg-eso-charcoal-light transition-colors disabled:opacity-50 whitespace-nowrap border border-transparent shadow-sm"
            >
              <RefreshCw
                className={`w-4 h-4 ${isScanningUpdates ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Check Updates</span>
            </button>

            {updates && updates.length > 0 && (
              <button
                onClick={updateAll}
                className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 whitespace-nowrap shadow-sm"
              >
                <Download className="w-4 h-4" />
                Update All ({updates.length})
              </button>
            )}

            {allMissingDeps.length > 0 && (
              <button
                onClick={() => handleResolveMissingDeps()}
                className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 whitespace-nowrap shadow-sm"
              >
                <Wand2 className="w-4 h-4" />
                Resolve Missing Dependencies ({allMissingDeps.length})
              </button>
            )}

            <div className="relative">
              <button
                onClick={() => {
                  if (showMenu) {
                    setShowShareSubmenu(false);
                    setShowExportSubmenu(false);
                  }
                  setShowMenu(!showMenu);
                }}
                aria-label="More Actions"
                className="flex items-center gap-2 px-3 py-2 bg-eso-charcoal text-eso-light rounded-lg hover:bg-eso-charcoal-light transition-colors shadow-sm h-full"
              >
                <Menu className="w-5 h-5" />
              </button>
              {showMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-eso-charcoal border border-eso-charcoal-light rounded-lg shadow-xl z-50 overflow-hidden py-1">
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      handleImport();
                    }}
                    disabled={isLoading}
                    className="w-full text-left px-4 py-3 text-eso-light hover:bg-eso-charcoal-light transition-colors flex items-center gap-3 disabled:opacity-50"
                  >
                    <Download className="w-4 h-4 text-eso-gold rotate-180" />
                    Import Addons (File)
                  </button>
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      const link = window.prompt(
                        "Enter Mundus share link or URI (e.g. https://apps.bherville.com/s/... or mundus://import?...):",
                      );
                      if (link) {
                        openShareLink(link);
                      }
                    }}
                    className="w-full text-left px-4 py-3 text-eso-light hover:bg-eso-charcoal-light transition-colors flex items-center gap-3"
                  >
                    <PackageOpen className="w-4 h-4 text-eso-gold" />
                    Open Shared Link...
                  </button>
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      handleUpdateMetadata();
                    }}
                    disabled={isLoading}
                    className="w-full text-left px-4 py-3 text-eso-light hover:bg-eso-charcoal-light transition-colors flex items-center gap-3 disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4 text-eso-gold" />
                    Update Metadata
                  </button>
                  <div className="h-px bg-eso-charcoal-light/50 my-1"></div>
                  <div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowShareSubmenu((prev) => {
                          if (prev) setShowExportSubmenu(false);
                          return !prev;
                        });
                      }}
                      className="w-full text-left px-4 py-3 text-eso-light hover:bg-eso-charcoal-light transition-colors flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <Share2 className="w-4 h-4 text-eso-gold" />
                        <span>Share Addon List</span>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-eso-stone transition-transform duration-150 ${showShareSubmenu ? "rotate-90 text-eso-gold" : ""}`}
                      />
                    </button>
                    {showShareSubmenu && (
                      <div className="bg-eso-navy/40 border-y border-eso-charcoal-light/30 pl-11 pr-3 py-1 space-y-1 animate-fade-in">
                        <button
                          onClick={() => {
                            setShowMenu(false);
                            setShowShareSubmenu(false);
                            setShowExportSubmenu(false);
                            handleShareList();
                          }}
                          className="w-full text-left py-2 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center gap-2"
                        >
                          <Copy className="w-3.5 h-3.5 text-eso-gold" />
                          Copy Share Link
                        </button>
                        <PrivacyGate service="social_sharing">
                          <button
                            onClick={() => {
                              setShowMenu(false);
                              setShowShareSubmenu(false);
                              setShowExportSubmenu(false);
                              const ids = installed
                                .map((a) => a.metadata?.id)
                                .filter(Boolean);
                              useSocialStore.getState().openShareModal({
                                kind: "list",
                                addonIds: ids,
                                listTitle: "Installed Addons",
                              });
                            }}
                            className="w-full text-left py-2 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center gap-2"
                          >
                            <Send className="w-3.5 h-3.5 text-eso-gold" />
                            Share with User...
                          </button>
                        </PrivacyGate>
                        <div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowExportSubmenu(!showExportSubmenu);
                            }}
                            className="w-full text-left py-2 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2">
                              <Download className="w-3.5 h-3.5 text-eso-gold" />
                              <span>Export</span>
                            </div>
                            <ChevronRight
                              className={`w-3.5 h-3.5 text-eso-stone transition-transform duration-150 ${showExportSubmenu ? "rotate-90 text-eso-gold" : ""}`}
                            />
                          </button>
                          {showExportSubmenu && (
                            <div className="pl-5 pr-1 py-1 space-y-1 animate-fade-in">
                              <button
                                onClick={() => {
                                  setShowMenu(false);
                                  setShowShareSubmenu(false);
                                  setShowExportSubmenu(false);
                                  handleCopyAIExport();
                                }}
                                className="w-full text-left py-1.5 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center gap-2"
                              >
                                <Copy className="w-3.5 h-3.5 text-eso-gold" />
                                Copy AI Summary (Markdown)
                              </button>
                              <button
                                onClick={() => {
                                  setShowMenu(false);
                                  setShowShareSubmenu(false);
                                  setShowExportSubmenu(false);
                                  handleExport("markdown");
                                }}
                                className="w-full text-left py-1.5 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center gap-2"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-eso-gold" />
                                Export as AI Summary (Markdown)
                              </button>
                              <button
                                onClick={() => {
                                  setShowMenu(false);
                                  setShowShareSubmenu(false);
                                  setShowExportSubmenu(false);
                                  handleExport("json");
                                }}
                                className="w-full text-left py-1.5 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5 text-eso-stone" />
                                Export as JSON
                              </button>
                              <button
                                onClick={() => {
                                  setShowMenu(false);
                                  setShowShareSubmenu(false);
                                  setShowExportSubmenu(false);
                                  handleExport("csv");
                                }}
                                className="w-full text-left py-1.5 px-2 text-xs text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5 text-eso-stone" />
                                Export as CSV
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="h-px bg-eso-charcoal-light/50 my-1"></div>

                  {unmanagedCount > 0 && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        handleAutoLink();
                      }}
                      disabled={isLoading}
                      className="w-full text-left px-4 py-3 text-eso-light hover:bg-eso-charcoal-light transition-colors flex items-center gap-3 disabled:opacity-50"
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 text-eso-gold animate-spin" />
                      ) : (
                        <PackageOpen className="w-4 h-4 text-eso-gold" />
                      )}
                      Auto-Link Unmanaged ({unmanagedCount})
                    </button>
                  )}

                  <button
                    onClick={handleResolveUnmanaged}
                    className="w-full text-left px-4 py-3 text-eso-light hover:bg-eso-charcoal-light transition-colors flex items-center gap-3"
                  >
                    <Wand2 className="w-4 h-4 text-eso-gold" />
                    Resolve Matches Wizard
                  </button>
                </div>
              )}
              {/* Close menu when clicking outside */}
              {showMenu && (
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => {
                    setShowMenu(false);
                    setShowShareSubmenu(false);
                    setShowExportSubmenu(false);
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {activeProfile && (
          <div className="bg-purple-900/30 border border-purple-500/30 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/20 border border-purple-500/40 rounded-lg text-purple-300">
                {activeProfile.parent_id ? (
                  <GitBranch className="w-5 h-5" />
                ) : (
                  <Layers className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-eso-light">
                    {activeProfile.parent_id
                      ? `Editing Sub-Profile: ${activeProfile.name}`
                      : `Editing Addon Profile: ${activeProfile.name}`}
                  </span>
                  {activeProfile.parent_id && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium">
                      Extends{" "}
                      {profiles.find((p) => p.id === activeProfile.parent_id)
                        ?.name || "Base Profile"}
                    </span>
                  )}
                  {activeProfile.linked_characters &&
                    activeProfile.linked_characters.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {activeProfile.linked_characters.length} linked
                        character
                        {activeProfile.linked_characters.length > 1 ? "s" : ""}
                      </span>
                    )}
                </div>
                <p className="text-xs text-purple-300/80 mt-0.5">
                  {activeProfile.parent_id
                    ? `Inherits baseline addons from ${profiles.find((p) => p.id === activeProfile.parent_id)?.name || "parent profile"}. Addons toggled here act as overrides.`
                    : "Toggling addons here directly updates this profile loadout and all linked characters in ESO."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setManagingProfileRules(activeProfile)}
                className="px-3 py-1.5 text-xs font-medium text-purple-200 hover:text-eso-light bg-purple-900/50 hover:bg-purple-900 border border-purple-500/40 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Addon Rules
                {(activeProfile.addon_tag_rules || []).length > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-purple-500/30 text-[10px] font-bold">
                    {activeProfile.addon_tag_rules!.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setManagingProfileLinks(activeProfile)}
                className="px-3 py-1.5 text-xs font-medium text-purple-200 hover:text-eso-light bg-purple-900/50 hover:bg-purple-900 border border-purple-500/40 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5" />
                Manage Links
              </button>
              <button
                type="button"
                onClick={() => setActiveScope("")}
                className="px-3 py-1.5 text-xs font-medium text-eso-stone hover:text-eso-light bg-eso-charcoal/80 hover:bg-eso-charcoal border border-eso-charcoal-light rounded-lg transition-colors"
              >
                Exit Profile View
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-4 bg-eso-navy p-4 rounded-xl shadow-inner border border-eso-charcoal-light">
          <div className="flex-1 w-full flex items-center gap-2">
            <AutocompleteSearch
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              installed={installed}
              showSyntaxes={true}
            />
            <HelpButton
              topicId="search-syntax#tag-filters"
              title="Search Syntax Guide"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[140px] flex-1">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full appearance-none pl-10 pr-8 py-2 bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors cursor-pointer truncate"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <Filter className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none" />
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none text-xs">
                ▼
              </div>
            </div>

            <div className="relative min-w-[140px] flex-1">
              <select
                value={authorFilter}
                onChange={(e) => setAuthorFilter(e.target.value)}
                className="w-full appearance-none pl-10 pr-8 py-2 bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors cursor-pointer truncate"
              >
                <option value="">All Authors</option>
                {authors.map((auth) => (
                  <option key={auth} value={auth}>
                    {auth}
                  </option>
                ))}
              </select>
              <Filter className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none" />
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none text-xs">
                ▼
              </div>
            </div>

            <div className="relative min-w-[130px] flex-1">
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="w-full appearance-none pl-10 pr-8 py-2 bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors cursor-pointer truncate"
              >
                <option value="">All Sources</option>
                <option value="esoui">ESOUI</option>
                <option value="mundus">Mundus</option>
                {unmanagedCount > 0 && (
                  <option value="unmanaged">Unmanaged</option>
                )}
              </select>
              <Filter className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none" />
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none text-xs">
                ▼
              </div>
            </div>

            <div className="relative min-w-[140px] flex-1">
              <select
                aria-label="Filter by Tag"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="w-full appearance-none pl-10 pr-8 py-2 bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors cursor-pointer truncate"
              >
                <option value="">All Tags</option>
                <option value="__untagged__">Untagged (Custom)</option>
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
              <Tag className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none" />
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none text-xs">
                ▼
              </div>
            </div>

            <div className="relative min-w-[160px] flex-1">
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value)}
                className="w-full appearance-none pl-10 pr-8 py-2 bg-eso-charcoal text-eso-light rounded-lg border border-transparent focus:border-eso-gold outline-none transition-colors cursor-pointer truncate"
              >
                <option value="title-asc">Title (A-Z)</option>
                <option value="title-desc">Title (Z-A)</option>
                <option value="author-asc">Author (A-Z)</option>
                <option value="author-desc">Author (Z-A)</option>
                <option value="recently-added">Recently Installed</option>
                <option value="needs-attention">Needs Attention</option>
                <option value="enabled-first">Enabled First</option>
                <option value="disabled-first">Disabled First</option>
              </select>
              <ArrowUpDown className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none" />
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-eso-stone pointer-events-none text-xs">
                ▼
              </div>
            </div>
          </div>
        </div>

        {tagFilter && tagFilter !== "__untagged__" && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-eso-charcoal/60 border border-eso-charcoal-light rounded-xl px-4 py-2.5 text-sm">
            <div className="flex items-center gap-2 text-eso-light">
              <Tag className="w-4 h-4 text-eso-gold" />
              <span>
                Bulk actions for tag{" "}
                <strong className="text-eso-gold">{tagFilter}</strong> (
                {filteredAndSorted.length} shown)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBulkTagging || filteredAndSorted.length === 0}
                onClick={() => handleBulkToggleTag(true)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Enable Tagged
              </button>
              <button
                type="button"
                disabled={isBulkTagging || filteredAndSorted.length === 0}
                onClick={() => handleBulkToggleTag(false)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" />
                Disable Tagged
              </button>
            </div>
          </div>
        )}

        {hasActiveFilters && (
          <div className="flex justify-between items-center text-sm px-2 -mt-2">
            <span className="text-eso-stone">
              Showing {filteredAndSorted.length} of {installed.length} addons
            </span>
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 text-eso-gold hover:text-yellow-400 transition-colors"
            >
              <X className="w-4 h-4" />
              Clear Filters
            </button>
          </div>
        )}

        {filteredAndSorted.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No Addons Found"
            message="Try adjusting your search query or filters."
          />
        ) : (
          <div className="flex flex-col gap-4 pb-10 min-w-0">
            {filteredAndSorted.map((addon) => {
              if (!addon) return null;
              // Addon.InstalledPath e.g. "/path/to/AddOns/SkyShards" -> we need "SkyShards"
              const folderName = addon.installed_path
                ? String(addon.installed_path).split(/[\\/]/).pop() || ""
                : "";

              // Check for missing dependencies
              let missingDeps: string[] = [];
              if (
                Array.isArray(addon.metadata?.dependencies) &&
                addon.metadata.dependencies.length > 0
              ) {
                missingDeps = addon.metadata.dependencies.filter(
                  (dep) =>
                    typeof dep === "string" &&
                    !isDependencySatisfied(dep, installedNamesAndFolders),
                );
              }

              // Merge updates into installed addon status
              let displayStatus = addon.status;
              let updateMetadata = undefined;

              if (addon.metadata?.id && Array.isArray(updates)) {
                const availableUpdate = updates.find(
                  (u) =>
                    u.id === addon.metadata.id &&
                    u.version !== addon.metadata.version,
                );
                if (availableUpdate) {
                  displayStatus = "update_ready";
                  updateMetadata = availableUpdate;
                }
              }

              const isUpgrading =
                (addon.metadata?.id && upgradingAddons?.[addon.metadata.id]) ||
                getAddonQueueStatus(addon.metadata?.id, folderName, tasks) !==
                  undefined;

              if (isUpgrading) {
                displayStatus = "upgrading";
              }

              const addonData = addon.metadata || ({} as domain.AddonMetadata);
              const detail = folderName
                ? profileAddonDetails[folderName.toLowerCase()]
                : undefined;
              const derivedSourceTags =
                addon.source_tags && addon.source_tags.length > 0
                  ? addon.source_tags
                  : computeAddonSourceTags(
                      addonData.category,
                      addon.is_library,
                      addonData.tags,
                    );

              return (
                <div
                  key={`${addon.metadata?.id || ""}-${folderName}`}
                  className="flex flex-col gap-2"
                >
                  <AddonCard
                    addon={
                      updateMetadata
                        ? ({
                            ...addonData,
                            version: `${addonData.version} → ${updateMetadata.version}`,
                          } as domain.AddonMetadata)
                        : addonData
                    }
                    status={displayStatus}
                    folderName={folderName}
                    isEnabled={(addon as any).is_enabled ?? true}
                    tags={addon.tags || []}
                    sourceTags={derivedSourceTags}
                    onTagClick={(clickedTag) => setTagFilter(clickedTag)}
                    ruleBadge={
                      detail?.tag_rule_controlled
                        ? {
                            action: detail.matched_rule_action || "enable",
                            tags: detail.matched_rule_tags || [],
                          }
                        : null
                    }
                    isInstalling={
                      isInstalling[addon.metadata?.id || folderName]
                    }
                    onRemove={
                      addon.status !== "Unmanaged"
                        ? () => openUninstallModal(addon, folderName)
                        : undefined
                    }
                    onUpdate={
                      updateMetadata
                        ? () =>
                            useAddonStore
                              .getState()
                              .installAddon(addon.metadata?.id)
                        : undefined
                    }
                    onIgnore={
                      updateMetadata
                        ? () =>
                            useAddonStore
                              .getState()
                              .ignoreUpdate(addon.metadata?.id, true)
                        : undefined
                    }
                    onResolveConflict={
                      addon.status === "Conflict" ||
                      addon.status === "Unmanaged"
                        ? () => resolveSingleConflict(addon)
                        : undefined
                    }
                    onLink={(url) => {
                      if (folderName) {
                        useAddonStore
                          .getState()
                          .linkUnmanagedAddon(folderName, url);
                      }
                    }}
                    onClick={() => setActiveAddonDetails(addon)}
                  />
                  {missingDeps.length > 0 && (
                    <div className="mx-4 px-4 py-2 bg-red-500/25 border border-red-500/30 text-white rounded-lg text-sm flex flex-col gap-1">
                      <strong>Missing Dependencies:</strong>
                      <ul className="list-disc pl-5">
                        {missingDeps.map((dep) => (
                          <li key={dep} className="mt-2 text-sm">
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <span
                                className="truncate flex-1 min-w-0"
                                title={dep}
                              >
                                {dep}
                              </span>
                              <div className="shrink-0">
                                <DependencyResolver depName={dep} />
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                      <p className="text-white/70 text-xs mt-2">
                        Click Auto-Install to search and install missing
                        dependencies directly.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <LinkingWizardModal />
        <LinkCharactersModal
          isOpen={!!managingProfileLinks}
          onClose={() => setManagingProfileLinks(null)}
          targetProfile={managingProfileLinks}
        />
        <ProfileAddonRulesModal
          isOpen={!!managingProfileRules}
          onClose={() => {
            setManagingProfileRules(null);
            fetchInstalled();
          }}
          targetProfile={managingProfileRules}
        />
        </div>
      </AppContextMenu>
    </>
  );
}
