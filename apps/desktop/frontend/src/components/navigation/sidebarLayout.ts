import type { NavNode } from "./types";

export const SIDEBAR_LAYOUT_STORAGE_KEY = "mundus.sidebar.layout.v1";

export const SIDEBAR_COLLAPSED_WIDTH = 64;
export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 440;
export const SIDEBAR_AUTO_MIN_WIDTH = 240;
export const SIDEBAR_AUTO_MAX_WIDTH = 360;
export const MAIN_CONTENT_MIN_WIDTH = 480;
export const SIDEBAR_MAX_VIEWPORT_RATIO = 0.42;

export interface PersistedSidebarLayout {
  collapsed: boolean;
  customWidth: number | null;
}

export interface ComputeAutoSidebarWidthOptions {
  /** Additional single-line labels rendered in the sidebar (e.g. active context name). */
  extraLabels?: string[];
  /** Custom text width measurer (defaults to Canvas 2D with heuristic fallback). */
  measureText?: (text: string, font: string, fontSizePx: number) => number;
}

const DEFAULT_SIDEBAR_LAYOUT: PersistedSidebarLayout = {
  collapsed: false,
  customWidth: null,
};

let cachedMeasureContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureContext !== undefined) {
    return cachedMeasureContext;
  }
  if (
    typeof document === "undefined" ||
    (typeof navigator !== "undefined" && /\bjsdom\b/i.test(navigator.userAgent))
  ) {
    cachedMeasureContext = null;
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    cachedMeasureContext = canvas.getContext("2d");
  } catch {
    cachedMeasureContext = null;
  }
  return cachedMeasureContext;
}

/**
 * Estimates rendered text width in pixels using Canvas 2D when available
 * and a proportional character-width heuristic in headless/jsdom environments.
 */
export function measureTextWidthPx(
  text: string,
  font = '500 16px "Inter", system-ui, sans-serif',
  fontSizePx = 16,
): number {
  if (!text) return 0;

  const ctx = getMeasureContext();
  if (ctx) {
    ctx.font = font;
    const measured = ctx.measureText(text).width;
    if (Number.isFinite(measured) && measured > 0) {
      return measured;
    }
  }

  // Fallback for environments without Canvas 2D (e.g. jsdom unit tests)
  let total = 0;
  for (const ch of text) {
    if (ch === " ") {
      total += fontSizePx * 0.28;
    } else if ("ilIjtfr.,:;!'|".includes(ch)) {
      total += fontSizePx * 0.34;
    } else if ("mwMW@&".includes(ch)) {
      total += fontSizePx * 0.82;
    } else if (ch >= "A" && ch <= "Z") {
      total += fontSizePx * 0.66;
    } else {
      total += fontSizePx * 0.54;
    }
  }
  return total;
}

/**
 * Computes the maximum sidebar width allowed for a given viewport width so
 * the main content panel retains adequate horizontal room.
 */
export function getMaxResponsiveSidebarWidth(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return SIDEBAR_MAX_WIDTH;
  }
  const ratioCap = Math.floor(viewportWidth * SIDEBAR_MAX_VIEWPORT_RATIO);
  const contentCap = viewportWidth - MAIN_CONTENT_MIN_WIDTH;
  return Math.max(
    SIDEBAR_MIN_WIDTH,
    Math.min(SIDEBAR_MAX_WIDTH, ratioCap, contentCap),
  );
}

/**
 * Clamps a sidebar width into valid min/max and responsive viewport bounds.
 */
export function clampSidebarWidth(
  width: number,
  viewportWidth?: number,
): number {
  if (!Number.isFinite(width)) {
    return SIDEBAR_AUTO_MIN_WIDTH;
  }
  const maxAllowed =
    viewportWidth !== undefined
      ? getMaxResponsiveSidebarWidth(viewportWidth)
      : SIDEBAR_MAX_WIDTH;
  return Math.round(Math.max(SIDEBAR_MIN_WIDTH, Math.min(maxAllowed, width)));
}

/**
 * Computes an automatic sidebar width tailored to all navigation menu labels
 * (including children of currently collapsed groups) so text does not truncate.
 */
