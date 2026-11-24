import React, { useEffect, useState } from "react";
import {
  X,
  Download,
  Trash2,
  FolderOpen,
  ExternalLink,
  Loader2,
  ArrowUpCircle,
  AlertTriangle,
  RefreshCw,
  FileText,
  ChevronDown,
  ChevronRight,
  Search,
  ScrollText,
  HardDrive,
  Network,
  Boxes,
  Heart,
  Share2,
  Image as ImageIcon,
  Send,
  Copy,
  Unlink,
  Tag,
} from "lucide-react";
import { Menu, MenuButton, MenuItems, MenuItem } from "@headlessui/react";
import { useSettingsStore } from "../stores/settingsStore";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useSocialStore } from "../stores/socialStore";
import { useHelpStore } from "../stores/helpStore";
import { domain } from "../../wailsjs/go/models";
import { LogError } from "../../wailsjs/runtime/runtime";
import { GetAddonDetails, GetAddonShareLinks } from "../../wailsjs/go/main/App";
import { StatusBadge } from "./StatusBadge";
import { DependencyResolver } from "./DependencyResolver";
import { ProviderBadge, ToggleSwitch } from "./UIComponents";
import { PrivacyGate } from "../privacy/PrivacyGate";
import { usePrivacyService } from "../privacy/usePrivacyService";
import { AddonScreenshotGallery } from "./AddonScreenshotGallery";
import { HelpButton } from "./help/HelpButton";
import { TagInput } from "./tags/TagInput";
import { TagPill } from "./tags/TagPill";
import {
  ADDON_TAG_PRESETS,
  computeAddonSourceTags,
  matchesTagRule,
  mergeEffectiveTags,
} from "./tags/tagUtils";
import {
  parseChangelogVersions,
  ChangelogEntry,
} from "../utils/changelogParser";
import {
  buildInstalledDependencyKeys,
  isDependencySatisfied,
} from "../utils/dependencies";
import { formatTimestamp } from "../utils/date";
import { AddonReferenceChip } from "./AddonReferenceChip";
import { useInstalledAddonLookup } from "../hooks/useInstalledAddonLookup";
import {
  getAddonFolderName,
  getAvailableAddonUpdate,
} from "../utils/addonMatcher";
import ReactMarkdown from "react-markdown";
import { toast } from "react-hot-toast";

function bbCodeToMarkdown(desc: string): string {
  if (!desc) return "";
  let md = desc;

  // Basic BBCode replacements
  md = md.replace(/\[b\]([\s\S]*?)\[\/b\]/gi, "**$1**");
  md = md.replace(/\[i\]([\s\S]*?)\[\/i\]/gi, "*$1*");

  // Strip unsupported tags safely
  md = md.replace(/\[color="?(.*?)"?\]([\s\S]*?)\[\/color\]/gi, "$2");
  md = md.replace(/\[u\]([\s\S]*?)\[\/u\]/gi, "$1");

  // URLs
  md = md.replace(/\[url\](.*?)\[\/url\]/gi, "[$1]($1)");
  md = md.replace(/\[url="?(.*?)"?\]([\s\S]*?)\[\/url\]/gi, "[$2]($1)");

  // Images
  md = md.replace(/\[img\](.*?)\[\/img\]/gi, "![]($1)");

  // Lists
  md = md.replace(/\[list\]([\s\S]*?)\[\/list\]/gi, "$1");
  md = md.replace(/\[\*\]/gi, "- ");
  md = md.replace(/^[ \t]*\[\]/gim, "- ");

  // Spoilers
  md = md.replace(/\[spoiler(?:="?(.*?)"?)?\]/gi, (_, title) => {
    return title ? `\n\n**Spoiler: ${title}**\n\n` : `\n\n**Spoiler:**\n\n`;
  });
  md = md.replace(/\[\/spoiler\]/gi, "\n\n---\n\n");

  // Quotes
  md = md.replace(/\[quote(?:="?(.*?)"?)?\]([\s\S]*?)\[\/quote\]/gi, "> $2");

  // Code
  md = md.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, "```\n$1\n```");

  // Strip remaining known BBCodes just in case
  md = md.replace(
    /\[\/?(size|font|center|left|right|justify)(?:="?[^"]*"?)?\]/gi,
    "",
  );

  // Decode numeric HTML entities
  md = md.replace(/&#(\d+);/g, (_, dec) =>
    String.fromCharCode(parseInt(dec, 10)),
  );
  md = md.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  md = md
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");

  return md;
}

