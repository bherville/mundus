import React from "react";
import {
  Compass,
  ArrowRight,
  SlidersHorizontal,
  HelpCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { HelpButton } from "../components/help/HelpButton";
import { WidgetGrid } from "../widgets/WidgetGrid";
import { WidgetCustomizer } from "../widgets/WidgetCustomizer";
import { useWidgetStore } from "../widgets/useWidgetStore";
import { useOnboardingStore } from "../onboarding/useOnboardingStore";

export const ALL_DASHBOARD_CARDS = [
  { id: "addons", label: "Addon Inventory & Updates", defaultVisible: true },
  { id: "context", label: "Active Environment & Profiles", defaultVisible: true },
  { id: "backups", label: "Data Protection & Backups", defaultVisible: true },
  { id: "vendors", label: "Weekly Reset Tracker", defaultVisible: true },
];

export function DashboardView() {
  const { t } = useTranslation();
  const { customizingSurfaces, setCustomizing } = useWidgetStore();
  const isCustomizeOpen = !!customizingSurfaces["dashboard"];

  const handleToggleCustomize = () => {
    setCustomizing("dashboard", !isCustomizeOpen);
  };

  const handleStartTour = () => {
    useOnboardingStore.getState().triggerFlow("dashboard_tour");
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 select-none">
      {/* Dashboard Top Header */}
      <div
        data-tour="dashboard-header"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-display text-eso-light flex items-center gap-2.5">
            <span>{t("dashboard.title", "Command Center")}</span>
            <HelpButton topicId="dashboard-and-vendors#dashboard-overview" />
          </h1>
          <p className="text-sm text-eso-stone mt-1">
            {t(
              "dashboard.subtitle",
              "Customizable at-a-glance overview of your ESO addons, profiles, and weekly resets.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleStartTour}
            className="flex items-center gap-2 px-3 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-stone hover:text-eso-light rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-eso-charcoal"
            title="Take a quick tour of the Command Center"
          >
            <HelpCircle className="w-4 h-4 text-eso-gold" />
            <span>Tour</span>
          </button>
          <button
            type="button"
            data-tour="customize-widgets"
            onClick={handleToggleCustomize}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
              isCustomizeOpen
                ? "bg-eso-gold text-eso-navy border-eso-gold shadow-sm"
                : "bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light border-eso-charcoal"
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Customize Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/browse";
            }}
            className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 text-eso-gold" />
            <span>Browse Addons</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/installed";
            }}
            className="flex items-center gap-2 px-4 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>My Addons</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Widget Customizer Drawer / Card */}
      {isCustomizeOpen && <WidgetCustomizer surface="dashboard" />}

      {/* Extensible Widget Grid */}
      <div data-tour="dashboard-grid">
        <WidgetGrid
          surface="dashboard"
          emptyStateTitle="All dashboard widgets are currently hidden"
          emptyStateDesc="You can re-enable widgets at any time by clicking Customize Dashboard above."
        />
      </div>
    </div>
  );
}
