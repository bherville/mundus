import React from "react";
import {
  LayoutDashboard,
  Package,
  Compass,
  Settings,
  Database,
  Layers,
  Activity,
  ChevronDown,
  Info,
  Inbox,
  BookOpen,
  UserRound,
  MessageSquarePlus,
  UserCheck,
} from "lucide-react";
import { useSettingsStore } from "../stores/settingsStore";
import { useQueueStore, QueueTask } from "../stores/queueStore";
import { useSocialStore } from "../stores/socialStore";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { QueueModal } from "./QueueModal";
import { TaskStatusBadge } from "./TaskComponents";
import { useTranslation } from "react-i18next";
import { PrivacyGate } from "../privacy/PrivacyGate";
import { useHelpStore } from "../stores/helpStore";
import { AppContextMenu } from "./ContextMenu";

interface SidebarProps {
  currentView: string;
  onChangeView: (view: string) => void;
  updateCount: number;
}

export function Sidebar({
  currentView,
  onChangeView,
  updateCount,
}: SidebarProps) {
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null,
  );
  const { t } = useTranslation();
  const { notifications, incomingRequests, setInboxOpen } = useSocialStore();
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

  const navItems = [
    {
      id: "dashboard",
      label: t("nav.dashboard", "Dashboard"),
      icon: LayoutDashboard,
    },
    {
      id: "installed",
      label: t("nav.myAddons"),
      icon: Package,
      badge: updateCount > 0 ? updateCount : undefined,
    },
    { id: "browse", label: t("nav.browse"), icon: Compass },
    { id: "performance", label: t("nav.impactAnalysis"), icon: Activity },
    {
      id: "backups",
      label: t("nav.backups", "Cloud Sync"),
      icon: Database,
      statusDot: needsSyncAttention,
    },
    { id: "profiles", label: t("nav.profiles"), icon: Layers },
    { id: "characters", label: t("nav.characters", "Characters"), icon: UserRound },
    { id: "queue", label: t("nav.taskQueue"), icon: Activity },
  ];

  return (
    <>
      <aside className="w-64 bg-eso-navy border-r border-eso-charcoal flex flex-col h-screen select-none">
        <div className="p-6 pb-2">
          <h1 className="text-2xl font-display text-eso-gold tracking-wider uppercase">
            Mundus
          </h1>
          <p className="text-xs text-eso-stone mt-1">ESO Addon Manager</p>
        </div>

        <div className="px-4 mt-2">
          <ContextSwitcher />
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map((item) => (
            <AppContextMenu
              key={item.id}
              includeStandard={false}
              sections={[
                {
                  id: `sidebar-nav-${item.id}`,
                  items: [
                    {
                      id: `open-${item.id}`,
                      label: t("contextMenu.openView", {
                        view: item.label,
                        defaultValue: `Open ${item.label}`,
                      }),
                      icon: item.icon,
                      onSelect: () => onChangeView(item.id),
                    },
                    {
                      id: `help-${item.id}`,
                      label: t("contextMenu.openHelpForView", {
                        view: item.label,
                        defaultValue: `Open Help for ${item.label}`,
                      }),
                      icon: BookOpen,
                      onSelect: () =>
                        useHelpStore.getState().openHelpForView(item.id),
                    },
                  ],
                },
              ]}
            >
              <button
                onClick={() => {
                  if (currentView === item.id) {
                    document
                      .getElementById("main-scroll-container")
                      ?.scrollTo({ top: 0, behavior: "smooth" });
                  } else {
                    onChangeView(item.id);
                  }
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group
              ${
                currentView === item.id
                  ? "bg-eso-charcoal text-eso-gold shadow-sm"
                  : "text-eso-light hover:bg-eso-charcoal/50 hover:text-eso-gold-dim"
              }`}
              >
                <item.icon className="w-5 h-5 opacity-80 group-hover:scale-110 transition-transform" />
                <span className="font-medium">{item.label}</span>
                {item.badge ? (
                  <span className="ml-auto bg-eso-gold text-eso-navy text-xs font-bold px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                ) : item.statusDot ? (
                  <span
                    className="ml-auto w-2 h-2 rounded-full bg-amber-400 animate-pulse"
                    title={t(
                      "nav.cloudSyncNeedsAttention",
                      "Cloud Sync requires attention",
                    )}
                    data-testid="sidebar-sync-attention-dot"
                  />
                ) : null}
              </button>
            </AppContextMenu>
          ))}
        </nav>

        <div className="px-4 mb-4">
          <QueueWidget onTaskClick={(task) => setSelectedTaskId(task.id)} />
        </div>

        <div className="p-4 mb-4 border-t border-eso-charcoal space-y-1">
          <PrivacyGate service="mundus_account">
            <button
              onClick={() => {
                window.location.hash = "#/settings/account";
              }}
              className="w-full flex items-center justify-between px-4 py-2 rounded-lg transition-colors text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
              title={
                activeAccountHandle
                  ? `Mundus Account: @${activeAccountHandle}`
                  : "Sign in to Mundus Account"
              }
            >
              <div className="flex items-center gap-3 min-w-0">
                <UserCheck className="w-4 h-4 text-eso-gold shrink-0" />
                <span className="text-xs font-medium truncate">
                  {activeAccountHandle
                    ? `@${activeAccountHandle}`
                    : t("nav.signInAccount", "Mundus Account")}
                </span>
              </div>
              {activeAccountHandle && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              )}
            </button>
          </PrivacyGate>

          <PrivacyGate service="social_sharing">
            <button
              onClick={() => setInboxOpen(true)}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg transition-colors text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
            >
              <div className="flex items-center gap-3">
                <Inbox className="w-5 h-5 text-eso-gold" />
                <span className="font-medium">{t("nav.inbox", "Inbox")}</span>
              </div>
              {unreadSocialCount > 0 && (
                <span
                  data-testid="sidebar-inbox-badge"
                  className="bg-eso-gold text-eso-navy text-xs font-bold px-2 py-0.5 rounded-full"
                >
                  {unreadSocialCount}
                </span>
              )}
            </button>
          </PrivacyGate>

          <button
            onClick={() => onChangeView("feedback")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors
            ${
              currentView === "feedback"
                ? "bg-eso-charcoal text-eso-gold"
                : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
            }`}
          >
            <MessageSquarePlus className="w-5 h-5" />
            <span className="font-medium">{t("nav.feedback", "Feedback")}</span>
          </button>

          <button
            onClick={() => onChangeView("help")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors
            ${
              currentView === "help"
                ? "bg-eso-charcoal text-eso-gold"
                : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
            }`}
          >
            <BookOpen className="w-5 h-5" />
            <span className="font-medium">{t("nav.help")}</span>
          </button>

          <button
            onClick={() => onChangeView("settings")}
            className={`w-full flex items-center gap-3 px-4 py-3 mt-2 rounded-lg transition-colors
            ${
              currentView === "settings"
                ? "bg-eso-charcoal text-eso-gold"
                : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="font-medium">{t("nav.settings")}</span>
          </button>

          <button
            onClick={() => onChangeView("about")}
            className={`w-full flex items-center gap-3 px-4 py-3 mt-2 rounded-lg transition-colors
            ${
              currentView === "about"
                ? "bg-eso-charcoal text-eso-gold"
                : "text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light"
            }`}
          >
            <Info className="w-5 h-5" />
            <span className="font-medium">{t("nav.about")}</span>
          </button>
        </div>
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
