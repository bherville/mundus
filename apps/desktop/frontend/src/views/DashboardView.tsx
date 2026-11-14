import React, { useState } from "react";
import {
  Package,
  Layers,
  Database,
  ArrowRight,
  RefreshCw,
  Plus,
  Compass,
  SlidersHorizontal,
  CalendarClock,
  Eye,
  EyeOff,
  Check,
  RotateCcw,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAddonStore } from "../stores/addonStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useBackupStore } from "../stores/backupStore";
import { PrivacyGate } from "../privacy/PrivacyGate";
import { WeeklyVendorsSection } from "../components/dashboard/WeeklyVendorsSection";
import { WeeklyVendorsOptOutCard } from "../components/dashboard/WeeklyVendorsOptOutCard";
import { HelpButton } from "../components/help/HelpButton";
import { toast } from "react-hot-toast";

export const ALL_DASHBOARD_CARDS = [
  { id: "addons", label: "Addon Inventory & Updates", defaultVisible: true },
  { id: "context", label: "Active Environment & Profiles", defaultVisible: true },
  { id: "backups", label: "Data Protection & Backups", defaultVisible: true },
  { id: "vendors", label: "Weekly Reset Tracker", defaultVisible: true },
];

export function DashboardView() {
  const { t } = useTranslation();
  const { installed, updates, checkUpdates, isLoading } = useAddonStore();
  const { config, updateConfig } = useSettingsStore();
  const { backups, createBackup, isOperating } = useBackupStore();

  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);

  const visibleCardIds = config?.dashboard_cards || ALL_DASHBOARD_CARDS.map((c) => c.id);

  const isCardVisible = (id: string) => visibleCardIds.includes(id);

  const handleToggleCard = async (id: string) => {
    let next: string[];
    if (visibleCardIds.includes(id)) {
      next = visibleCardIds.filter((c) => c !== id);
    } else {
      next = [...visibleCardIds, id];
    }
    await updateConfig({ dashboard_cards: next });
    toast.success("Dashboard cards updated");
  };

  const handleResetCards = async () => {
    const defaults = ALL_DASHBOARD_CARDS.map((c) => c.id);
    await updateConfig({ dashboard_cards: defaults });
    toast.success("Dashboard reset to default cards");
  };

  const installedCount = installed.length;
  const updateCount = updates.length;
  const activeContextName = config?.default_context || "Live";

  const handleUpdateAll = () => {
    window.location.hash = "#/installed";
  };

  const handleQuickBackup = async () => {
    try {
      await createBackup("Dashboard Quick Snapshot");
    } catch {
      // toast handled in store
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 select-none">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display text-eso-light flex items-center gap-2.5">
            <span>{t("dashboard.title", "Command Center")}</span>
            <HelpButton topicId="dashboard-and-vendors#dashboard-overview" />
          </h1>
          <p className="text-sm text-eso-stone mt-1">
            {t("dashboard.subtitle", "Customizable at-a-glance overview of your ESO addons, profiles, and weekly resets.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsCustomizeOpen(!isCustomizeOpen)}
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
      {isCustomizeOpen && (
        <div className="bg-eso-charcoal/40 border border-eso-gold/40 rounded-xl p-5 space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-eso-charcoal/60 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-eso-light flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-eso-gold" />
                <span>Customize Visible Cards</span>
              </h3>
              <p className="text-xs text-eso-stone mt-0.5">
                Toggle widgets on and off to curate your personal dashboard command center.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetCards}
              className="inline-flex items-center gap-1.5 text-xs text-eso-stone hover:text-eso-light transition-colors self-start sm:self-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Defaults</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {ALL_DASHBOARD_CARDS.map((card) => {
              const visible = isCardVisible(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleToggleCard(card.id)}
                  className={`p-3 rounded-lg border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    visible
                      ? "bg-eso-navy/70 border-eso-gold/60 text-eso-light shadow-sm"
                      : "bg-eso-charcoal/20 border-eso-charcoal text-eso-stone hover:border-eso-charcoal/80"
                  }`}
                >
                  <span className="text-xs font-medium">{card.label}</span>
                  {visible ? (
                    <Eye className="w-4 h-4 text-eso-gold shrink-0" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-eso-stone/60 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Overview Cards (100% Local, Always Available Offline) */}
      {(isCardVisible("addons") || isCardVisible("context") || isCardVisible("backups")) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Addons & Updates */}
          {isCardVisible("addons") && (
            <div className="bg-eso-navy/40 border border-eso-charcoal rounded-xl p-5 space-y-4 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">Addon Inventory</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-eso-light">{installedCount}</span>
                    <span className="text-xs text-eso-stone">installed</span>
                  </div>
                </div>
                <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
                  <Package className="w-5 h-5" />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-eso-stone">Pending Updates:</span>
                  {updateCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full font-bold bg-eso-gold text-eso-navy">
                      {updateCount} available
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-medium">Up to date</span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => checkUpdates(true)}
                    disabled={isLoading}
                    className="flex-1 py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoading ? "animate-spin text-eso-gold" : ""}`} />
                    <span>Check Updates</span>
                  </button>
                  {updateCount > 0 && (
                    <button
                      type="button"
                      onClick={handleUpdateAll}
                      className="py-1.5 px-3 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded text-[11px] font-semibold transition-colors"
                    >
                      Update
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Card 2: Context & Active Profiles */}
          {isCardVisible("context") && (
            <div className="bg-eso-navy/40 border border-eso-charcoal rounded-xl p-5 space-y-4 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">Active Environment</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-bold text-eso-light">{activeContextName}</span>
                  </div>
                </div>
                <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
                  <Layers className="w-5 h-5" />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
                <div className="flex justify-between items-center text-eso-stone">
                  <span>Managed Scopes:</span>
                  <span className="text-eso-light font-medium">Role Loadouts</span>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      window.location.hash = "#/profiles";
                    }}
                    className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span>Manage Role Profiles &rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Card 3: Backups & Safety */}
          {isCardVisible("backups") && (
            <div className="bg-eso-navy/40 border border-eso-charcoal rounded-xl p-5 space-y-4 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">Data Protection</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-eso-light">{backups.length}</span>
                    <span className="text-xs text-eso-stone">snapshots saved</span>
                  </div>
                </div>
                <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
                  <Database className="w-5 h-5" />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
                <div className="flex justify-between items-center text-eso-stone">
                  <span>Cloud Sync:</span>
                  <span className="text-eso-light font-mono font-medium capitalize">{config?.cloud_provider || "Local"}</span>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleQuickBackup}
                    disabled={isOperating}
                    className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5 text-eso-gold" />
                    <span>Quick Snapshot</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Section: Weekly Reset Tracker (Gated by Widget Visibility + Privacy Framework) */}
      {isCardVisible("vendors") && (
        <div className="space-y-4">
          <PrivacyGate
            service="weekly_vendors"
            fallback={<WeeklyVendorsOptOutCard />}
          >
            <WeeklyVendorsSection />
          </PrivacyGate>
        </div>
      )}

      {/* All Widgets Hidden State */}
      {visibleCardIds.length === 0 && (
        <div className="py-16 text-center bg-eso-navy/30 border border-eso-charcoal rounded-xl space-y-3 p-6">
          <SlidersHorizontal className="w-8 h-8 text-eso-gold mx-auto opacity-70" />
          <h3 className="text-base font-semibold text-eso-light">All dashboard widgets are currently hidden</h3>
          <p className="text-xs text-eso-stone max-w-md mx-auto">
            You can re-enable widgets at any time by clicking <strong>Customize Dashboard</strong> above.
          </p>
          <button
            type="button"
            onClick={handleResetCards}
            className="mt-2 px-4 py-2 bg-eso-gold text-eso-navy text-xs font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
          >
            Restore Default Cards
          </button>
        </div>
      )}
    </div>
  );
}
