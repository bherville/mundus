import React, { useCallback, useMemo } from "react";
import { ChevronDown, BookOpen } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../stores/settingsStore";
import { useQueueStore, QueueTask } from "../stores/queueStore";
import { useSocialStore } from "../stores/socialStore";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { QueueModal } from "./QueueModal";
import { TaskStatusBadge } from "./TaskComponents";
import { useHelpStore } from "../stores/helpStore";
import { AppContextMenu } from "./ContextMenu";
import {
  CollapsibleNavTree,
  NavLinkItem,
  NavRuntimeBadges,
  useCollapsibleNav,
} from "./navigation";
import {
  SIDEBAR_EXPANDED_GROUPS_STORAGE_KEY,
  buildFooterSidebarNodes,
  buildPrimarySidebarNodes,
} from "./sidebarNavigationConfig";

interface SidebarProps {
  updateCount: number;
}

export function Sidebar({ updateCount }: SidebarProps) {
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null,
  );
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { notifications, incomingRequests, setInboxOpen } = useSocialStore();
  const { tasks } = useQueueStore();
  const accountSession = useAccountStore((s) => s.session);
  const configAccountHandle = useSettingsStore(
    (s) => s.config?.account_handle,
  );
  const activeAccountHandle = accountSession?.handle || configAccountHandle;
  const hasProfileResetNotice = useSettingsStore((s) =>
    Boolean(s.config?.social_profile_reset_notice),
  );
  const unreadSocialCount =
    notifications.filter((n) => n.status === "unread").length +
    incomingRequests.length +
    (hasProfileResetNotice ? 1 : 0);
  const needsSyncAttention = useBackupStore(
    (s) =>
      s.syncStatus?.state === "conflict" ||
      s.syncStatus?.state === "encrypted_locked",
  );

  const activeTaskCount = useMemo(
    () =>
      tasks.filter(
        (task: QueueTask) =>
          task.status === "Queued" || task.status === "Running",
      ).length,
    [tasks],
  );

  const syncAttentionDot = useMemo(
    () =>
      needsSyncAttention
        ? {
            colorClass: "bg-amber-400",
            pulse: true,
            title: t(
              "nav.cloudSyncNeedsAttention",
              "Cloud Sync requires attention",
            ),
            testId: "sidebar-sync-attention-dot",
          }
        : undefined,
    [needsSyncAttention, t],
  );

  const primaryNodes = useMemo(
    () => buildPrimarySidebarNodes({ syncAttentionDot }),
    [syncAttentionDot],
  );

  const signInAccountLabel = t("nav.signInAccount", "Mundus Account");
  const handleOpenInbox = useCallback(() => setInboxOpen(true), [setInboxOpen]);

  const footerNodes = useMemo(
    () =>
      buildFooterSidebarNodes({
        activeAccountHandle,
        signInLabel: signInAccountLabel,
        onOpenInbox: handleOpenInbox,
      }),
    [activeAccountHandle, signInAccountLabel, handleOpenInbox],
  );

  const allNodes = useMemo(
    () => [...primaryNodes, ...footerNodes],
    [primaryNodes, footerNodes],
  );

  const { expandedIds, setGroupExpanded } = useCollapsibleNav({
    nodes: allNodes,
    storageKey: SIDEBAR_EXPANDED_GROUPS_STORAGE_KEY,
  });

  const badges: NavRuntimeBadges = useMemo(
    () => ({
      updates: updateCount,
      activeTasks: activeTaskCount,
      unreadSocial: unreadSocialCount,
    }),
    [updateCount, activeTaskCount, unreadSocialCount],
  );

  const renderItemWrapper = useCallback(
    (
      item: NavLinkItem,
      element: React.ReactElement,
      resolvedLabel: string,
    ): React.ReactElement => {
      if (!item.viewId || !item.to) {
        return element;
      }
      const targetRoute = item.to;
      const viewId = item.viewId;

      return (
        <AppContextMenu
          includeStandard={false}
          sections={[
            {
              id: `sidebar-nav-${item.id}`,
              items: [
                {
                  id: `open-${item.id}`,
                  label: t("contextMenu.openView", {
                    view: resolvedLabel,
                    defaultValue: `Open ${resolvedLabel}`,
                  }),
                  icon: item.icon,
                  onSelect: () => navigate(targetRoute),
                },
                {
                  id: `help-${item.id}`,
                  label: t("contextMenu.openHelpForView", {
                    view: resolvedLabel,
                    defaultValue: `Open Help for ${resolvedLabel}`,
                  }),
                  icon: BookOpen,
                  onSelect: () =>
                    useHelpStore.getState().openHelpForView(viewId),
                },
              ],
            },
          ]}
        >
          {element}
        </AppContextMenu>
      );
    },
    [navigate, t],
  );

  return (
    <>
      <aside className="w-64 bg-eso-navy border-r border-eso-charcoal flex flex-col h-screen select-none">
        <div className="p-6 pb-2 shrink-0">
          <h1 className="text-2xl font-display text-eso-gold tracking-wider uppercase">
            Mundus
          </h1>
          <p className="text-xs text-eso-stone mt-1">ESO Addon Manager</p>
        </div>

        <div className="px-4 mt-2 shrink-0">
          <ContextSwitcher />
        </div>

        <nav
          aria-label={t("nav.primaryNavigation", "Main Navigation")}
          className="flex-1 min-h-0 overflow-y-auto px-3 space-y-1.5 mt-4 pb-2"
        >
          <CollapsibleNavTree
            nodes={primaryNodes}
            expandedIds={expandedIds}
            onToggleGroup={setGroupExpanded}
            badges={badges}
            variant="sidebar"
            renderItemWrapper={renderItemWrapper}
          />
        </nav>

        <div className="shrink-0 px-3 mb-3">
          <QueueWidget onTaskClick={(task) => setSelectedTaskId(task.id)} />
        </div>

        <nav
          aria-label={t("nav.utilityNavigation", "Utilities & Support")}
          className="shrink-0 p-3 border-t border-eso-charcoal space-y-1"
        >
          <CollapsibleNavTree
            nodes={footerNodes}
            expandedIds={expandedIds}
            onToggleGroup={setGroupExpanded}
            badges={badges}
            variant="footer"
            renderItemWrapper={renderItemWrapper}
          />
        </nav>
      </aside>
      <QueueModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
      />
    </>
  );
}

