import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NavNode } from "./types";
import {
  PersistedSidebarLayout,
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_LAYOUT_STORAGE_KEY,
  SIDEBAR_MIN_WIDTH,
  clampSidebarWidth,
  computeAutoSidebarWidth,
  getMaxResponsiveSidebarWidth,
  loadSidebarLayout,
  saveSidebarLayout,
} from "./sidebarLayout";

export interface UseSidebarLayoutOptions {
  nodes: NavNode[];
  resolveLabel: (node: NavNode) => string;
  language?: string;
  extraLabels?: string[];
  storageKey?: string;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

export function useSidebarLayout({
  nodes,
  resolveLabel,
  language,
  extraLabels,
  storageKey = SIDEBAR_LAYOUT_STORAGE_KEY,
}: UseSidebarLayoutOptions) {
  const [layout, setLayout] = useState<PersistedSidebarLayout>(() =>
    loadSidebarLayout(storageKey),
  );
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1024,
  );
  const [fontRevision, setFontRevision] = useState(0);
  const [isResizing, setIsResizing] = useState(false);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const persistLayout = useCallback(
    (
      updater: (prev: PersistedSidebarLayout) => PersistedSidebarLayout,
    ) => {
      setLayout((prev) => {
        const next = updater(prev);
        saveSidebarLayout(next, storageKey);
        return next;
      });
    },
    [storageKey],
  );

  // Track window width for responsive clamping
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Re-measure auto-width once web fonts finish loading
  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return;
    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) {
        setFontRevision((rev) => rev + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const extraLabelsKey = extraLabels?.filter(Boolean).join("|") ?? "";

  const autoWidth = useMemo(
    () =>
      computeAutoSidebarWidth(nodes, resolveLabel, {
        extraLabels,
      }),
    // fontRevision and language intentionally trigger re-measurement
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodes, resolveLabel, language, extraLabelsKey, fontRevision],
  );

  const maxWidth = useMemo(
    () => getMaxResponsiveSidebarWidth(viewportWidth),
    [viewportWidth],
  );

  const expandedWidth = useMemo(
    () => clampSidebarWidth(layout.customWidth ?? autoWidth, viewportWidth),
    [layout.customWidth, autoWidth, viewportWidth],
  );

  const effectiveWidth = layout.collapsed
    ? SIDEBAR_COLLAPSED_WIDTH
    : expandedWidth;

  const setCollapsed = useCallback(
    (nextCollapsed: boolean) => {
      persistLayout((prev) =>
        prev.collapsed === nextCollapsed
          ? prev
          : { ...prev, collapsed: nextCollapsed },
      );
    },
    [persistLayout],
  );

  const toggleCollapsed = useCallback(() => {
    persistLayout((prev) => ({ ...prev, collapsed: !prev.collapsed }));
  }, [persistLayout]);

  const setCustomWidth = useCallback(
    (width: number | null) => {
      persistLayout((prev) => ({
        ...prev,
        customWidth:
          width === null ? null : clampSidebarWidth(width, viewportWidth),
      }));
    },
    [persistLayout, viewportWidth],
  );

  const resetToAutoWidth = useCallback(() => {
    setCustomWidth(null);
  }, [setCustomWidth]);

  // Global Ctrl+B / Cmd+B shortcut to toggle collapsed state
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "b" &&
        !isEditableElement(e.target)
      ) {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleCollapsed]);

  // Pointer drag resizing
  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || layoutRef.current.collapsed) return;
      e.preventDefault();

      const startX = e.clientX;
      const startWidth = expandedWidth;
      setIsResizing(true);

      const previousCursor = document.body.style.cursor;
      const previousUserSelect = document.body.style.userSelect;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startX;
        const clamped = clampSidebarWidth(
          startWidth + delta,
          window.innerWidth,
        );
        setLayout((prev) => ({ ...prev, customWidth: clamped }));
      };

      const finishResize = (endEvent?: PointerEvent) => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", finishResize);
        window.removeEventListener("pointercancel", finishResize);
        document.body.style.cursor = previousCursor;
        document.body.style.userSelect = previousUserSelect;
        setIsResizing(false);

        const finalDelta = endEvent ? endEvent.clientX - startX : 0;
        const finalWidth = endEvent
          ? clampSidebarWidth(startWidth + finalDelta, window.innerWidth)
          : layoutRef.current.customWidth;

        persistLayout((prev) => ({
          ...prev,
          customWidth: finalWidth ?? prev.customWidth,
        }));
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", finishResize);
      window.addEventListener("pointercancel", finishResize);
    },
    [expandedWidth, persistLayout],
  );

  // Keyboard resizing on the separator
  const handleResizeKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (layoutRef.current.collapsed) return;
      const step = e.shiftKey ? 32 : 16;

      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          setCustomWidth(expandedWidth + step);
          break;
        case "ArrowLeft":
          e.preventDefault();
          setCustomWidth(expandedWidth - step);
          break;
        case "Home":
          e.preventDefault();
          setCustomWidth(SIDEBAR_MIN_WIDTH);
          break;
        case "End":
          e.preventDefault();
          setCustomWidth(maxWidth);
          break;
        case "Enter":
        case "0":
          e.preventDefault();
          resetToAutoWidth();
          break;
      }
    },
    [expandedWidth, maxWidth, resetToAutoWidth, setCustomWidth],
  );

  return {
    collapsed: layout.collapsed,
    customWidth: layout.customWidth,
    autoWidth,
    expandedWidth,
    effectiveWidth,
    minWidth: SIDEBAR_MIN_WIDTH,
    maxWidth,
    isResizing,
    setCollapsed,
    toggleCollapsed,
    setCustomWidth,
    resetToAutoWidth,
    handleResizePointerDown,
    handleResizeKeyDown,
  };
}
