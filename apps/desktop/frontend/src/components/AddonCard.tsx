import React, { useState } from "react";
import {
  Download,
  Trash2,
  Loader2,
  ArrowUpCircle,
  EyeOff,
  AlertTriangle,
  Clock,
  Heart,
} from "lucide-react";
import { domain } from "../../wailsjs/go/models";
import { LogError } from "../../wailsjs/runtime/runtime";
import { StatusBadge } from "./StatusBadge";
import { UnmanagedResolver } from "./UnmanagedResolver";
import { ActionMenu } from "./ActionMenu";
import { ConfirmModal } from "./ConfirmModal";
import { useAddonStore } from "../stores/addonStore";
import { useSocialStore } from "../stores/socialStore";
import { useSettingsStore } from "../stores/settingsStore";
import { isPrivacyServiceEnabled } from "../privacy/registry";
import { AppContextMenu } from "./ContextMenu";
import { buildAddonContextMenuSections } from "../utils/addonContextMenu";
import { GetAddonDetails, GetAddonShareLinks } from "../../wailsjs/go/main/App";
import { toast } from "react-hot-toast";
import {
  buildInstalledDependencyKeys,
  isDependencySatisfied,
} from "../utils/dependencies";
import { formatTimestamp } from "../utils/date";
import { ToggleSwitch, ProviderBadge } from "./UIComponents";
import { useQueueStore, getAddonQueueStatus } from "../stores/queueStore";
import { TagPill } from "./tags/TagPill";

