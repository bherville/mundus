import React from "react";
import {
  Package,
  Layers,
  Database,
  CalendarClock,
  Activity,
  ListOrdered,
  Cloud,
  HardDrive,
  TableProperties,
  UserRound,
} from "lucide-react";
import { WidgetDefinition, WidgetItemState } from "./types";
import { AddonInventoryWidget } from "./builtin/AddonInventoryWidget";
import { ActiveContextWidget } from "./builtin/ActiveContextWidget";
import { DataProtectionWidget } from "./builtin/DataProtectionWidget";
import { WeeklyVendorsWidget } from "./builtin/WeeklyVendorsWidget";
import { WeeklyVendorsOptOutCard } from "../components/dashboard/WeeklyVendorsOptOutCard";
import { LoadImpactWidget } from "./builtin/LoadImpactWidget";
import { TaskQueueWidget } from "./builtin/TaskQueueWidget";
import { BackupsCloudWidget } from "./builtin/BackupsCloudWidget";
import { BackupsPolicyWidget } from "./builtin/BackupsPolicyWidget";
import { BackupsTableWidget } from "./builtin/BackupsTableWidget";
import { CharactersWidget } from "./builtin/CharactersWidget";

export const BUILTIN_WIDGETS: WidgetDefinition[] = [
  // --- Dashboard Widgets ---
  {
    id: "addons",
    surfaces: ["dashboard"],
    category: "addons",
    titleKey: "widgets.addons.title",
    defaultTitle: "Addon Inventory & Updates",
    descKey: "widgets.addons.desc",
    defaultDesc: "Total installed addons, pending updates count, and quick update scanning.",
    icon: Package,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: true,
    defaultOrder: 10,
    helpTopicId: "dashboard-and-vendors#dashboard-overview",
    component: AddonInventoryWidget,
    chrome: "card",
  },
  {
    id: "context",
    surfaces: ["dashboard"],
    category: "environment",
    titleKey: "widgets.context.title",
    defaultTitle: "Active Environment & Profiles",
    descKey: "widgets.context.desc",
    defaultDesc: "Current ESO context (Live/PTS) and role-based addon profile shortcuts.",
    icon: Layers,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: true,
    defaultOrder: 20,
    helpTopicId: "profiles-and-characters#overview",
    component: ActiveContextWidget,
    chrome: "card",
  },
  {
    id: "backups",
    surfaces: ["dashboard", "backups"],
    category: "backups",
    titleKey: "widgets.backups.title",
    defaultTitle: "Data Protection & Backups",
    descKey: "widgets.backups.desc",
    defaultDesc: "SavedVariables snapshot count, cloud sync status, and quick backup snapshots.",
    icon: Database,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: true,
    defaultOrder: 30,
    helpTopicId: "backups-and-cloud#creating-and-restoring",
    component: DataProtectionWidget,
    chrome: "card",
  },
  {
    id: "characters",
    surfaces: ["dashboard"],
    category: "environment",
    titleKey: "widgets.characters.title",
    defaultTitle: "Character Showcase",
    descKey: "widgets.characters.desc",
    defaultDesc: "Quick portrait strip of your discovered ESO characters with click-through details.",
    icon: UserRound,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: true,
    defaultOrder: 35,
    helpTopicId: "characters#overview",
    component: CharactersWidget,
    chrome: "card",
  },
  {
    id: "performance",
    surfaces: ["dashboard"],
    category: "diagnostics",
    titleKey: "widgets.performance.title",
    defaultTitle: "Load Impact & Diagnostics",
    descKey: "widgets.performance.desc",
    defaultDesc: "Addon memory usage status, startup load diagnostics, and impact analysis.",
    icon: Activity,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: false,
    defaultOrder: 40,
    helpTopicId: "performance-impact#memory-and-load-times",
    component: LoadImpactWidget,
    chrome: "card",
  },
  {
    id: "queue",
    surfaces: ["dashboard"],
    category: "queue",
    titleKey: "widgets.queue.title",
    defaultTitle: "Task Queue",
    descKey: "widgets.queue.desc",
    defaultDesc: "Real-time background tasks, downloads, and update progress.",
    icon: ListOrdered,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: false,
    defaultOrder: 50,
    helpTopicId: "queue-and-downloads#queue-management",
    component: TaskQueueWidget,
    chrome: "card",
  },
  {
    id: "vendors",
    surfaces: ["dashboard"],
    category: "vendors",
    titleKey: "widgets.vendors.title",
    defaultTitle: "Weekly Reset Tracker",
    descKey: "widgets.vendors.desc",
    defaultDesc: "Live ESO vendor stocks, reset countdowns, and item watchlist notifications.",
    icon: CalendarClock,
    defaultSize: "lg",
    supportedSizes: ["md", "lg"],
    defaultVisible: true,
    defaultOrder: 60,
    privacyServiceId: "weekly_vendors",
    privacyFallback: <WeeklyVendorsOptOutCard />,
    helpTopicId: "dashboard-and-vendors#weekly-reset-tracker",
    component: WeeklyVendorsWidget,
    chrome: "bare",
  },

  // --- Backups Surface Widgets ---
  {
    id: "backups_cloud",
    surfaces: ["backups", "dashboard"],
    category: "backups",
    titleKey: "widgets.backupsCloud.title",
    defaultTitle: "Cloud Sync & Storage",
    descKey: "widgets.backupsCloud.desc",
    defaultDesc: "Cloud provider connection and quick links to open external backup storage.",
    icon: Cloud,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: true,
    defaultOrder: 10,
    helpTopicId: "backups-and-cloud#cloud-providers",
    component: BackupsCloudWidget,
    chrome: "card",
  },
  {
    id: "backups_policy",
    surfaces: ["backups", "dashboard"],
    category: "backups",
    titleKey: "widgets.backupsPolicy.title",
    defaultTitle: "Storage & Retention",
    descKey: "widgets.backupsPolicy.desc",
    defaultDesc: "Total snapshot disk usage and auto-backup before update policies.",
    icon: HardDrive,
    defaultSize: "sm",
    supportedSizes: ["sm", "md"],
    defaultVisible: true,
    defaultOrder: 20,
    helpTopicId: "backups-and-cloud#creating-and-restoring",
    component: BackupsPolicyWidget,
    chrome: "card",
  },
  {
    id: "backups_table",
    surfaces: ["backups"],
    category: "backups",
    titleKey: "widgets.backupsTable.title",
    defaultTitle: "SavedVariables Snapshots",
    descKey: "widgets.backupsTable.desc",
    defaultDesc: "Interactive table of SavedVariables snapshots with Restore and Delete tools.",
    icon: TableProperties,
    defaultSize: "lg",
    supportedSizes: ["lg"],
    defaultVisible: true,
    defaultOrder: 30,
    helpTopicId: "backups-and-cloud#creating-and-restoring",
    component: BackupsTableWidget,
    chrome: "bare",
  },
];

const customWidgets: WidgetDefinition[] = [];

export function registerWidget(definition: WidgetDefinition) {
  const existingIdx = customWidgets.findIndex((w) => w.id === definition.id);
  if (existingIdx >= 0) {
    customWidgets[existingIdx] = definition;
  } else {
    customWidgets.push(definition);
  }
}

export function getAllWidgets(): WidgetDefinition[] {
  return [...BUILTIN_WIDGETS, ...customWidgets];
}

export function getWidgetDefinition(id: string): WidgetDefinition | undefined {
  return getAllWidgets().find((w) => w.id === id);
}

export function getWidgetsForSurface(surface: string): WidgetDefinition[] {
  return getAllWidgets().filter(
    (w) => w.surfaces.includes(surface) || w.surfaces.includes("*"),
  );
}

export function getDefaultSurfaceLayout(surface: string): WidgetItemState[] {
  const widgets = getWidgetsForSurface(surface);
  return widgets
    .sort((a, b) => a.defaultOrder - b.defaultOrder)
    .map((w, idx) => ({
      id: w.id,
      visible: w.defaultVisible,
      order: (idx + 1) * 10,
      size: w.defaultSize,
      settings: w.defaultSettings,
    }));
}
