import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import {
  getWidgetsForSurface,
  registerWidget,
  getAllWidgets,
  getDefaultSurfaceLayout,
} from "./registry";
import { useWidgetStore } from "./useWidgetStore";
import { WidgetGrid } from "./WidgetGrid";
import { WidgetCustomizer } from "./WidgetCustomizer";
import { WidgetErrorBoundary } from "./WidgetErrorBoundary";
import { useSettingsStore } from "../stores/settingsStore";
import { LayoutDashboard } from "lucide-react";
import "../i18n/config";

describe("Widget System", () => {
  const mockUpdateConfig = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({
      config: {
        setup_complete: true,
        widget_layouts: {},
        dashboard_cards: ["addons", "context", "backups", "vendors"],
      } as any,
      updateConfig: mockUpdateConfig,
    });
  });

  describe("Widget Registry", () => {
    it("returns widgets registered for dashboard surface", () => {
      const dashboardWidgets = getWidgetsForSurface("dashboard");
      const ids = dashboardWidgets.map((w) => w.id);

      expect(ids).toContain("addons");
      expect(ids).toContain("context");
      expect(ids).toContain("backups");
      expect(ids).toContain("vendors");
    });

    it("returns widgets registered for backups surface", () => {
      const backupsWidgets = getWidgetsForSurface("backups");
      const ids = backupsWidgets.map((w) => w.id);

      expect(ids).toContain("backups");
      expect(ids).toContain("backups_cloud");
      expect(ids).toContain("backups_policy");
      expect(ids).toContain("backups_table");
    });

    it("allows registering and retrieving dynamic custom widgets", () => {
      registerWidget({
        id: "custom_notes",
        surfaces: ["custom_surface"],
        category: "diagnostics",
        titleKey: "widgets.customNotes.title",
        defaultTitle: "Player Notes",
        descKey: "widgets.customNotes.desc",
        defaultDesc: "Custom player notes widget",
        icon: LayoutDashboard,
        defaultSize: "sm",
        defaultVisible: true,
        defaultOrder: 10,
        component: () => <div>Custom Notes Content</div>,
      });

      const customWidgets = getWidgetsForSurface("custom_surface");
      expect(customWidgets.some((w) => w.id === "custom_notes")).toBe(true);
    });
  });

  describe("useWidgetStore Actions", () => {
    it("toggles widget visibility and updates config", async () => {
      const { toggleWidget } = useWidgetStore.getState();

      await toggleWidget("dashboard", "addons");

      expect(mockUpdateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          dashboard_cards: ["context", "backups", "vendors"],
          widget_layouts: expect.any(Object),
        }),
      );
    });

    it("moves widget order up and down", async () => {
      const { moveWidget } = useWidgetStore.getState();

      await moveWidget("dashboard", "context", "up");

      expect(mockUpdateConfig).toHaveBeenCalled();
    });

    it("resizes widget column span", async () => {
      const { resizeWidget } = useWidgetStore.getState();

      await resizeWidget("dashboard", "addons", "md");

      expect(mockUpdateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          widget_layouts: expect.objectContaining({
            dashboard: expect.objectContaining({
              widgets: expect.arrayContaining([
                expect.objectContaining({ id: "addons", size: "md" }),
              ]),
            }),
          }),
        }),
      );
    });

    it("reorders widgets via drag and drop", async () => {
      const { reorderWidgets } = useWidgetStore.getState();

      await reorderWidgets("dashboard", "addons", "vendors");

      expect(mockUpdateConfig).toHaveBeenCalled();
    });
  });

  describe("WidgetGrid & ErrorBoundary Components", () => {
    it("renders empty state when all widgets are hidden", () => {
      const allWidgets = getDefaultSurfaceLayout("dashboard");
      useSettingsStore.setState({
        config: {
          widget_layouts: {
            dashboard: {
              widgets: allWidgets.map((w) => ({ ...w, visible: false })),
            },
          },
        } as any,
        updateConfig: mockUpdateConfig,
      });

      render(<WidgetGrid surface="dashboard" />);

      expect(
        screen.getByText("All widgets are currently hidden"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Restore Default Widgets"),
      ).toBeInTheDocument();
    });

    it("catches rendering errors in WidgetErrorBoundary gracefully", () => {
      const CrashingWidget = () => {
        throw new Error("Simulated widget explosion");
      };

      // Suppress console.error in test
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      render(
        <WidgetErrorBoundary widgetTitle="Crash Test">
          <CrashingWidget />
        </WidgetErrorBoundary>,
      );

      expect(screen.getByText("Widget Error: Crash Test")).toBeInTheDocument();
      expect(screen.getByText("Simulated widget explosion")).toBeInTheDocument();
      expect(screen.getByText("Retry")).toBeInTheDocument();

      consoleErrorSpy.mockRestore();
    });

    it("renders customizer with toggle and size controls", () => {
      render(<WidgetCustomizer surface="dashboard" />);

      expect(
        screen.getByText("Customize Visible Widgets"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Reset to Defaults"),
      ).toBeInTheDocument();
    });
  });
});
