import {
  LayoutDashboard,
  Package,
  PackageCheck,
  Compass,
  Users,
  Layers,
  UserRound,
  Cloud,
  Wrench,
  Activity,
  ListChecks,
  UserCheck,
  Inbox,
  Settings,
  LifeBuoy,
  BookOpen,
  MessageSquarePlus,
  Info,
} from "lucide-react";
import type { NavNode, NavStatusDot } from "./navigation";
import { ROUTES } from "../navigation/routes";

export const SIDEBAR_EXPANDED_GROUPS_STORAGE_KEY =
  "mundus.sidebar.expandedGroups.v1";

export interface BuildPrimarySidebarNodesOptions {
  syncAttentionDot?: NavStatusDot;
}

/**
 * Primary desktop sidebar navigation organized top-to-bottom by workflow tier:
 * 1. Landing Hub (Dashboard)
 * 2. Core Addon Lifecycle (Addons group)
 * 3. Characters & Profiles (Characters & Profiles group)
 * 4. Cloud Sync (standalone top-level destination)
 * 5. Tools & Maintenance (Impact Analysis, Task Queue)
 */
export function buildPrimarySidebarNodes(
  options: BuildPrimarySidebarNodesOptions = {},
): NavNode[] {
  return [
    {
      type: "item",
      id: "dashboard",
      viewId: "dashboard",
      to: ROUTES.DASHBOARD,
      labelKey: "nav.dashboard",
      defaultLabel: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      type: "group",
      id: "addons",
      labelKey: "nav.groups.addons",
      defaultLabel: "Addons",
      icon: Package,
      defaultExpanded: true,
      children: [
        {
          type: "item",
          id: "installed",
          viewId: "installed",
          to: ROUTES.INSTALLED,
          labelKey: "nav.myAddons",
          defaultLabel: "My Addons",
          icon: PackageCheck,
          badgeKey: "updates",
        },
        {
          type: "item",
          id: "browse",
          viewId: "browse",
          to: ROUTES.BROWSE,
          labelKey: "nav.browse",
          defaultLabel: "Browse",
          icon: Compass,
        },
      ],
    },
    {
      type: "group",
      id: "characters_profiles",
      labelKey: "nav.groups.charactersProfiles",
      defaultLabel: "Characters & Profiles",
      icon: Users,
      defaultExpanded: true,
      children: [
        {
          type: "item",
          id: "profiles",
          viewId: "profiles",
          to: ROUTES.PROFILES,
          labelKey: "nav.profiles",
          defaultLabel: "Addon Profiles",
          icon: Layers,
        },
        {
          type: "item",
          id: "characters",
          viewId: "characters",
          to: ROUTES.CHARACTERS,
          labelKey: "nav.characters",
          defaultLabel: "Characters",
          icon: UserRound,
        },
      ],
    },
    {
      type: "item",
      id: "backups",
      viewId: "backups",
      to: ROUTES.BACKUPS,
      labelKey: "nav.backups",
      defaultLabel: "Cloud Sync",
      icon: Cloud,
      statusDot: options.syncAttentionDot,
    },
    {
      type: "group",
      id: "tools_maintenance",
      labelKey: "nav.groups.toolsMaintenance",
      defaultLabel: "Tools & Maintenance",
      icon: Wrench,
      defaultExpanded: false,
      children: [
        {
          type: "item",
          id: "performance",
          viewId: "performance",
          to: ROUTES.PERFORMANCE,
          labelKey: "nav.impactAnalysis",
          defaultLabel: "Impact Analysis",
          icon: Activity,
        },
        {
          type: "item",
          id: "queue",
          viewId: "queue",
          to: ROUTES.QUEUE,
          labelKey: "nav.taskQueue",
          defaultLabel: "Task Queue",
          icon: ListChecks,
          badgeKey: "activeTasks",
        },
      ],
    },
  ];
}

export interface BuildFooterSidebarNodesOptions {
  activeAccountHandle?: string | null;
  signInLabel: string;
  onOpenInbox: () => void;
}

/**
 * Footer utilities & collapsible Help & Info section pinned below the main nav divider.
 */
export function buildFooterSidebarNodes({
  activeAccountHandle,
  signInLabel,
  onOpenInbox,
}: BuildFooterSidebarNodesOptions): NavNode[] {
  return [
    {
      type: "item",
      id: "account",
      to: ROUTES.SETTINGS_ACCOUNT,
      highlightActive: false,
      compact: true,
      privacyService: "mundus_account",
      label: activeAccountHandle ? `@${activeAccountHandle}` : signInLabel,
      defaultLabel: "Mundus Account",
      icon: UserCheck,
      title: activeAccountHandle
        ? `Mundus Account: @${activeAccountHandle}`
        : "Sign in to Mundus Account",
      statusDot: activeAccountHandle
        ? { colorClass: "bg-emerald-400" }
        : undefined,
    },
    {
      type: "item",
      id: "inbox",
      privacyService: "social_sharing",
      labelKey: "nav.inbox",
      defaultLabel: "Inbox",
      icon: Inbox,
      badgeKey: "unreadSocial",
      badgeTestId: "sidebar-inbox-badge",
      onSelect: onOpenInbox,
    },
    {
      type: "item",
      id: "settings",
      viewId: "settings",
      to: ROUTES.SETTINGS,
      matchPaths: ["/settings/*"],
      labelKey: "nav.settings",
      defaultLabel: "Settings",
      icon: Settings,
    },
    {
      type: "group",
      id: "help_info",
      labelKey: "nav.groups.helpInfo",
      defaultLabel: "Help & Info",
      icon: LifeBuoy,
      defaultExpanded: false,
      children: [
        {
          type: "item",
          id: "help",
          viewId: "help",
          to: ROUTES.HELP,
          matchPaths: ["/help/*"],
          labelKey: "nav.help",
          defaultLabel: "Help & Guides",
          icon: BookOpen,
        },
        {
          type: "item",
          id: "feedback",
          viewId: "feedback",
          to: ROUTES.FEEDBACK,
          labelKey: "nav.feedback",
          defaultLabel: "Feedback",
          icon: MessageSquarePlus,
        },
        {
          type: "item",
          id: "about",
          viewId: "about",
          to: ROUTES.ABOUT,
          labelKey: "nav.about",
          defaultLabel: "About",
          icon: Info,
        },
      ],
    },
  ];
}
