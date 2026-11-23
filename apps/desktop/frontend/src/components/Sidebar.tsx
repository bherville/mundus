import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  ListChecks,
} from "lucide-react";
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
import { ROUTES } from "../navigation/routes";
import {
  CollapsibleNavTree,
  NavLinkItem,
  NavNode,
  NavRuntimeBadges,
  useCollapsibleNav,
  useSidebarLayout,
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
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { notifications, incomingRequests, setInboxOpen } = useSocialStore();
  const { tasks } = useQueueStore();
  const accountSession = useAccountStore((s) => s.session);
  const configAccountHandle = useSettingsStore(
    (s) => s.config?.account_handle,
  );
  const activeContextName = useSettingsStore((s) => s.activeContextName);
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

  const resolveNodeLabel = useCallback(
    (node: NavNode): string => {
      if (node.type === "item" && node.label !== undefined) {
        return node.label;
      }
      return node.labelKey
        ? t(node.labelKey, node.defaultLabel)
        : node.defaultLabel;
    },
    [t],
  );

  const extraLayoutLabels = useMemo(
    () => (activeContextName ? [activeContextName] : undefined),
    [activeContextName],
  );

  const {
    collapsed,
    effectiveWidth,
    minWidth,
    maxWidth,
    isResizing,
    toggleCollapsed,
    resetToAutoWidth,
    handleResizePointerDown,
    handleResizeKeyDown,
  } = useSidebarLayout({
    nodes: allNodes,
    resolveLabel: resolveNodeLabel,
    language: i18n.language,
    extraLabels: extraLayoutLabels,
  });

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
      <aside
        data-testid="app-sidebar"
        data-collapsed={collapsed ? "true" : "false"}
        style={{ width: `${effectiveWidth}px` }}
        className={`bg-eso-navy border-r border-eso-charcoal flex flex-col h-screen select-none shrink-0 relative ${
          isResizing
            ? ""
            : "transition-[width] duration-200 ease-out motion-reduce:transition-none"
        }`}
      >
        {collapsed ? (
          <div className="py-3 px-2 shrink-0 flex flex-col items-center border-b border-eso-charcoal/60">
            <button
              type="button"
              onClick={toggleCollapsed}
              data-testid="sidebar-expand-button"
              aria-label={t("nav.expandSidebar", "Expand sidebar")}
              title={t("nav.expandSidebarHint", "Expand sidebar (Ctrl+B)")}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-eso-gold hover:bg-eso-charcoal/70 transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="px-4 pt-5 pb-2 shrink-0 flex items-start justify-between gap-2">
            <div className="min-w-0 overflow-hidden">
              <h1 className="text-2xl font-display text-eso-gold tracking-wider uppercase truncate">
                Mundus
              </h1>
              <p className="text-xs text-eso-stone mt-1 truncate">
                ESO Addon Manager
              </p>
            </div>
            <button
              type="button"
              onClick={toggleCollapsed}
              data-testid="sidebar-collapse-button"
              aria-label={t("nav.collapseSidebar", "Collapse sidebar")}
              title={t("nav.collapseSidebarHint", "Collapse sidebar (Ctrl+B)")}
              className="p-1.5 rounded-lg text-eso-stone hover:text-eso-gold hover:bg-eso-charcoal/60 transition-colors cursor-pointer shrink-0 mt-0.5"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className={`${collapsed ? "px-2 mt-3" : "px-4 mt-2"} shrink-0`}>
          <ContextSwitcher collapsed={collapsed} />
        </div>

        <nav
          aria-label={t("nav.primaryNavigation", "Main Navigation")}
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden ${
            collapsed ? "px-2 mt-3" : "px-3 mt-4"
          } space-y-1.5 pb-2`}
        >
          <CollapsibleNavTree
            nodes={primaryNodes}
            expandedIds={expandedIds}
            onToggleGroup={setGroupExpanded}
            badges={badges}
            variant="sidebar"
            collapsed={collapsed}
            renderItemWrapper={renderItemWrapper}
          />
        </nav>

        <div className={`shrink-0 ${collapsed ? "px-2 mb-2" : "px-3 mb-3"}`}>
          <QueueWidget
            collapsed={collapsed}
            onTaskClick={(task) => setSelectedTaskId(task.id)}
            onOpenQueue={() => navigate(ROUTES.QUEUE)}
          />
        </div>

        <nav
          aria-label={t("nav.utilityNavigation", "Utilities & Support")}
          className={`shrink-0 ${
            collapsed ? "px-2 py-3" : "p-3"
          } border-t border-eso-charcoal space-y-1`}
        >
          <CollapsibleNavTree
            nodes={footerNodes}
            expandedIds={expandedIds}
            onToggleGroup={setGroupExpanded}
            badges={badges}
            variant="footer"
            collapsed={collapsed}
            renderItemWrapper={renderItemWrapper}
          />
        </nav>

        {!collapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("nav.resizeSidebar", "Resize sidebar")}
            aria-valuemin={minWidth}
            aria-valuemax={maxWidth}
            aria-valuenow={effectiveWidth}
            tabIndex={0}
            data-testid="sidebar-resize-handle"
            title={t(
              "nav.resizeSidebarHint",
              "Drag to resize sidebar (double-click to auto-fit)",
            )}
            onPointerDown={handleResizePointerDown}
            onDoubleClick={resetToAutoWidth}
            onKeyDown={handleResizeKeyDown}
            className={`absolute top-0 right-0 bottom-0 w-1.5 translate-x-1/2 z-20 cursor-col-resize group/resize focus:outline-none ${
              isResizing
                ? "bg-eso-gold/50"
                : "hover:bg-eso-gold/30 focus-visible:bg-eso-gold/40"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] transition-colors ${
                isResizing
                  ? "bg-eso-gold"
                  : "bg-transparent group-hover/resize:bg-eso-gold/80 group-focus-visible/resize:bg-eso-gold"
              }`}
            />
          </div>
        )}
      </aside>
      <QueueModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
      />
    </>
  );
}

function QueueWidget({
  collapsed,
  onTaskClick,
  onOpenQueue,
}: {
  collapsed: boolean;
  onTaskClick: (task: QueueTask) => void;
  onOpenQueue: () => void;
}) {
  const { tasks } = useQueueStore();
  const [expanded, setExpanded] = React.useState(true);
  const { t } = useTranslation();

  const activeTasks = tasks.filter(
    (t: QueueTask) => t.status === "Queued" || t.status === "Running",
  );
  const hasTasks = tasks.length > 0;

  if (!hasTasks) return null;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onOpenQueue}
        data-testid="sidebar-collapsed-queue-button"
        aria-label={`${t("common.tasks")} (${activeTasks.length})`}
        title={`${t("common.tasks")} (${activeTasks.length})`}
        className="w-10 h-10 mx-auto rounded-lg bg-eso-charcoal/40 border border-eso-charcoal hover:bg-eso-charcoal/70 transition-colors flex items-center justify-center relative cursor-pointer text-eso-stone hover:text-eso-light"
      >
        <ListChecks className="w-5 h-5 shrink-0" />
        {activeTasks.length > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-eso-gold text-eso-navy text-[10px] font-bold rounded-full flex items-center justify-center leading-none shadow">
            {activeTasks.length}
          </span>
        ) : (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-green-500" />
        )}
      </button>
    );
  }

  return (
    <div className="bg-eso-charcoal/30 rounded-lg border border-eso-charcoal overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {activeTasks.length > 0 ? (
            <div className="w-2 h-2 rounded-full bg-eso-gold animate-pulse shrink-0" />
          ) : (
            <div className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
          )}
          <span className="font-medium truncate">
            {t("common.tasks")} ({activeTasks.length})
          </span>
        </div>
        <span className="text-xs shrink-0">{expanded ? "▲" : "▼"}</span>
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
                <div className="flex justify-between items-start gap-2 mb-1">
                  <span
                    className="font-semibold text-eso-light truncate min-w-0 flex-1"
                    title={t.name}
                  >
                    {t.name}
                  </span>
                  <TaskStatusBadge status={t.status} className="text-[10px] shrink-0" />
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

function ContextSwitcher({ collapsed }: { collapsed: boolean }) {
  const { config, activeContextName, switchContext } = useSettingsStore();
  const [isOpen, setIsOpen] = React.useState(false);
  const [flyoutPos, setFlyoutPos] = React.useState({ top: 0, left: 72 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsOpen(false);
  }, [collapsed]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (!config || !config.contexts || Object.keys(config.contexts).length <= 1) {
    return null;
  }

  const contexts = Object.values(config.contexts);
  const currentLabel = activeContextName || "Default";
  const shortLabel = currentLabel.slice(0, 3).toUpperCase();

  const handleToggle = () => {
    if (!isOpen && collapsed && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setFlyoutPos({ top: rect.top, left: rect.right + 8 });
    }
    setIsOpen((prev) => !prev);
  };

  if (collapsed) {
    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-expanded={isOpen}
          title={currentLabel}
          aria-label={currentLabel}
          data-testid="sidebar-context-switcher"
          className="w-10 h-10 mx-auto flex items-center justify-center bg-eso-charcoal/40 border border-eso-charcoal rounded-lg hover:bg-eso-charcoal/70 transition-colors text-[11px] font-bold tracking-wider text-eso-gold cursor-pointer"
        >
          {shortLabel}
        </button>

        {isOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={menuRef}
              style={{ top: `${flyoutPos.top}px`, left: `${flyoutPos.left}px` }}
              className="fixed z-50 min-w-[180px] bg-eso-navy border border-eso-charcoal-light rounded-lg shadow-2xl overflow-hidden py-1"
            >
              {contexts.map((ctx) => (
                <button
                  key={ctx.name}
                  type="button"
                  onClick={() => {
                    switchContext(ctx.name);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-sm transition-colors cursor-pointer ${
                    activeContextName === ctx.name
                      ? "bg-eso-charcoal text-eso-gold"
                      : "text-eso-light hover:bg-eso-charcoal/50"
                  }`}
                >
                  {ctx.name}
                </button>
              ))}
            </div>,
            document.body,
          )}
      </>
    );
  }

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        data-testid="sidebar-context-switcher"
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-eso-charcoal/30 border border-eso-charcoal rounded-lg hover:bg-eso-charcoal/50 transition-colors cursor-pointer"
      >
        <span className="text-sm font-medium text-eso-light truncate">
          {currentLabel}
        </span>
        <ChevronDown className="w-4 h-4 text-eso-stone shrink-0" />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          className="absolute top-full left-0 w-full mt-1 bg-eso-navy border border-eso-charcoal rounded-lg shadow-xl z-50 overflow-hidden"
        >
          {contexts.map((ctx) => (
            <button
              key={ctx.name}
              type="button"
              onClick={() => {
                switchContext(ctx.name);
                setIsOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-sm transition-colors cursor-pointer ${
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