export function computeAutoSidebarWidth(
  nodes: NavNode[],
  resolveLabel: (node: NavNode) => string,
  options: ComputeAutoSidebarWidthOptions = {},
): number {
  const measure = options.measureText ?? measureTextWidthPx;

  // Shared outer container chrome:
  // nav px-3 (24) + right border (1) + custom scrollbar allowance (8) = 33
  const CONTAINER_CHROME_PX = 33;
  // Breathing buffer so slightly wider glyph metrics never trigger ellipsis
  const SAFETY_BUFFER_PX = 16;

  let maxRequiredWidth = SIDEBAR_AUTO_MIN_WIDTH;

  const walk = (list: NavNode[], depth: number) => {
    // Nested container adds ml-5 (20) + pl-3 (12) + border-l (1) = 33px per depth
    const indentPx = depth * 33;

    for (const node of list) {
      const label = resolveLabel(node);
      const isCompact = node.type === "item" && Boolean(node.compact);
      const fontSizePx = isCompact ? 12 : depth > 0 ? 14 : 16;
      const font = `500 ${fontSizePx}px "Inter", system-ui, sans-serif`;
      const textWidth = Math.ceil(measure(label, font, fontSizePx));

      const iconWidth = isCompact || depth > 0 ? 16 : 20;
      const buttonHorizontalPadding = 24; // px-3 on both sides
      const iconGap = 12; // gap-3

      let trailingWidth = 0;
      if (node.type === "group") {
        // gap-3 (12) + ChevronDown (16) + rolled-up badge/dot allowance (28)
        trailingWidth = 12 + 16 + 28;
      } else if (node.badgeKey || node.badge !== undefined) {
        // gap-3 (12) + badge pill (28)
        trailingWidth = 12 + 28;
      } else if (node.statusDot) {
        // gap-3 (12) + status dot (8)
        trailingWidth = 12 + 8;
      }

      const rowWidth =
        CONTAINER_CHROME_PX +
        indentPx +
        buttonHorizontalPadding +
        iconWidth +
        iconGap +
        textWidth +
        trailingWidth +
        SAFETY_BUFFER_PX;

      if (rowWidth > maxRequiredWidth) {
        maxRequiredWidth = rowWidth;
      }

      if (node.type === "group") {
        walk(node.children, depth + 1);
      }
    }
  };

  walk(nodes, 0);

  if (options.extraLabels) {
    for (const extra of options.extraLabels) {
      if (!extra) continue;
      const textWidth = Math.ceil(
        measure(extra, '500 14px "Inter", system-ui, sans-serif', 14),
      );
      // Context switcher: px-4 outer (32) + px-3 inner (24) + chevron (16) + gap (12) + border (2) + buffer (12)
      const switcherWidth = 32 + 24 + 16 + 12 + 2 + textWidth + 12;
      if (switcherWidth > maxRequiredWidth) {
        maxRequiredWidth = switcherWidth;
      }
    }
  }

  return Math.max(
    SIDEBAR_AUTO_MIN_WIDTH,
    Math.min(SIDEBAR_AUTO_MAX_WIDTH, Math.ceil(maxRequiredWidth)),
  );
}

/**
 * Safely loads persisted sidebar layout state from localStorage.
 */
export function loadSidebarLayout(
  storageKey: string = SIDEBAR_LAYOUT_STORAGE_KEY,
): PersistedSidebarLayout {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { ...DEFAULT_SIDEBAR_LAYOUT };
    }
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return { ...DEFAULT_SIDEBAR_LAYOUT };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_SIDEBAR_LAYOUT };
    }
    const record = parsed as Record<string, unknown>;
    const collapsed =
      typeof record.collapsed === "boolean" ? record.collapsed : false;
    const customWidth =
      typeof record.customWidth === "number" &&
      Number.isFinite(record.customWidth)
        ? Math.round(
            Math.max(
              SIDEBAR_MIN_WIDTH,
              Math.min(SIDEBAR_MAX_WIDTH, record.customWidth),
            ),
          )
        : null;

    return { collapsed, customWidth };
  } catch {
    return { ...DEFAULT_SIDEBAR_LAYOUT };
  }
}

/**
 * Safely persists sidebar layout state to localStorage without throwing on errors.
 */
export function saveSidebarLayout(
  layout: PersistedSidebarLayout,
  storageKey: string = SIDEBAR_LAYOUT_STORAGE_KEY,
): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(storageKey, JSON.stringify(layout));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}
