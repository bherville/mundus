import type { LucideIcon } from "lucide-react";
import type { PrivacyServiceId } from "../../privacy/registry";

export interface NavStatusDot {
  colorClass: string;
  title?: string;
  pulse?: boolean;
  testId?: string;
}

export interface NavLinkItem {
  type: "item";
  id: string;
  /** React Router destination path (e.g. "/installed", "/settings/account"). Optional for action-only triggers like Inbox. */
  to?: string;
  /** Additional route patterns that mark this item active (e.g. "/settings/*"). */
  matchPaths?: string[];
  /** When true, marks item active only on exact match (default true unless matchPaths provided). */
  end?: boolean;
  /** When false, clicking navigates without applying active page styling (useful for utility shortcuts like Mundus Account -> /settings/account). */
  highlightActive?: boolean;
  labelKey?: string;
  defaultLabel: string;
  /** Optional runtime label override (e.g. "@handle"). */
  label?: string;
  icon?: LucideIcon;
  /** Optional key into runtime badges map, or direct numeric/string badge. */
  badgeKey?: string;
  badge?: number | string;
  badgeTestId?: string;
  statusDot?: NavStatusDot;
  privacyService?: PrivacyServiceId;
  /** Search keywords for Settings/Help filtering support. */
  keywords?: string[];
  /** Optional click handler for non-route actions (e.g., opening a drawer). */
  onSelect?: () => void;
  title?: string;
  testId?: string;
  /** Optional visual density override (e.g., compact account pill). */
  compact?: boolean;
  /** Optional view ID for help/context-menu mapping (e.g. "installed", "backups"). */
  viewId?: string;
}

export interface NavGroupItem {
  type: "group";
  id: string;
  labelKey?: string;
  defaultLabel: string;
  icon?: LucideIcon;
  defaultExpanded?: boolean;
  privacyService?: PrivacyServiceId;
  keywords?: string[];
  /** Recursive children supporting both 1-level Sidebar dropdowns and multi-level Settings trees. */
  children: NavNode[];
  testId?: string;
}

export type NavNode = NavLinkItem | NavGroupItem;

export type NavVariant = "sidebar" | "footer" | "settings";

export interface NavRuntimeBadges {
  [key: string]: number | undefined;
}