export function AddonDetailsModal() {
  const {
    activeAddonDetails,
    setActiveAddonDetails,
    installed,
    updates,
    isInstalling,
    installAddon,
    removeAddon,
    openUninstallModal,
    reinstallAddon,
    openLocalFolder,
    openBrowserURL,
    dependencyGraph,
    resolveSingleConflict,
    setSearchQuery,
    openAuthorModal,
    isFollowingAuthor,
    selectedProvider,
    uninstallModal,
    depModal,
    activeScope,
    setAddonTags,
  } = useAddonStore();

  const profiles = useProfileStore((state) => state.profiles);
  const shareModalTarget = useSocialStore((state) => state.shareModalTarget);
  const isHelpDrawerOpen = useHelpStore((state) => state.isDrawerOpen);

  const isChildOverlayOpen =
    uninstallModal.isOpen ||
    depModal.isOpen ||
    Boolean(shareModalTarget) ||
    isHelpDrawerOpen;

  const [isVisible, setIsVisible] = useState(false);
  const [changeLog, setChangeLog] = useState<string | null>(null);
  const [parsedChangelog, setParsedChangelog] = useState<ChangelogEntry[]>([]);
  const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);
  const [isLoadingChangelog, setIsLoadingChangelog] = useState(false);
  const [fetchedDescription, setFetchedDescription] = useState<string | null>(
    null,
  );
  const [fetchedProviderName, setFetchedProviderName] = useState<string | null>(
    null,
  );
  const [isChangeLogExpanded, setIsChangeLogExpanded] = useState(true);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(true);
  const [isLocalDetailsExpanded, setIsLocalDetailsExpanded] = useState(false);
  const [isRequiredByExpanded, setIsRequiredByExpanded] = useState(false);
  const [isDependenciesExpanded, setIsDependenciesExpanded] = useState(false);
  const [isSavingTags, setIsSavingTags] = useState(false);
  const [fetchedScreenshots, setFetchedScreenshots] = useState<
    domain.AddonScreenshot[]
  >([]);
  const { isEnabled: loadRemoteMedia } = usePrivacyService("remote_media");
  const { updatesById, resolveAddon } = useInstalledAddonLookup();

  useEffect(() => {
    if (activeAddonDetails) {
      // Small delay to allow CSS transition to trigger
      requestAnimationFrame(() => setIsVisible(true));
    } else {
      setIsVisible(false);
    }
  }, [activeAddonDetails]);

  // Fetch changelog when the details pane opens
  useEffect(() => {
    if (!activeAddonDetails) {
      setChangeLog(null);
      setFetchedProviderName(null);
      setFetchedScreenshots([]);
      return;
    }

    const addonId =
      "metadata" in activeAddonDetails &&
      (activeAddonDetails as domain.Addon).metadata
        ? (activeAddonDetails as domain.Addon).metadata.id
        : (activeAddonDetails as domain.AddonMetadata).id;

    if (!addonId) return;

    setIsLoadingChangelog(true);
    setChangeLog(null);
    setFetchedDescription(null);
    setFetchedScreenshots([]);

    // Call the Wails-bound GetAddonDetails method
    GetAddonDetails(addonId)
      .then((details: domain.AddonMetadata) => {
        setChangeLog(details.changelog || "");
        setFetchedDescription(details.description || "");
        setFetchedScreenshots(details.screenshots || []);
        if (details.provider_name) {
          setFetchedProviderName(details.provider_name);
        }
        if (details.changelog) {
          let parsed = parseChangelogVersions(
            details.changelog,
            details.version || addon.version,
          );
          if (parsed.length > 1) {
            parsed = parsed.filter((e) => e.version !== "Overview");
          }
          setParsedChangelog(parsed);
          setSelectedVersionIndex(0);
        } else {
          setParsedChangelog([]);
        }
        setIsLoadingChangelog(false);
      })
      .catch(() => {
        setChangeLog("");
        setFetchedDescription("");
        setFetchedProviderName(null);
        setParsedChangelog([]);
        setFetchedScreenshots([]);
        setIsLoadingChangelog(false);
      });
  }, [activeAddonDetails]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => setActiveAddonDetails(null), 300); // Wait for transition
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isChildOverlayOpen) {
        handleClose();
      }
    };
    if (activeAddonDetails) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeAddonDetails, isChildOverlayOpen]);

  if (!activeAddonDetails) return null;

  const isInstalledAddon = "installed_path" in activeAddonDetails;
  const rawAddon = isInstalledAddon
    ? (activeAddonDetails as domain.Addon).metadata
    : (activeAddonDetails as domain.AddonMetadata);

  const installedAddon =
    resolveAddon(rawAddon.id) || resolveAddon(rawAddon.name);

  const localInfo = isInstalledAddon
    ? (activeAddonDetails as domain.Addon)
    : installedAddon || null;
  const addon = rawAddon;
  const addonUrl = addon.url || "";
  const changelogUrl = addon.changelog_url || "";
  const providerName = addon.provider_name || fetchedProviderName || "";
  const folderName = localInfo
    ? getAddonFolderName(localInfo)
    : addon.name || addon.id || "";
  const isEnabled = localInfo ? ((localInfo as any).is_enabled ?? true) : true;
  const userTags = localInfo?.tags || [];
  const sourceTags =
    localInfo?.source_tags && localInfo.source_tags.length > 0
      ? localInfo.source_tags
      : computeAddonSourceTags(addon.category, localInfo?.is_library, addon.tags);
  const effectiveTags = mergeEffectiveTags(userTags, sourceTags);

  const allAddonTags = Array.from(
    new Set(
      installed.flatMap((a) => [
        ...(a.tags || []),
        ...(a.source_tags || []),
      ]),
    ),
  ).sort();

  const activeProfile =
    activeScope && activeScope.startsWith("profile:")
      ? profiles.find((p) => p.id === activeScope.replace("profile:", "")) || null
      : null;

  const matchedRuleSummaries = profiles
    .filter((p) => Array.isArray(p.addon_tag_rules) && p.addon_tag_rules.length > 0)
    .map((p) => {
      let lastMatched: { action: string; tags: string[] } | null = null;
      for (const rule of p.addon_tag_rules || []) {
        if (matchesTagRule(effectiveTags, rule.tags, rule.match_mode || "all")) {
          lastMatched = { action: rule.action, tags: rule.tags || [] };
        }
      }
      return lastMatched ? { profile: p, rule: lastMatched } : null;
    })
    .filter((item): item is { profile: (typeof profiles)[number]; rule: { action: string; tags: string[] } } =>
      Boolean(item),
    );

  const handleTagsChange = async (nextTags: string[]) => {
    const addonKey = folderName || addon.id || addon.name;
    if (!addonKey) return;
    setIsSavingTags(true);
    try {
      const res = await setAddonTags(addonKey, nextTags, false);
      if (res?.affected_profiles && res.affected_profiles.length > 0) {
        toast.success(
          `Updated tags (${res.affected_profiles.length} profile${res.affected_profiles.length === 1 ? "" : "s"} match rules — sync profiles to apply to characters)`,
        );
      }
    } catch (err: any) {
      toast.error(`Failed to update tags: ${err.message || err}`);
    } finally {
      setIsSavingTags(false);
    }
  };
  const screenshots =
    fetchedScreenshots.length > 0
      ? fetchedScreenshots
      : addon.screenshots || [];

  const isPublicUrl = (url?: string, name?: string) => {
    if (!url) return false;
    if (name?.toLowerCase() === "mundus") return false;
    try {
      const u = new URL(url);
      return (
        (u.protocol === "http:" || u.protocol === "https:") &&
        !url.includes("manifest.json")
      );
    } catch {
      return false;
    }
  };

  const handleShare = async () => {
    if (!addon?.id) return;
    try {
      const links = await GetAddonShareLinks(addon.id);
      await navigator.clipboard.writeText(links.web);
      toast.success("Share link copied to clipboard!");
    } catch (err: any) {
      LogError(`Failed to generate share link: ${err}`);
      toast.error(`Failed to share: ${err.message || String(err)}`);
    }
  };

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const newStatus = !isEnabled;
    try {
      await useAddonStore.getState().setAddonEnabled(folderName, newStatus);
      toast.success(
        `${newStatus ? "Enabled" : "Disabled"} ${addon.name}. Type /reloadui in-game to apply.`,
      );

      // Update the active item state directly so the toggle updates immediately
      setActiveAddonDetails({
        ...activeAddonDetails,
        is_enabled: newStatus,
      } as any);
    } catch (err: any) {
      toast.error(`Failed to toggle addon: ${err.message || err}`);
    }
  };

  // Calculate status and update info
  let status = localInfo ? localInfo.status : "available";
  const updateMetadata = getAvailableAddonUpdate(
    localInfo || { installed_path: "", metadata: addon },
    updatesById,
  );
  if (updateMetadata) {
    status = "update_ready";
  }

  const isAddonInstalling = isInstalling[addon.id || folderName];

  // Dependencies
  const installedNamesAndFolders = buildInstalledDependencyKeys(installed);

  let missingDeps: string[] = [];
  if (addon.dependencies && addon.dependencies.length > 0) {
    missingDeps = addon.dependencies.filter(
      (dep) => dep && !isDependencySatisfied(dep, installedNamesAndFolders),
    );
  }

  // Dependents (from graph)
  let requiredBy: string[] = [];
  if (
    dependencyGraph &&
    dependencyGraph.nodes &&
    dependencyGraph.nodes[folderName]
  ) {
    requiredBy = dependencyGraph.nodes[folderName].dependent_dirs || [];
  }

  return (
    <div className="fixed inset-0 z-[100] flex justify-end overflow-hidden">
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-eso-navy/80 backdrop-blur-sm transition-opacity duration-300 ${isVisible ? "opacity-100" : "opacity-0"}`}
        onClick={() => {
          if (!isChildOverlayOpen) {
            handleClose();
          }
        }}
      />

      {/* Drawer */}
      <div
        className={`relative w-full max-w-2xl h-full bg-eso-charcoal shadow-2xl border-l border-eso-charcoal-light flex flex-col transition-transform duration-300 ease-in-out transform ${isVisible ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex justify-between items-start p-6 border-b border-eso-charcoal-light bg-eso-navy/50">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-display text-eso-light truncate">
                {addon.name}
              </h2>
              <HelpButton topicId="managing-addons#updating-and-pinning" />
              {addonUrl && (
                <button
                  onClick={() => openBrowserURL(addonUrl)}
                  className="text-eso-stone hover:text-eso-light transition-colors shrink-0 mt-1"
                  title="View Website"
                >
                  <ExternalLink className="w-5 h-5" />
                </button>
              )}
              {addon.id && (
                <Menu as="div" className="relative inline-block text-left">
                  <MenuButton
                    className="text-eso-stone hover:text-eso-gold transition-colors shrink-0 mt-1 p-0.5 rounded-lg"
                    title="Share Addon"
                  >
                    <Share2 className="w-5 h-5" />
                  </MenuButton>

                  <MenuItems
                    transition
                    className="absolute right-0 mt-2 w-48 origin-top-right rounded-xl bg-eso-navy border border-eso-charcoal shadow-xl ring-1 ring-black ring-opacity-5 focus:outline-none z-50 p-1 transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0 divide-y divide-eso-charcoal/40"
                  >
                    <div className="py-0.5">
                      <MenuItem>
                        <button
                          onClick={handleShare}
                          className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white text-left"
                        >
                          <Copy className="w-4 h-4 text-eso-gold" />
                          Copy Share Link
                        </button>
                      </MenuItem>
                      <PrivacyGate service="social_sharing">
                        <MenuItem>
                          <button
                            onClick={() =>
                              useSocialStore.getState().openShareModal({
                                kind: "addon",
                                addonId: addon.id,
                                addonName: addon.name,
                              })
                            }
                            className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-eso-stone hover:text-white hover:bg-eso-charcoal transition-colors data-[focus]:bg-eso-charcoal data-[focus]:text-white text-left"
                          >
                            <Send className="w-4 h-4 text-eso-gold" />
                            Share with User...
                          </button>
                        </MenuItem>
                      </PrivacyGate>
                    </div>
                  </MenuItems>
                </Menu>
              )}
              {status !== "available" && (
                <ToggleSwitch
                  isEnabled={isEnabled}
                  onToggle={handleToggle}
                  title={isEnabled ? "Disable Addon" : "Enable Addon"}
                  className="mt-1"
                />
              )}
              <StatusBadge status={status} />
            </div>
            <div className="text-sm text-eso-stone flex flex-wrap items-center gap-2">
              <span>
                By{" "}
                {addon.author ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openAuthorModal(
                        addon.author,
                        addon.provider_name || selectedProvider,
                      );
                    }}
                    className="text-eso-light hover:text-eso-gold transition-colors hover:underline cursor-pointer inline-flex items-center gap-1 font-medium"
                  >
                    <span>{addon.author}</span>
                    {isFollowingAuthor(
                      addon.provider_name || selectedProvider,
                      addon.author,
                    ) && (
                      <Heart className="w-3.5 h-3.5 text-red-400 fill-red-400 shrink-0" />
                    )}
                  </button>
                ) : (
                  <span className="text-eso-light">Unknown</span>
                )}
              </span>
              <span>•</span>
              <span className="font-mono text-xs">
                v{addon.version}
                {updateMetadata && (
                  <span className="text-eso-gold ml-1">
                    → {updateMetadata.version}
                  </span>
                )}
              </span>
              {addon.last_updated && (
                <>
                  <span>•</span>
                  <span className="font-mono text-xs">
                    {formatTimestamp(addon.last_updated)}
                  </span>
                </>
              )}
              {addon.category && (
                <>
                  <span>•</span>
                  <span className="text-eso-light">{addon.category}</span>
                </>
              )}
              {providerName && (
                <>
                  <span>•</span>
                  <ProviderBadge providerName={providerName} />
                </>
              )}
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-eso-navy/30 p-4 rounded-xl border border-eso-charcoal-light">
            <div className="flex flex-wrap gap-3">
              {status === "available" && (
                <button
                  onClick={() => {
                    if (addon.id) installAddon(addon.id);
                  }}
                  disabled={isAddonInstalling || !addon.id}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50"
                >
                  {isAddonInstalling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Install Addon
                </button>
              )}

              {status === "update_ready" && updateMetadata && (
                <button
                  onClick={() => {
                    if (addon.id) installAddon(addon.id);
                  }}
                  disabled={isAddonInstalling}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50"
                >
                  {isAddonInstalling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowUpCircle className="w-4 h-4" />
                  )}
                  Update to v{updateMetadata.version}
                </button>
              )}

              {status === "Conflict" && installedAddon && (
                <button
                  onClick={() => {
                    resolveSingleConflict(installedAddon);
                    handleClose();
                  }}
                  disabled={isAddonInstalling}
                  className="flex items-center gap-2 px-4 py-2 bg-yellow-500 text-eso-navy font-semibold rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Resolve Match
                </button>
              )}

              {status !== "available" &&
                status !== "Unmanaged" &&
                status !== "Conflict" && (
                  <>
                    <button
                      onClick={() => {
                        if (addon.id) reinstallAddon(addon.id, false);
                      }}
                      disabled={isAddonInstalling}
                      className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal-light text-eso-light font-semibold rounded-lg hover:bg-eso-charcoal transition-colors disabled:opacity-50"
                    >
                      {isAddonInstalling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      Reinstall
                    </button>
                    <button
                      onClick={() => {
                        if (addon) {
                          openUninstallModal(addon, folderName);
                        }
                      }}
                      disabled={isAddonInstalling}
                      className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 font-semibold rounded-lg hover:bg-red-500/20 transition-colors border border-red-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      Uninstall
                    </button>
                    {folderName && !folderName.startsWith("!Mundus") && (
                      <button
                        onClick={async () => {
                          await useAddonStore.getState().unlinkAddon(folderName);
                          setActiveAddonDetails(null);
                        }}
                        disabled={isAddonInstalling}
                        className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal-light text-eso-light font-semibold rounded-lg hover:bg-eso-charcoal transition-colors disabled:opacity-50"
                      >
                        <Unlink className="w-4 h-4 text-eso-gold" />
                        Unlink Addon
                      </button>
                    )}
                  </>
                )}
            </div>

            <div className="flex flex-wrap gap-3">
              {(isInstalledAddon || status !== "available") && folderName && (
                <button
                  onClick={() => openLocalFolder(folderName)}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal-light text-eso-light font-semibold rounded-lg hover:bg-eso-charcoal transition-colors"
                >
                  <FolderOpen className="w-4 h-4" />
                  Local Folder
                </button>
              )}
            </div>
          </div>

          {/* Addon Tags */}
          {(localInfo || sourceTags.length > 0) && (
            <section className="bg-eso-navy/25 p-4 rounded-xl border border-eso-charcoal-light space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-eso-gold" />
                  <h3 className="text-sm font-semibold text-eso-light">
                    Tags
                  </h3>
                  <HelpButton
                    topicId="managing-addons#addon-tags"
                    title="Addon Tags Guide"
                  />
                </div>
                {isSavingTags && (
                  <span className="text-xs text-eso-stone flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Saving...
                  </span>
                )}
              </div>

              {sourceTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-eso-stone mr-1">
                    Source metadata:
                  </span>
                  {sourceTags.map((tag) => (
                    <TagPill
                      key={`src-${tag}`}
                      tag={tag}
                      variant="source"
                      size="sm"
                      onClick={(clickedTag) => {
                        setSearchQuery(`tag:${clickedTag}`);
                        handleClose();
                      }}
                    />
                  ))}
                </div>
              )}

              {localInfo && (
                <div className="space-y-1.5">
                  <label className="text-[11px] text-eso-stone block">
                    Your custom tags (press Enter or select a preset):
                  </label>
                  <TagInput
                    tags={userTags}
                    onChange={handleTagsChange}
                    presets={[...ADDON_TAG_PRESETS]}
                    existingTags={allAddonTags}
                    placeholder="Add custom tag (e.g. essential, role:tank, environment:pvp)..."
                    disabled={isSavingTags}
                  />
                </div>
              )}

              {matchedRuleSummaries.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-eso-stone">
                  <span className="font-medium text-eso-light/80">
                    Profile rules:
                  </span>
                  {matchedRuleSummaries.map(({ profile: p, rule }) => (
                    <span
                      key={p.id}
                      className={`px-2 py-0.5 rounded border text-[11px] ${
                        activeProfile?.id === p.id
                          ? "bg-purple-500/20 text-purple-200 border-purple-500/40"
                          : "bg-eso-charcoal text-eso-stone border-eso-charcoal-light"
                      }`}
                    >
                      {p.name}:{" "}
                      <strong
                        className={
                          rule.action === "enable"
                            ? "text-emerald-300"
                            : "text-amber-300"
                        }
                      >
                        {rule.action}
                      </strong>{" "}
                      ({rule.tags.join(", ")})
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          <AddonScreenshotGallery
            screenshots={screenshots}
            openBrowserURL={openBrowserURL}
          />

          {/* Change Log */}
          {addon.id && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={() => setIsChangeLogExpanded(!isChangeLogExpanded)}
                  className="flex items-center gap-2 text-lg font-semibold text-eso-light hover:text-eso-gold transition-colors"
                >
                  <ScrollText className="w-5 h-5 text-eso-gold" />
                  <span>Change Log</span>
                  {isChangeLogExpanded ? (
                    <ChevronDown className="w-4 h-4 text-eso-stone" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-eso-stone" />
                  )}
                </button>
                {parsedChangelog.length > 1 && (
                  <>
                    <select
                      className="ml-2 bg-eso-navy border border-eso-charcoal-light text-eso-light text-sm rounded px-2 py-1 focus:outline-none focus:border-eso-gold transition-colors"
                      value={selectedVersionIndex}
                      onChange={(e) =>
                        setSelectedVersionIndex(Number(e.target.value))
                      }
                    >
                      {parsedChangelog.map((entry, idx) => {
                        let displayVersion = entry.version;
                        if (displayVersion === "Overview" && idx === 0) {
                          const targetVersion = updateMetadata
                            ? updateMetadata.version
                            : addon.version;
                          const targetExists = parsedChangelog.some(
                            (e, i) => i !== 0 && e.version === targetVersion,
                          );
                          if (!targetExists) {
                            displayVersion = targetVersion;
                          }
                        }
                        const isCurrent = addon.version === displayVersion;
                        const isUpdate =
                          updateMetadata?.version === displayVersion;
                        let label = displayVersion;
                        if (isCurrent) label += " (Current)";
                        if (isUpdate) label += " (Update)";
                        return (
                          <option key={idx} value={idx}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                    {(() => {
                      const selectedEntry =
                        parsedChangelog[selectedVersionIndex];
                      if (!selectedEntry) return null;

                      let displayVersion = selectedEntry.version;
                      if (
                        displayVersion === "Overview" &&
                        selectedVersionIndex === 0
                      ) {
                        const targetVersion = updateMetadata
                          ? updateMetadata.version
                          : addon.version;
                        const targetExists = parsedChangelog.some(
                          (e, i) => i !== 0 && e.version === targetVersion,
                        );
                        if (!targetExists) {
                          displayVersion = targetVersion;
                        }
                      }

                      if (addon.version === displayVersion) {
                        return (
                          <span className="ml-2 text-xs bg-eso-charcoal-light text-eso-stone px-2 py-0.5 rounded border border-eso-charcoal">
                            Current Version
                          </span>
                        );
                      } else if (updateMetadata?.version === displayVersion) {
                        return (
                          <span className="ml-2 text-xs bg-eso-gold/20 text-eso-gold px-2 py-0.5 rounded border border-eso-gold/30">
                            Next Update
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </>
                )}
                {isPublicUrl(changelogUrl, providerName) && (
                  <div className="ml-auto flex items-center">
                    <button
                      onClick={() => openBrowserURL(changelogUrl)}
                      className="text-eso-stone hover:text-eso-light transition-colors"
                      title="View Change Log"
                    >
                      <span className="ml-2 text-eso-stone/80 text-sm flex items-center gap-1 cursor-pointer">
                        <span>View Change Log</span>
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </span>
                    </button>
                  </div>
                )}
              </div>
              {isChangeLogExpanded && (
                <div className="text-sm text-eso-stone/90 leading-relaxed bg-eso-navy/30 p-4 rounded-xl border border-eso-charcoal-light break-words space-y-4">
                  {isLoadingChangelog ? (
                    <div className="flex items-center gap-2 text-eso-stone py-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading changelog...</span>
                    </div>
                  ) : parsedChangelog.length > 0 ? (
                    <ReactMarkdown
                      components={{
                        a: ({ node, href, ...props }) => (
                          <a
                            className="text-eso-gold hover:underline font-medium cursor-pointer"
                            href={href}
                            onClick={(e) => {
                              e.preventDefault();
                              if (href) openBrowserURL(href);
                            }}
                            {...props}
                          />
                        ),
                        ul: ({ node, ...props }) => (
                          <ul className="list-disc pl-5 space-y-1" {...props} />
                        ),
                        ol: ({ node, ...props }) => (
                          <ol
                            className="list-decimal pl-5 space-y-1"
                            {...props}
                          />
                        ),
                        h1: ({ node, ...props }) => (
                          <h1
                            className="text-xl font-bold text-eso-light mt-4 mb-2"
                            {...props}
                          />
                        ),
                        h2: ({ node, ...props }) => (
                          <h2
                            className="text-lg font-bold text-eso-light mt-4 mb-2"
                            {...props}
                          />
                        ),
                        h3: ({ node, ...props }) => (
                          <h3
                            className="text-md font-bold text-eso-light mt-3 mb-1"
                            {...props}
                          />
                        ),
                        p: ({ node, ...props }) => (
                          <p className="whitespace-pre-wrap" {...props} />
                        ),
                        blockquote: ({ node, ...props }) => (
                          <blockquote
                            className="border-l-4 border-eso-charcoal-light pl-4 italic opacity-80"
                            {...props}
                          />
                        ),
                        code: ({ node, ...props }) => (
                          <code
                            className="bg-eso-charcoal px-1 py-0.5 rounded text-eso-gold/90 font-mono text-xs"
                            {...props}
                          />
                        ),
                        pre: ({ node, ...props }) => (
                          <pre
                            className="bg-eso-charcoal p-3 rounded-lg overflow-x-auto text-eso-gold/90 font-mono text-xs [&_code]:bg-transparent [&_code]:p-0 [&_code]:rounded-none"
                            {...props}
                          />
                        ),
                        img: ({ node, ...props }) => {
                          if (!loadRemoteMedia) {
                            return (
                              <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-eso-charcoal/60 rounded border border-eso-charcoal text-eso-stone text-xs my-1">
                                <ImageIcon className="w-3.5 h-3.5 text-eso-gold" />
                                <span>
                                  [Remote image hidden by Privacy settings]
                                </span>
                              </span>
                            );
                          }
                          return (
                            <img
                              className="max-w-full h-auto rounded"
                              {...props}
                            />
                          );
                        },
                      }}
                    >
                      {bbCodeToMarkdown(
                        parsedChangelog[selectedVersionIndex]?.content ||
                          changeLog ||
                          "",
                      )}
                    </ReactMarkdown>
                  ) : (
                    <p className="text-eso-stone/60 italic">
                      No changelog available for this addon.
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Description */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <button
                onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                className="flex items-center gap-2 text-lg font-semibold text-eso-light hover:text-eso-gold transition-colors"
              >
                <FileText className="w-5 h-5 text-eso-gold" />
                <span>Description</span>
                {isDescriptionExpanded ? (
                  <ChevronDown className="w-4 h-4 text-eso-stone" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-eso-stone" />
                )}
              </button>
            </div>
            {isDescriptionExpanded && (
              <div className="text-sm text-eso-stone/90 leading-relaxed bg-eso-navy/30 p-4 rounded-xl border border-eso-charcoal-light break-words space-y-4">
                <ReactMarkdown
                  components={{
                    a: ({ node, href, ...props }) => (
                      <a
                        className="text-eso-gold hover:underline font-medium cursor-pointer"
                        href={href}
                        onClick={(e) => {
                          e.preventDefault();
                          if (href) openBrowserURL(href);
                        }}
                        {...props}
                      />
                    ),
                    ul: ({ node, ...props }) => (
                      <ul className="list-disc pl-5 space-y-1" {...props} />
                    ),
                    ol: ({ node, ...props }) => (
                      <ol className="list-decimal pl-5 space-y-1" {...props} />
                    ),
                    h1: ({ node, ...props }) => (
                      <h1
                        className="text-xl font-bold text-eso-light mt-4 mb-2"
                        {...props}
                      />
                    ),
                    h2: ({ node, ...props }) => (
                      <h2
                        className="text-lg font-bold text-eso-light mt-4 mb-2"
                        {...props}
                      />
                    ),
                    h3: ({ node, ...props }) => (
                      <h3
                        className="text-md font-bold text-eso-light mt-3 mb-1"
                        {...props}
                      />
                    ),
                    p: ({ node, ...props }) => (
                      <p className="whitespace-pre-wrap" {...props} />
                    ),
                    blockquote: ({ node, ...props }) => (
                      <blockquote
                        className="border-l-4 border-eso-charcoal-light pl-4 italic opacity-80"
                        {...props}
                      />
                    ),
                    code: ({ node, ...props }) => (
                      <code
                        className="bg-eso-charcoal px-1 py-0.5 rounded text-eso-gold/90 font-mono text-xs"
                        {...props}
                      />
                    ),
                    pre: ({ node, ...props }) => (
                      <pre
                        className="bg-eso-charcoal p-3 rounded-lg overflow-x-auto text-eso-gold/90 font-mono text-xs [&_code]:bg-transparent [&_code]:p-0 [&_code]:rounded-none"
                        {...props}
                      />
                    ),
                    img: ({ node, ...props }) => {
                      if (!loadRemoteMedia) {
                        return (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-eso-charcoal/60 rounded border border-eso-charcoal text-eso-stone text-xs my-1">
                            <ImageIcon className="w-3.5 h-3.5 text-eso-gold" />
                            <span>
                              [Remote image hidden by Privacy settings]
                            </span>
                          </span>
                        );
                      }
                      return (
                        <img className="max-w-full h-auto rounded" {...props} />
                      );
                    },
                  }}
                >
                  {bbCodeToMarkdown(fetchedDescription || addon.description) ||
                    "No description provided."}
                </ReactMarkdown>
              </div>
            )}
          </section>

          {/* Dependencies & Dependents Grid */}
          {(addon.dependencies?.length > 0 || requiredBy.length > 0) && (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {addon.dependencies && addon.dependencies.length > 0 && (
                <div>
                  <button
                    onClick={() =>
                      setIsDependenciesExpanded(!isDependenciesExpanded)
                    }
                    className="flex items-center gap-2 text-lg font-semibold text-eso-light hover:text-eso-gold transition-colors mb-3"
                  >
                    <Boxes className="w-5 h-5 text-eso-gold" />
                    <span>Dependencies</span>
                    {isDependenciesExpanded ? (
                      <ChevronDown className="w-4 h-4 text-eso-stone" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-eso-stone" />
                    )}
                  </button>
                  {isDependenciesExpanded && (
                    <div className="bg-eso-navy/30 rounded-xl border border-eso-charcoal-light overflow-hidden">
                      <ul className="divide-y divide-eso-charcoal-light">
                        {addon.dependencies.map((dep) => {
                          const isMissing = missingDeps.includes(dep);
                          const matchedDep = isMissing
                            ? null
                            : resolveAddon(dep, undefined, {
                                matchNormalizedLibSuffix: true,
                              });
                          return (
                            <li
                              key={dep}
                              className="p-3 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                {matchedDep ? (
                                  <AddonReferenceChip
                                    identifier={dep}
                                    matchedAddon={matchedDep}
                                    updatesById={updatesById}
                                    onOpenDetails={(target) =>
                                      setActiveAddonDetails(target)
                                    }
                                  />
                                ) : (
                                  <>
                                    <span
                                      className={`block truncate ${isMissing ? "text-red-400" : "text-eso-light"}`}
                                    >
                                      {dep}
                                    </span>
                                    {isMissing && (
                                      <span className="text-xs text-red-500">
                                        Missing
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  onClick={() => {
                                    setSearchQuery(`depends:${dep}`);
                                    handleClose();
                                  }}
                                  className="text-eso-stone hover:text-eso-gold transition-colors"
                                  title={`Search for addons depending on ${dep}`}
                                >
                                  <Search className="w-4 h-4" />
                                </button>
                                {isMissing && (
                                  <DependencyResolver depName={dep} />
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {requiredBy.length > 0 && (
                <div>
                  <button
                    onClick={() =>
                      setIsRequiredByExpanded(!isRequiredByExpanded)
                    }
                    className="flex items-center gap-2 text-lg font-semibold text-eso-light hover:text-eso-gold transition-colors mb-3"
                  >
                    <span>Required By</span>
                    {isRequiredByExpanded ? (
                      <ChevronDown className="w-4 h-4 text-eso-stone" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-eso-stone" />
                    )}
                  </button>
                  {isRequiredByExpanded && (
                    <div className="bg-eso-navy/30 rounded-xl border border-eso-charcoal-light p-3">
                      <div className="flex flex-wrap gap-2">
                        {requiredBy.map((req) => (
                          <AddonReferenceChip
                            key={req}
                            identifier={req}
                            matchedAddon={resolveAddon(req)}
                            updatesById={updatesById}
                            onOpenDetails={(target) =>
                              setActiveAddonDetails(target)
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Local Metadata */}
          {localInfo && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={() =>
                    setIsLocalDetailsExpanded(!isLocalDetailsExpanded)
                  }
                  className="flex items-center gap-2 text-lg font-semibold text-eso-light hover:text-eso-gold transition-colors"
                >
                  <HardDrive className="w-5 h-5 text-eso-gold" />
                  <span>Local Details</span>
                  {isLocalDetailsExpanded ? (
                    <ChevronDown className="w-4 h-4 text-eso-stone" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-eso-stone" />
                  )}
                </button>
              </div>
              {isLocalDetailsExpanded && (
                <div className="bg-eso-navy/30 p-4 rounded-xl border border-eso-charcoal-light space-y-3 text-sm">
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-eso-stone">Installation Path:</span>
                    <span
                      className="col-span-2 text-eso-light font-mono truncate"
                      title={localInfo.installed_path}
                    >
                      {localInfo.installed_path}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <span className="text-eso-stone">Management Status:</span>
                    <span className="col-span-2 text-eso-light">
                      {localInfo.status !== "Unmanaged"
                        ? "Managed by Mundus"
                        : "Unmanaged (External)"}
                    </span>
                  </div>

                  {/* Performance Metrics */}
                  {(localInfo as any).load_metrics && (
                    <div className="mt-4 pt-3 border-t border-eso-charcoal-light">
                      <h4 className="text-sm font-semibold text-eso-gold mb-2">
                        Performance Impact Metrics
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        <span className="text-eso-stone">Impact Level:</span>
                        <span className="col-span-2 font-bold text-eso-light">
                          {(localInfo as any).load_metrics.impact_level} (Score:{" "}
                          {(localInfo as any).load_metrics.impact_score})
                        </span>

                        <span className="text-eso-stone">SavedVars Size:</span>
                        <span className="col-span-2 text-eso-light">
                          {(
                            (localInfo as any).load_metrics.sv_size_bytes / 1024
                          ).toFixed(1)}{" "}
                          KB
                        </span>

                        <span className="text-eso-stone">Lua File Count:</span>
                        <span className="col-span-2 text-eso-light">
                          {(localInfo as any).load_metrics.lua_file_count}
                        </span>

                        <span className="text-eso-stone">
                          Measured Load Time:
                        </span>
                        <span className="col-span-2 text-eso-light">
                          {(localInfo as any).load_metrics.measured_load_ms
                            ? `${(localInfo as any).load_metrics.measured_load_ms} ms`
                            : "N/A (Profiler not installed)"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
