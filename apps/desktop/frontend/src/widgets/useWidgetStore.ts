import { create } from "zustand";
import { WidgetItemState, WidgetSize } from "./types";
import { getDefaultSurfaceLayout, getWidgetsForSurface } from "./registry";
import { useSettingsStore } from "../stores/settingsStore";
import { toast } from "react-hot-toast";

interface WidgetStoreState {
  // Surface layout overrides in local state before or during save
  customizingSurfaces: Record<string, boolean>;
  setCustomizing: (surface: string, isCustomizing: boolean) => void;

  getSurfaceLayout: (surface: string) => WidgetItemState[];
  toggleWidget: (surface: string, widgetId: string) => Promise<void>;
  moveWidget: (surface: string, widgetId: string, direction: "up" | "down") => Promise<void>;
  reorderWidgets: (surface: string, sourceId: string, targetId: string) => Promise<void>;
  resizeWidget: (surface: string, widgetId: string, size: WidgetSize) => Promise<void>;
  updateWidgetSettings: (surface: string, widgetId: string, patch: Record<string, any>) => Promise<void>;
  resetSurface: (surface: string) => Promise<void>;
}

export const useWidgetStore = create<WidgetStoreState>((set, get) => ({
  customizingSurfaces: {},

  setCustomizing: (surface: string, isCustomizing: boolean) => {
    set((state) => ({
      customizingSurfaces: {
        ...state.customizingSurfaces,
        [surface]: isCustomizing,
      },
    }));
  },

  getSurfaceLayout: (surface: string): WidgetItemState[] => {
    const config = useSettingsStore.getState().config;
    const persisted = config?.widget_layouts?.[surface]?.widgets;

    const availableWidgets = getWidgetsForSurface(surface);
    const defaults = getDefaultSurfaceLayout(surface);

    if (persisted && persisted.length > 0) {
      // Merge persisted with any newly registered widgets
      const knownIds = new Set(persisted.map((w) => w.id));
      const merged: WidgetItemState[] = persisted.map((p, idx) => ({
        id: p.id,
        visible: p.visible ?? true,
        order: p.order ?? (idx + 1) * 10,
        size: (p.size as WidgetSize) || "sm",
        settings: p.settings || {},
      }));

      // Add any new widgets for this surface not present in config
      for (const d of defaults) {
        if (!knownIds.has(d.id)) {
          merged.push(d);
        }
      }

      return merged.sort((a, b) => a.order - b.order);
    }

    // Backward-compatible fallback for dashboard
    if (surface === "dashboard" && config?.dashboard_cards && config.dashboard_cards.length > 0) {
      const legacyVisible = new Set(config.dashboard_cards);
      return defaults.map((d) => ({
        ...d,
        visible: legacyVisible.has(d.id),
      }));
    }

    return defaults;
  },

  toggleWidget: async (surface: string, widgetId: string) => {
    const current = get().getSurfaceLayout(surface);
    const updated = current.map((w) =>
      w.id === widgetId ? { ...w, visible: !w.visible } : w,
    );

    await saveSurfaceLayout(surface, updated);
  },

  moveWidget: async (surface: string, widgetId: string, direction: "up" | "down") => {
    const current = [...get().getSurfaceLayout(surface)];
    const idx = current.findIndex((w) => w.id === widgetId);
    if (idx < 0) return;

    if (direction === "up" && idx > 0) {
      const temp = current[idx];
      current[idx] = current[idx - 1];
      current[idx - 1] = temp;
    } else if (direction === "down" && idx < current.length - 1) {
      const temp = current[idx];
      current[idx] = current[idx + 1];
      current[idx + 1] = temp;
    } else {
      return;
    }

    // Recalculate orders
    const normalized = current.map((w, i) => ({
      ...w,
      order: (i + 1) * 10,
    }));

    await saveSurfaceLayout(surface, normalized);
  },

  reorderWidgets: async (surface: string, sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const current = [...get().getSurfaceLayout(surface)];
    const sourceIdx = current.findIndex((w) => w.id === sourceId);
    const targetIdx = current.findIndex((w) => w.id === targetId);
    if (sourceIdx < 0 || targetIdx < 0) return;

    const [moved] = current.splice(sourceIdx, 1);
    current.splice(targetIdx, 0, moved);

    const normalized = current.map((w, i) => ({
      ...w,
      order: (i + 1) * 10,
    }));

    await saveSurfaceLayout(surface, normalized);
  },

  resizeWidget: async (surface: string, widgetId: string, size: WidgetSize) => {
    const current = get().getSurfaceLayout(surface);
    const updated = current.map((w) =>
      w.id === widgetId ? { ...w, size } : w,
    );

    await saveSurfaceLayout(surface, updated);
  },

  updateWidgetSettings: async (surface: string, widgetId: string, patch: Record<string, any>) => {
    const current = get().getSurfaceLayout(surface);
    const updated = current.map((w) =>
      w.id === widgetId
        ? { ...w, settings: { ...(w.settings || {}), ...patch } }
        : w,
    );

    await saveSurfaceLayout(surface, updated);
  },

  resetSurface: async (surface: string) => {
    const defaults = getDefaultSurfaceLayout(surface);
    await saveSurfaceLayout(surface, defaults);
    toast.success("Widget layout reset to defaults");
  },
}));

async function saveSurfaceLayout(surface: string, widgets: WidgetItemState[]) {
  const { config, updateConfig } = useSettingsStore.getState();
  const currentLayouts = { ...(config?.widget_layouts || {}) };

  currentLayouts[surface] = {
    widgets: widgets.map((w) => ({
      id: w.id,
      visible: w.visible,
      order: w.order,
      size: w.size,
      settings: w.settings || {},
    })),
  };

  const patch: Record<string, any> = {
    widget_layouts: currentLayouts,
  };

  // Keep dashboard_cards in sync for backwards compatibility
  if (surface === "dashboard") {
    patch.dashboard_cards = widgets.filter((w) => w.visible).map((w) => w.id);
  }

  await updateConfig(patch);
}