function cleanDescription(desc: string): string {
  if (!desc) return "";
  // Strip BBCode tags
  let cleaned = desc.replace(/\[\/?([a-zA-Z0-9*]+)(?:="?[^"]*"?)?\]/g, "");
  cleaned = cleaned.replace(/\[\]/g, "");
  // Decode numeric HTML entities
  cleaned = cleaned.replace(/&#(\d+);/g, (_, dec) =>
    String.fromCharCode(parseInt(dec, 10)),
  );
  cleaned = cleaned.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  // Decode common named entities
  cleaned = cleaned
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
  return cleaned;
}

interface AddonCardProps {
  addon: domain.AddonMetadata;
  status: string; // 'installed', 'available', 'update_ready', 'Unmanaged', 'Conflict'
  isInstalling?: boolean;
  folderName?: string;
  isEnabled?: boolean;
  onInstall?: () => void;
  onRemove?: () => void;
  onUpdate?: () => void;
  onIgnore?: () => void;
  onLink?: (url: string) => void;
  onResolveConflict?: () => void;
  onClick?: () => void;
  compact?: boolean;
  tags?: string[];
  sourceTags?: string[];
  onTagClick?: (tag: string) => void;
  ruleBadge?: { action: string; tags: string[] } | null;
}

export function AddonCard({
  addon,
  status,
  isInstalling,
  folderName: propFolderName,
  isEnabled: propIsEnabled,
  onInstall,
  onRemove,
  onUpdate,
  onIgnore,
  onLink,
  onResolveConflict,
  onClick,
  compact,
  tags = [],
  sourceTags = [],
  onTagClick,
  ruleBadge = null,
}: AddonCardProps) {
  const [showReinstallModal, setShowReinstallModal] = useState(false);
  const [reinstallRemoveVars, setReinstallRemoveVars] = useState(false);
  const [showDependsOn, setShowDependsOn] = useState(false);
  const [showRequiredBy, setShowRequiredBy] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [fetchedDesc, setFetchedDesc] = useState<string | null>(null);

  const { openAuthorModal, isFollowingAuthor, selectedProvider } =
    useAddonStore();
  const config = useSettingsStore((s) => s.config);
  const socialSharingEnabled = isPrivacyServiceEnabled(config, "social_sharing");
  const tasks = useQueueStore((s) => s.tasks);
  const folderName = propFolderName || addon.id || addon.name || "";
  const queueStatus = getAddonQueueStatus(addon.id, folderName, tasks);
  const displayStatus =
    status === "upgrading" ? "upgrading" : queueStatus || status;
  const isEnabled = propIsEnabled ?? true;

  React.useEffect(() => {
    if (!addon.description && addon.id) {
      GetAddonDetails(addon.id)
        .then((details) => {
          if (details && details.description) {
            setFetchedDesc(details.description);
          }
        })
        .catch(() => {});
    }
  }, [addon.id, addon.description]);

  const displayDesc = addon.description || fetchedDesc || "";

  const toggleEnabled = async () => {
    if (isToggling) return;
    setIsToggling(true);
    const store = useAddonStore.getState();
    const newStatus = !isEnabled;
    try {
      await store.setAddonEnabled(folderName, newStatus);
      toast.success(
        `${newStatus ? "Enabled" : "Disabled"} ${addon.name}. Type /reloadui in-game to apply.`,
      );
    } catch (err: any) {
      toast.error(`Failed to toggle addon: ${err.message || err}`);
    } finally {
      setIsToggling(false);
    }
  };

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await toggleEnabled();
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

  const getContextSections = () =>
    buildAddonContextMenuSections({
      addon,
      status,
      displayStatus,
      folderName,
      isEnabled,
      isToggling,
      isInstalling,
      socialSharingEnabled,
      onViewDetails: onClick,
      onInstall,
      onUpdate,
      onToggleEnabled: status !== "available" ? toggleEnabled : undefined,
      onResolveConflict,
      onOpenFolder:
        status !== "available"
          ? () => useAddonStore.getState().openLocalFolder(folderName)
          : undefined,
      onViewWebsite: addon.url
        ? () => useAddonStore.getState().openBrowserURL(addon.url)
        : undefined,
      onViewAuthor: addon.author
        ? () =>
            openAuthorModal(
              addon.author,
              addon.provider_name || selectedProvider,
            )
        : undefined,
      onShare: addon.id ? handleShare : undefined,
      onShareWithUser: addon.id
        ? () =>
            useSocialStore.getState().openShareModal({
              kind: "addon",
              addonId: addon.id,
              addonName: addon.name,
            })
        : undefined,
      onToggleIgnore:
        status !== "available" &&
        status !== "Unmanaged" &&
        status !== "Conflict" &&
        onRemove
          ? () =>
              useAddonStore.getState().ignoreUpdate(addon.id, !addon.ignored)
          : undefined,
      onUnlink:
        folderName && !folderName.startsWith("!Mundus")
          ? () => useAddonStore.getState().unlinkAddon(folderName)
          : undefined,
      onReinstall:
        status !== "available" &&
        status !== "Unmanaged" &&
        status !== "Conflict" &&
        onRemove
          ? () => setShowReinstallModal(true)
          : undefined,
      onUninstall:
        status !== "available" &&
        status !== "Unmanaged" &&
        status !== "Conflict" &&
        onRemove
          ? () => useAddonStore.getState().openUninstallModal(addon, folderName)
          : undefined,
    });

  if (compact) {
    let compactCardStyle =
      "bg-eso-navy/50 border border-eso-charcoal rounded-lg p-3 transition-all duration-300 min-w-0 w-full";
    if (onClick) {
      compactCardStyle += " cursor-pointer hover:border-eso-gold/30";
    }

    return (
      <>
        <AppContextMenu getSections={getContextSections}>
        <div className={compactCardStyle} onClick={onClick}>
          <div className="flex items-center justify-between gap-3 min-w-0 w-full">
            <div className="min-w-0 flex-1">
              <h4
                className="text-sm font-semibold text-eso-light truncate"
                title={addon.name}
              >
                {addon.name}
              </h4>
              <div className="text-xs text-eso-stone flex items-center gap-2 mt-0.5">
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
                        <Heart className="w-3 h-3 text-red-400 fill-red-400 shrink-0" />
                      )}
                    </button>
                  ) : (
                    <span className="text-eso-light">Unknown</span>
                  )}
                </span>
                {addon.version && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-xs">v{addon.version}</span>
                  </>
                )}
                {addon.provider_name && (
                  <>
                    <span>•</span>
                    <ProviderBadge providerName={addon.provider_name} />
                  </>
                )}
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <StatusBadge status={displayStatus} />
              {displayStatus !== "upgrading" && displayStatus !== "queued" && (
                <>
                  {status === "available" && onInstall && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onInstall();
                      }}
                      disabled={isInstalling}
                      className="flex items-center justify-center p-1.5 bg-eso-gold text-eso-navy rounded-md hover:bg-yellow-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Install"
                    >
                      {isInstalling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {status === "update_ready" && onUpdate && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate();
                      }}
                      disabled={isInstalling}
                      className="flex items-center justify-center p-1.5 bg-eso-gold text-eso-navy rounded-md hover:bg-yellow-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Update"
                    >
                      {isInstalling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowUpCircle className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {status !== "available" &&
                    status !== "Unmanaged" &&
                    status !== "Conflict" &&
                    onRemove && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          useAddonStore
                            .getState()
                            .openUninstallModal(addon, folderName);
                        }}
                        className="flex items-center justify-center p-1.5 text-eso-stone hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
                        title="Uninstall"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                </>
              )}
            </div>
          </div>
        </div>
        </AppContextMenu>
      </>
    );
  }

  let cardStyle =
    displayStatus === "upgrading"
      ? "bg-eso-navy/50 border border-green-500/50 rounded-xl p-5 transition-all duration-300 group shadow-[0_0_15px_rgba(34,197,94,0.15)] animate-pulse min-w-0 w-full"
      : status === "Conflict"
        ? "bg-eso-navy/50 border border-yellow-500/50 rounded-xl p-5 hover:border-yellow-500 transition-all duration-300 group shadow-sm hover:shadow-md min-w-0 w-full"
        : "bg-eso-navy/50 border border-eso-charcoal rounded-xl p-5 hover:border-eso-gold/30 transition-all duration-300 group shadow-sm hover:shadow-md min-w-0 w-full";

  if (onClick) {
    cardStyle += " cursor-pointer";
  }

  if (!isEnabled) {
    cardStyle += " opacity-60 hover:opacity-80";
  }

  if (isToggling) {
    cardStyle += " opacity-40 pointer-events-none";
  }

  const handleDependencyClick = async (
    e: React.MouseEvent,
    depName: string,
  ) => {
    e.stopPropagation();
    const store = useAddonStore.getState();

    // 1. Check if it's already installed
    const installedAddon = store.installed.find((a) => {
      const folder = a.installed_path
        ? a.installed_path.split(/[\\/]/).pop() || ""
        : "";
      return (
        folder.toLowerCase() === depName.toLowerCase() ||
        a.manifest_name?.toLowerCase() === depName.toLowerCase() ||
        a.metadata?.name?.toLowerCase() === depName.toLowerCase() ||
        a.metadata?.id?.toLowerCase() === depName.toLowerCase()
      );
    });

    if (installedAddon) {
      store.setActiveAddonDetails(installedAddon);
      return;
    }

    // 2. Fetch details from catalog via search & getDetails
    const fetchPromise = (async () => {
      const res = await store.searchDependency(depName);
      let targetId = "";
      if (res && res.best_match_id) {
        targetId = res.best_match_id;
      } else if (res && res.results && res.results.length > 0) {
        targetId = res.results[0].UID;
      } else {
        throw new Error(`No matching addon found in catalog for "${depName}"`);
      }

      const details = await store.getAddonDetails(targetId);
      if (details) {
        store.setActiveAddonDetails(details);
      } else {
        throw new Error(`Could not load details for "${depName}"`);
      }
    })();

    toast.promise(fetchPromise, {
      loading: `Loading details for ${depName}...`,
      success: `Loaded details for ${depName}`,
      error: (err) => err.message || `Failed to load details for ${depName}`,
    });
  };

  return (
    <AppContextMenu getSections={getContextSections}>
    <div className={cardStyle} onClick={onClick}>
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 min-w-0 w-full">
        <div className="flex-1 min-w-0 w-full">
          <div className="flex items-start sm:items-center gap-3 mb-1 min-w-0 w-full">
            <h3
              className="text-lg font-semibold text-eso-light truncate flex-1 min-w-0"
              title={addon.name}
            >
              {addon.name}
            </h3>
            <div className="shrink-0 mt-1 sm:mt-0 flex items-center gap-3">
              {status !== "available" && (
                <ToggleSwitch
                  isEnabled={isEnabled}
                  isToggling={isToggling}
                  onToggle={handleToggle}
                  title={isEnabled ? "Disable Addon" : "Enable Addon"}
                />
              )}
              <StatusBadge status={displayStatus} />
            </div>
          </div>

          <div className="text-sm text-eso-stone mb-3 flex flex-wrap items-center gap-2">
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
            {addon.version && (
              <>
                <span>•</span>
                <span className="font-mono text-xs">v{addon.version}</span>
              </>
            )}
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
            {addon.provider_name && (
              <>
                <span>•</span>
                <ProviderBadge providerName={addon.provider_name} />
              </>
            )}
          </div>

          <p
            className="text-sm text-eso-stone/80 line-clamp-2 leading-relaxed"
            title={cleanDescription(displayDesc)}
          >
            {cleanDescription(displayDesc) || "No description available."}
          </p>

          {(tags.length > 0 || sourceTags.length > 0 || ruleBadge) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {(() => {
                const userSet = new Set(tags);
                const ordered: Array<{ tag: string; variant: "user" | "source" }> = [
                  ...tags.map((tag) => ({ tag, variant: "user" as const })),
                  ...sourceTags
                    .filter((t) => !userSet.has(t))
                    .map((tag) => ({ tag, variant: "source" as const })),
                ];
                const visible = ordered.slice(0, 3);
                const extraCount = ordered.length - visible.length;
                return (
                  <>
                    {visible.map(({ tag, variant }) => (
                      <TagPill
                        key={`${variant}-${tag}`}
                        tag={tag}
                        variant={variant}
                        size="sm"
                        onClick={onTagClick}
                      />
                    ))}
                    {extraCount > 0 && (
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-eso-charcoal text-eso-stone border border-eso-charcoal-light"
                        title={ordered
                          .slice(3)
                          .map((item) => item.tag)
                          .join(", ")}
                      >
                        +{extraCount}
                      </span>
                    )}
                    {ruleBadge && (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-medium rounded-full border ${
                          ruleBadge.action === "disable"
                            ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                            : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                        }`}
                        title={`Matched profile rule: ${ruleBadge.tags.join(", ")}`}
                      >
                        {ruleBadge.action === "disable"
                          ? "Disabled by rule"
                          : "Enabled by rule"}
                      </span>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* Dependency Visualization */}
          {(() => {
            const graph = useAddonStore((state) => state.dependencyGraph);
            if (!graph || !graph.nodes) return null;
            const node = graph.nodes[folderName];
            if (!node) return null;

            const dependsOn = node.dependency_dirs || [];
            const requiredBy = node.dependent_dirs || [];
            if (dependsOn.length === 0 && requiredBy.length === 0) return null;

            const installedKeys = buildInstalledDependencyKeys(
              useAddonStore.getState().installed,
            );

            return (
              <div className="mt-4 flex flex-col gap-2">
                {dependsOn.length > 0 && (
                  <div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowDependsOn(!showDependsOn);
                      }}
                      className="text-xs font-semibold text-eso-gold/80 hover:text-eso-gold transition-colors flex items-center gap-1"
                    >
                      {showDependsOn
                        ? "Hide Depends On"
                        : `Show Depends On (${dependsOn.length})`}
                    </button>
                    {showDependsOn && (
                      <div className="mt-1 text-xs bg-eso-charcoal/20 p-2 rounded border border-eso-charcoal/50">
                        <ul className="list-disc list-inside text-eso-stone space-y-0.5">
                          {dependsOn.map((dep) => {
                            const isMissing = !isDependencySatisfied(
                              dep,
                              installedKeys,
                            );
                            return (
                              <li
                                key={dep}
                                className={isMissing ? "text-red-400" : ""}
                              >
                                <button
                                  onClick={(e) => handleDependencyClick(e, dep)}
                                  className={`hover:underline text-left cursor-pointer transition-colors ${isMissing ? "hover:text-red-300" : "hover:text-eso-gold"}`}
                                >
                                  {dep}
                                </button>
                                {isMissing && (
                                  <span className="ml-1 text-red-500 text-[10px]">
                                    (Missing)
                                  </span>
                                )}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowRequiredBy(!showRequiredBy);
                      }}
                      className="text-xs font-semibold text-eso-gold/80 hover:text-eso-gold transition-colors flex items-center gap-1"
                    >
                      {showRequiredBy
                        ? "Hide Required By"
                        : `Show Required By (${requiredBy.length})`}
                    </button>
                    {showRequiredBy && (
                      <div className="mt-1 text-xs bg-eso-charcoal/20 p-2 rounded border border-eso-charcoal/50">
                        <ul className="list-disc list-inside text-eso-stone space-y-0.5">
                          {requiredBy.map((req) => (
                            <li key={req}>
                              <button
                                onClick={(e) => handleDependencyClick(e, req)}
                                className="hover:text-eso-gold hover:underline text-left cursor-pointer transition-colors"
                              >
                                {req}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        <div
          className="flex flex-col gap-2 shrink-0 w-full sm:w-[150px]"
          onClick={(e) => e.stopPropagation()}
        >
          {displayStatus === "upgrading" && (
            <button
              disabled
              className="flex items-center justify-center gap-2 px-4 py-2 bg-green-500/20 text-green-300 font-semibold rounded-lg border border-green-500/30 cursor-not-allowed w-full"
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Upgrading...</span>
            </button>
          )}

          {displayStatus === "queued" && (
            <button
              disabled
              className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-500/20 text-blue-300 font-semibold rounded-lg border border-blue-500/30 cursor-not-allowed w-full"
            >
              <Clock className="w-4 h-4 animate-pulse" />
              <span>Queued</span>
            </button>
          )}

          {displayStatus !== "upgrading" && displayStatus !== "queued" && (
            <>
              {status === "available" && onInstall && (
                <button
                  onClick={onInstall}
                  disabled={isInstalling}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isInstalling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>Install</span>
                </button>
              )}

              {status === "update_ready" && onUpdate && (
                <div className="flex flex-col gap-1">
                  <div className="flex gap-2">
                    <button
                      onClick={onUpdate}
                      disabled={isInstalling}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isInstalling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowUpCircle className="w-4 h-4" />
                      )}
                      <span>Update</span>
                    </button>
                  </div>
                  {onClick && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onClick();
                      }}
                      className="text-xs text-eso-gold/80 hover:text-eso-gold transition-colors text-center"
                    >
                      View Changes
                    </button>
                  )}
                </div>
              )}

              {status === "Conflict" && onResolveConflict && (
                <button
                  onClick={onResolveConflict}
                  disabled={isInstalling}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-yellow-500 text-eso-navy font-semibold rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Resolve Match</span>
                </button>
              )}

              {status !== "available" &&
                status !== "Unmanaged" &&
                status !== "Conflict" &&
                onRemove && (
                  <div className="flex justify-end">
                    <ActionMenu
                      status={status}
                      isIgnored={addon.ignored}
                      onUninstall={() =>
                        useAddonStore
                          .getState()
                          .openUninstallModal(addon, folderName)
                      }
                      onReinstall={() => setShowReinstallModal(true)}
                      onToggleIgnore={() =>
                        useAddonStore
                          .getState()
                          .ignoreUpdate(addon.id, !addon.ignored)
                      }
                      onViewWebsite={
                        addon.url
                          ? () =>
                              useAddonStore.getState().openBrowserURL(addon.url)
                          : undefined
                      }
                      onOpenFolder={() =>
                        useAddonStore.getState().openLocalFolder(folderName)
                      }
                      onShare={addon.id ? handleShare : undefined}
                      onShareWithUser={
                        addon.id
                          ? () =>
                              useSocialStore.getState().openShareModal({
                                kind: "addon",
                                addonId: addon.id,
                                addonName: addon.name,
                              })
                          : undefined
                      }
                      onUnlink={
                        folderName && !folderName.startsWith("!Mundus")
                          ? () => useAddonStore.getState().unlinkAddon(folderName)
                          : undefined
                      }
                    />
                  </div>
                )}

              {status === "Unmanaged" && (
                <div className="flex gap-2 items-center">
                  <UnmanagedResolver
                    addonName={addon.name || addon.id || ""}
                    folderName={folderName}
                    author={addon.author}
                    version={addon.version}
                    description={cleanDescription(displayDesc)}
                    onLink={(url: string) => {
                      if (onLink) onLink(url);
                    }}
                    isInstalling={isInstalling}
                  />
                  <ActionMenu
                    status={status}
                    onOpenFolder={() =>
                      useAddonStore.getState().openLocalFolder(folderName)
                    }
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={showReinstallModal}
        title="Reinstall Addon"
        message={`Are you sure you want to reinstall ${addon.name}? This will re-download and extract the addon.`}
        confirmText="Reinstall"
        isDestructive={true}
        onConfirm={() => {
          setShowReinstallModal(false);
          useAddonStore.getState().reinstallAddon(addon.id, reinstallRemoveVars);
        }}
        onCancel={() => setShowReinstallModal(false)}
      >
        <label className="flex items-center gap-3 mt-4 p-3 bg-eso-charcoal/30 rounded-lg cursor-pointer hover:bg-eso-charcoal/50 transition-colors border border-eso-charcoal">
          <input
            type="checkbox"
            checked={reinstallRemoveVars}
            onChange={(e) => setReinstallRemoveVars(e.target.checked)}
            className="w-5 h-5 accent-red-500 rounded border-eso-charcoal bg-eso-navy text-red-500 focus:ring-red-500 cursor-pointer"
          />
          <span className="text-sm font-medium text-eso-light">
            Delete stored variables before reinstallation
          </span>
        </label>
      </ConfirmModal>
    </div>
    </AppContextMenu>
  );
}
