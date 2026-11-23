import { matchPath } from "react-router";
import type {
  NavGroupItem,
  NavLinkItem,
  NavNode,
  NavRuntimeBadges,
  NavStatusDot,
} from "./types";

/**
 * Determines whether a navigation link item matches the current router pathname.
 */
export function isNavItemActive(item: NavLinkItem, pathname: string): boolean {
  if (item.highlightActive === false || !item.to) {
    return false;
  }

  const end = item.end ?? true;
  if (matchPath({ path: item.to, end }, pathname)) {
    return true;
  }

  if (item.matchPaths) {
    for (const pattern of item.matchPaths) {
      if (matchPath({ path: pattern, end: false }, pathname)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Recursively checks whether any descendant item in a group matches the pathname.
 */
export function hasActiveDescendant(
  group: NavGroupItem,
  pathname: string,
): boolean {
  for (const child of group.children) {
    if (child.type === "item") {
      if (isNavItemActive(child, pathname)) {
        return true;
      }
    } else if (hasActiveDescendant(child, pathname)) {
      return true;
    }
  }
  return false;
}

/**
 * Returns all ancestor group IDs along the branch matching the given pathname.
 * Works across arbitrary nesting depth (e.g. Sidebar 1-level or Settings multi-level).
 */
export function findAncestorGroupIdsForPath(
  nodes: NavNode[],
  pathname: string,
): string[] {
  const matched: string[] = [];

  function walk(nodeList: NavNode[], ancestors: string[]): boolean {
    for (const node of nodeList) {
      if (node.type === "item") {
        if (isNavItemActive(node, pathname)) {
          matched.push(...ancestors);
          return true;
        }
      } else {
        if (walk(node.children, [...ancestors, node.id])) {
          return true;
        }
      }
    }
    return false;
  }

  walk(nodes, []);
  return Array.from(new Set(matched));
}

/**
 * Collects all group IDs present in a navigation tree.
 */
export function collectGroupIds(nodes: NavNode[]): Set<string> {
  const ids = new Set<string>();
  function walk(nodeList: NavNode[]) {
    for (const node of nodeList) {
      if (node.type === "group") {
        ids.add(node.id);
        walk(node.children);
      }
    }
  }
  walk(nodes);
  return ids;
}

/**
 * Collects IDs of groups configured with defaultExpanded: true.
 */
export function collectDefaultExpandedGroupIds(nodes: NavNode[]): string[] {
  const ids: string[] = [];
  function walk(nodeList: NavNode[]) {
    for (const node of nodeList) {
      if (node.type === "group") {
        if (node.defaultExpanded) {
          ids.push(node.id);
        }
        walk(node.children);
      }
    }
  }
  walk(nodes);
  return ids;
}

/**
 * Computes rolled-up badge count and status indicator for a collapsed group.
 */
export function computeGroupRollup(
  group: NavGroupItem,
  badges?: NavRuntimeBadges,
): { badgeCount: number; statusDot?: NavStatusDot } {
  let badgeCount = 0;
  let statusDot: NavStatusDot | undefined;

  function walk(children: NavNode[]) {
    for (const child of children) {
      if (child.type === "item") {
        const rawBadge =
          child.badgeKey && badges ? badges[child.badgeKey] : child.badge;
        if (typeof rawBadge === "number" && rawBadge > 0) {
          badgeCount += rawBadge;
        }
        if (!statusDot && child.statusDot) {
          statusDot = child.statusDot;
        }
      } else {
        walk(child.children);
      }
    }
  }

  walk(group.children);
  return { badgeCount, statusDot };
}

/**
 * Recursively filters a navigation tree by label or keywords (for Settings/Help search).
 * Preserves matching branches and returns all matched group IDs so callers can auto-expand them.
 */
export function filterNavTree(
  nodes: NavNode[],
  query: string,
  resolveLabel: (node: NavNode) => string,
): { nodes: NavNode[]; matchedGroupIds: string[] } {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return { nodes, matchedGroupIds: [] };
  }

  const matchedGroupIds = new Set<string>();

  function matchesNode(node: NavNode): boolean {
    const label = resolveLabel(node).toLowerCase();
    if (label.includes(normalized)) {
      return true;
    }
    if (node.keywords?.some((kw) => kw.toLowerCase().includes(normalized))) {
      return true;
    }
    return false;
  }

  function filterList(list: NavNode[]): NavNode[] {
    const out: NavNode[] = [];
    for (const node of list) {
      if (node.type === "item") {
        if (matchesNode(node)) {
          out.push(node);
        }
      } else {
        const selfMatches = matchesNode(node);
        const filteredChildren = filterList(node.children);
        if (selfMatches || filteredChildren.length > 0) {
          matchedGroupIds.add(node.id);
          out.push({
            ...node,
            children: selfMatches ? node.children : filteredChildren,
          });
        }
      }
    }
    return out;
  }

  return {
    nodes: filterList(nodes),
    matchedGroupIds: Array.from(matchedGroupIds),
  };
}

/**
 * Safely reads persisted expanded group IDs from localStorage, filtering against valid IDs
 * and falling back to defaults when storage is absent, malformed, or unavailable.
 */
export function loadExpandedGroupIds(
  storageKey: string,
  validIds: Set<string>,
  defaultIds: string[],
): string[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return [...defaultIds];
    }
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) {
      return [...defaultIds];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [...defaultIds];
    }
    const sanitized: string[] = [];
    for (const entry of parsed) {
      if (typeof entry === "string" && validIds.has(entry) && !sanitized.includes(entry)) {
        sanitized.push(entry);
      }
    }
    return sanitized;
  } catch {
    return [...defaultIds];
  }
}

/**
 * Safely persists expanded group IDs to localStorage without throwing on storage errors.
 */
export function saveExpandedGroupIds(storageKey: string, ids: string[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}
