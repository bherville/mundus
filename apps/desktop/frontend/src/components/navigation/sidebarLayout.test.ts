import { describe, it, expect, beforeEach } from "vitest";
import {
  SIDEBAR_AUTO_MAX_WIDTH,
  SIDEBAR_AUTO_MIN_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  clampSidebarWidth,
  computeAutoSidebarWidth,
  getMaxResponsiveSidebarWidth,
  loadSidebarLayout,
  saveSidebarLayout,
} from "./sidebarLayout";
import {
  buildFooterSidebarNodes,
  buildPrimarySidebarNodes,
} from "../sidebarNavigationConfig";
import type { NavNode } from "./types";

describe("sidebarLayout utilities", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("computes auto width wide enough for Characters & Profiles and Tools & Maintenance without truncation", () => {
    const nodes: NavNode[] = [
      ...buildPrimarySidebarNodes(),
      ...buildFooterSidebarNodes({
        signInLabel: "Mundus Account",
        onOpenInbox: () => {},
      }),
    ];

    const autoWidth = computeAutoSidebarWidth(
      nodes,
      (node) => node.defaultLabel,
    );

    expect(autoWidth).toBeGreaterThan(256);
    expect(autoWidth).toBeGreaterThanOrEqual(SIDEBAR_AUTO_MIN_WIDTH);
    expect(autoWidth).toBeLessThanOrEqual(SIDEBAR_AUTO_MAX_WIDTH);
  });

  it("includes children of collapsed groups when computing auto width", () => {
    const nodes: NavNode[] = [
      {
        type: "group",
        id: "grp",
        defaultLabel: "Short",
        defaultExpanded: false,
        children: [
          {
            type: "item",
            id: "nested",
            to: "/nested",
            defaultLabel: "Very Long Nested Navigation Destination",
          },
        ],
      },
    ];

    const autoWidth = computeAutoSidebarWidth(
      nodes,
      (node) => node.defaultLabel,
    );
    expect(autoWidth).toBeGreaterThan(300);
    expect(autoWidth).toBeLessThanOrEqual(SIDEBAR_AUTO_MAX_WIDTH);
  });

  it("clamps sidebar width responsively across desktop and narrow viewports", () => {
    expect(getMaxResponsiveSidebarWidth(1440)).toBe(SIDEBAR_MAX_WIDTH);
    expect(getMaxResponsiveSidebarWidth(900)).toBe(378);
    expect(clampSidebarWidth(400, 900)).toBe(378);
    expect(clampSidebarWidth(120, 1200)).toBe(SIDEBAR_MIN_WIDTH);
    expect(clampSidebarWidth(500, 1440)).toBe(SIDEBAR_MAX_WIDTH);
  });

  it("loads defaults and recovers gracefully from malformed localStorage data", () => {
    expect(loadSidebarLayout("test.layout")).toEqual({
      collapsed: false,
      customWidth: null,
    });

    window.localStorage.setItem("test.layout", "{not-json");
    expect(loadSidebarLayout("test.layout")).toEqual({
      collapsed: false,
      customWidth: null,
    });

    window.localStorage.setItem(
      "test.layout",
      JSON.stringify({ collapsed: true, customWidth: 999 }),
    );
    expect(loadSidebarLayout("test.layout")).toEqual({
      collapsed: true,
      customWidth: SIDEBAR_MAX_WIDTH,
    });

    saveSidebarLayout(
      { collapsed: false, customWidth: 320 },
      "test.layout.saved",
    );
    expect(loadSidebarLayout("test.layout.saved")).toEqual({
      collapsed: false,
      customWidth: 320,
    });
  });
});
