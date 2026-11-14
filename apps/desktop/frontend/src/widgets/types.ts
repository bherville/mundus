import React from "react";
import { LucideIcon } from "lucide-react";
import { PrivacyServiceId } from "../privacy/registry";

export type WidgetSize = "sm" | "md" | "lg"; // sm = 1 col, md = 2 cols, lg = 3 cols (full width in 3-col grid)

export type WidgetCategory =
  | "addons"
  | "environment"
  | "backups"
  | "vendors"
  | "diagnostics"
  | "queue";

export interface WidgetRenderProps<TSettings = Record<string, any>> {
  widgetId: string;
  surface: string;
  size: WidgetSize;
  isCustomizing: boolean;
  settings: TSettings;
  updateSettings: (patch: Partial<TSettings>) => Promise<void>;
}

export interface WidgetDefinition<TSettings = Record<string, any>> {
  id: string;
  surfaces: string[]; // e.g. ["dashboard", "backups"] or ["*"] for universal
  category: WidgetCategory;
  titleKey: string;
  defaultTitle: string;
  descKey: string;
  defaultDesc: string;
  icon: LucideIcon;
  defaultSize: WidgetSize;
  supportedSizes?: WidgetSize[];
  defaultVisible: boolean;
  defaultOrder: number;
  privacyServiceId?: PrivacyServiceId;
  privacyFallback?: React.ReactNode;
  helpTopicId?: string;
  defaultSettings?: TSettings;
  component: React.ComponentType<WidgetRenderProps<TSettings>>;
  headerActions?: React.ComponentType<WidgetRenderProps<TSettings>>;
  chrome?: "card" | "bare"; // "card" wraps in standard WidgetCard with header/error boundary; "bare" lets widget render completely custom
}

export interface WidgetItemState {
  id: string;
  visible: boolean;
  order: number;
  size: WidgetSize;
  settings?: Record<string, any>;
}