function QueueWidget({
  onTaskClick,
}: {
  onTaskClick: (task: QueueTask) => void;
}) {
  const { tasks } = useQueueStore();
  const [expanded, setExpanded] = React.useState(true);
  const { t } = useTranslation();

  const activeTasks = tasks.filter(
    (t: QueueTask) => t.status === "Queued" || t.status === "Running",
  );
  const hasTasks = tasks.length > 0;

  if (!hasTasks) return null;

  return (
    <div className="bg-eso-charcoal/30 rounded-lg border border-eso-charcoal overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {activeTasks.length > 0 ? (
            <div className="w-2 h-2 rounded-full bg-eso-gold animate-pulse" />
          ) : (
            <div className="w-2 h-2 rounded-full bg-green-500" />
          )}
          <span className="font-medium">
            {t("common.tasks")} ({activeTasks.length})
          </span>
        </div>
        <span className="text-xs">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="max-h-48 overflow-y-auto bg-eso-navy/50 p-2 space-y-2">
          {tasks
            .slice()
            .reverse()
            .map((t: QueueTask) => (
              <div
                key={t.id}
                onClick={() => onTaskClick(t)}
                className="bg-eso-charcoal rounded p-2 text-xs cursor-pointer hover:bg-eso-charcoal-light transition-colors"
              >
                <div className="flex justify-between items-start mb-1">
                  <span
                    className="font-semibold text-eso-light truncate max-w-[120px]"
                    title={t.name}
                  >
                    {t.name}
                  </span>
                  <TaskStatusBadge status={t.status} className="text-[10px]" />
                </div>
                <div className="text-eso-stone truncate" title={t.progress}>
                  {t.progress}
                </div>
                {t.error && (
                  <div className="text-red-400 mt-1 break-words line-clamp-1">
                    {t.error}
                  </div>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function ContextSwitcher() {
  const { config, activeContextName, switchContext } = useSettingsStore();
  const [isOpen, setIsOpen] = React.useState(false);

  if (!config || !config.contexts || Object.keys(config.contexts).length <= 1) {
    return null;
  }

  const contexts = Object.values(config.contexts);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-2 bg-eso-charcoal/30 border border-eso-charcoal rounded-lg hover:bg-eso-charcoal/50 transition-colors"
      >
        <span className="text-sm font-medium text-eso-light truncate">
          {activeContextName || "Default"}
        </span>
        <ChevronDown className="w-4 h-4 text-eso-stone" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-1 bg-eso-navy border border-eso-charcoal rounded-lg shadow-xl z-50 overflow-hidden">
          {contexts.map((ctx) => (
            <button
              key={ctx.name}
              onClick={() => {
                switchContext(ctx.name);
                setIsOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                activeContextName === ctx.name
                  ? "bg-eso-charcoal text-eso-gold"
                  : "text-eso-light hover:bg-eso-charcoal/50"
              }`}
            >
              {ctx.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
