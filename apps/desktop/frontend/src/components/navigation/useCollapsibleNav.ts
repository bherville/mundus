import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import type { NavNode } from "./types";
import {
  collectDefaultExpandedGroupIds,
  collectGroupIds,
  findAncestorGroupIdsForPath,
  loadExpandedGroupIds,
  saveExpandedGroupIds,
} from "./utils";

export interface UseCollapsibleNavOptions {
  nodes: NavNode[];
  storageKey: string;
}

export function useCollapsibleNav({
  nodes,
  storageKey,
}: UseCollapsibleNavOptions) {
  const location = useLocation();
  const validGroupIds = useMemo(() => collectGroupIds(nodes), [nodes]);
  const defaultExpandedIds = useMemo(
    () => collectDefaultExpandedGroupIds(nodes),
    [nodes],
  );

  const [expandedIds, setExpandedIds] = useState<string[]>(() => {
    const persisted = loadExpandedGroupIds(
      storageKey,
      validGroupIds,
      defaultExpandedIds,
    );
    const activeAncestors = findAncestorGroupIdsForPath(
      nodes,
      location.pathname,
    );
    return Array.from(new Set([...persisted, ...activeAncestors]));
  });

  const prevPathnameRef = useRef(location.pathname);

  // Auto-expand parent group(s) when navigating to a new route, while allowing
  // users to manually collapse the active group afterward on the same route.
  useEffect(() => {
    if (prevPathnameRef.current === location.pathname) {
      return;
    }
    prevPathnameRef.current = location.pathname;

    const activeAncestors = findAncestorGroupIdsForPath(
      nodes,
      location.pathname,
    );
    if (activeAncestors.length === 0) {
      return;
    }

    setExpandedIds((prev) => {
      const missing = activeAncestors.filter((id) => !prev.includes(id));
      if (missing.length === 0) {
        return prev;
      }
      const next = [...prev, ...missing];
      saveExpandedGroupIds(storageKey, next);
      return next;
    });
  }, [location.pathname, nodes, storageKey]);

  const setGroupExpanded = useCallback(
    (groupId: string, nextOpen: boolean) => {
      setExpandedIds((prev) => {
        const exists = prev.includes(groupId);
        if (nextOpen && exists) return prev;
        if (!nextOpen && !exists) return prev;

        const next = nextOpen
          ? [...prev, groupId]
          : prev.filter((id) => id !== groupId);
        saveExpandedGroupIds(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

  const toggleGroup = useCallback(
    (groupId: string) => {
      setExpandedIds((prev) => {
        const next = prev.includes(groupId)
          ? prev.filter((id) => id !== groupId)
          : [...prev, groupId];
        saveExpandedGroupIds(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

  const expandAll = useCallback(() => {
    const all = Array.from(validGroupIds);
    saveExpandedGroupIds(storageKey, all);
    setExpandedIds(all);
  }, [storageKey, validGroupIds]);

  const collapseAll = useCallback(() => {
    saveExpandedGroupIds(storageKey, []);
    setExpandedIds([]);
  }, [storageKey]);

  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);

  return {
    expandedIds: expandedSet,
    isExpanded: useCallback(
      (groupId: string) => expandedSet.has(groupId),
      [expandedSet],
    ),
    setGroupExpanded,
    toggleGroup,
    expandAll,
    collapseAll,
  };
}
