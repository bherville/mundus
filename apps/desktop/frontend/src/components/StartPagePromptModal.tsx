import React, { useState } from "react";
import {
  LayoutDashboard,
  Package,
  Compass,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Activity,
  Database,
  Layers,
  ListOrdered,
  X,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../stores/settingsStore";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";

export interface StartPagePromptModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface StartPageOption {
  id: string;
  title: string;
  badge?: string;
  badgeColor?: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  features?: string[];
}

export const PRIMARY_START_PAGES: StartPageOption[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    badge: "Recommended",
    badgeColor: "bg-eso-gold text-eso-navy",
    icon: LayoutDashboard,
    description:
      "All-in-one command center with addon status, active ESO environment, quick backup actions, and the Weekly Reset Tracker.",
    features: [
      "Addon count & update alerts",
      "Active ESO scope & profile indicator",
      "Quick SavedVariables snapshot button",
      "Live ESO weekly vendor reset countdowns",
    ],
  },
  {
    id: "installed",
    title: "My Addons",
    badge: "Classic",
    badgeColor: "bg-eso-charcoal text-eso-light border border-eso-charcoal/80",
    icon: Package,
    description:
      "The classic Mundus landing page. Jump directly into your installed addon list, toggle switches, and bulk update tools.",
    features: [
      "Direct installed addons inventory",
      "Enable/disable addon toggles",
      "Update check and change logs",
    ],
  },
  {
    id: "browse",
    title: "Browse Catalog",
    icon: Compass,
    description:
      "Explore, search, and discover new Elder Scrolls Online addons directly from the ESOUI online repository.",
    features: [
      "Search online addon repository",
      "Filter by category & popularity",
      "One-click installs with dependencies",
    ],
  },
];

export const OTHER_START_PAGES: StartPageOption[] = [
  {
    id: "profiles",
    title: "Profiles",
    icon: Layers,
    description: "Switch and manage role-based addon loadouts and character bindings.",
  },
  {
    id: "performance",
    title: "Impact Analysis",
    icon: Activity,
    description: "Inspect addon memory consumption, startup load times, and diagnostics.",
  },
  {
    id: "backups",
    title: "Backups",
    icon: Database,
    description: "Manage SavedVariables snapshots and local or cloud data backups.",
  },
  {
    id: "queue",
    title: "Task Queue",
    icon: ListOrdered,
    description: "Monitor background download, extraction, and update queues.",
  },
];

export function StartPagePromptModal({
  isOpen,
  onClose,
}: StartPagePromptModalProps) {
  const { t } = useTranslation();
  const { config, updateConfig } = useSettingsStore();

  const [selectedPage, setSelectedPage] = useState<string>(
    config?.default_start_page || "dashboard",
  );
  const [showOtherOptions, setShowOtherOptions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleSave = async (pageToSet?: string) => {
    const target = pageToSet || selectedPage;
    setIsSaving(true);
    try {
      await updateConfig({
        default_start_page: target,
        has_seen_dashboard: true,
      });

      // Navigate to the chosen view if not already there
      const hashTarget = `#/${target}`;
      if (window.location.hash !== hashTarget) {
        window.location.hash = hashTarget;
      }

      const all = [...PRIMARY_START_PAGES, ...OTHER_START_PAGES];
      const match = all.find((p) => p.id === target);
      toast.success(
        t("startPagePrompt.toastSaved", {
          page: match?.title || target,
          defaultValue: `Starting page set to ${match?.title || target}.`,
        }),
      );
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to save starting page preference.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDismiss = async () => {
    setIsSaving(true);
    try {
      await updateConfig({
        has_seen_dashboard: true,
      });
      onClose();
    } catch {
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="max-w-2xl w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden relative my-auto">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-eso-gold-dim to-eso-gold" />

        {/* Modal Header */}
        <div className="p-6 border-b border-eso-charcoal flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-eso-charcoal rounded-xl text-eso-gold border border-eso-gold/20">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-display text-eso-light">
                  {t("startPagePrompt.title", "Choose Your Starting Page")}
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-eso-gold/20 text-eso-gold font-semibold uppercase tracking-wider">
                  New Version
                </span>
              </div>
              <p className="text-xs text-eso-stone mt-0.5">
                {t(
                  "startPagePrompt.subtitle",
                  "Mundus now features a new Dashboard command center! Choose which page you'd like to open when launching.",
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <HelpButton topicId="dashboard-and-vendors#choosing-your-starting-page" />
            <button
              type="button"
              onClick={handleDismiss}
              disabled={isSaving}
              aria-label="Close"
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body / Selection Cards */}
        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          <div className="space-y-3">
            {PRIMARY_START_PAGES.map((option) => {
              const isSelected = selectedPage === option.id;
              const Icon = option.icon;

              return (
                <div
                  key={option.id}
                  onClick={() => setSelectedPage(option.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedPage(option.id);
                    }
                  }}
                  className={`p-4 rounded-xl border transition-all cursor-pointer text-left relative ${
                    isSelected
                      ? "bg-eso-charcoal/70 border-eso-gold ring-1 ring-eso-gold/60 shadow-lg shadow-eso-gold/5"
                      : "bg-eso-charcoal/30 border-eso-charcoal/70 hover:border-eso-stone/40 hover:bg-eso-charcoal/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2.5 rounded-lg flex-shrink-0 transition-colors ${
                          isSelected
                            ? "bg-eso-gold text-eso-navy font-bold"
                            : "bg-eso-charcoal text-eso-light"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-eso-light">
                            {option.title}
                          </span>
                          {option.badge && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase tracking-wider ${
                                option.badgeColor || "bg-eso-gold text-eso-navy"
                              }`}
                            >
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-eso-stone mt-1 leading-relaxed">
                          {option.description}
                        </p>

                        {option.features && (
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2.5 pt-2 border-t border-eso-charcoal/40 text-[11px] text-eso-light/90">
                            {option.features.map((feat, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-1.5"
                              >
                                <span className="w-1 h-1 rounded-full bg-eso-gold" />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex-shrink-0 mt-0.5">
                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                          isSelected
                            ? "border-eso-gold bg-eso-gold text-eso-navy"
                            : "border-eso-stone/40 bg-eso-charcoal/40"
                        }`}
                      >
                        {isSelected && <CheckCircle2 className="w-4 h-4 fill-eso-navy text-eso-gold" />}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* More Views Accordion */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowOtherOptions(!showOtherOptions)}
              className="flex items-center gap-2 text-xs text-eso-stone hover:text-eso-light transition-colors py-1 cursor-pointer"
            >
              <span>{showOtherOptions ? "Hide" : "Show"} other starting views</span>
              {showOtherOptions ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showOtherOptions && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 pt-2 border-t border-eso-charcoal/50">
                {OTHER_START_PAGES.map((option) => {
                  const isSelected = selectedPage === option.id;
                  const Icon = option.icon;

                  return (
                    <div
                      key={option.id}
                      onClick={() => setSelectedPage(option.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedPage(option.id);
                        }
                      }}
                      className={`p-3 rounded-lg border transition-all cursor-pointer text-left flex items-start gap-2.5 ${
                        isSelected
                          ? "bg-eso-charcoal/70 border-eso-gold ring-1 ring-eso-gold/50"
                          : "bg-eso-charcoal/20 border-eso-charcoal/60 hover:bg-eso-charcoal/40"
                      }`}
                    >
                      <div
                        className={`p-1.5 rounded flex-shrink-0 ${
                          isSelected
                            ? "bg-eso-gold text-eso-navy"
                            : "bg-eso-charcoal text-eso-stone"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-xs text-eso-light">
                          {option.title}
                        </div>
                        <div className="text-[11px] text-eso-stone line-clamp-1 mt-0.5">
                          {option.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-3 bg-eso-charcoal/30 border border-eso-charcoal/60 rounded-lg flex items-center justify-between text-xs text-eso-stone">
            <span>You can change your default starting page at any time in <strong>Settings &rarr; General</strong>.</span>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-6 border-t border-eso-charcoal bg-eso-navy/60 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDismiss}
            disabled={isSaving}
            className="px-4 py-2 text-xs font-semibold text-eso-stone hover:text-eso-light transition-colors cursor-pointer"
          >
            {t("startPagePrompt.skip", "Keep Current & Continue")}
          </button>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={isSaving}
            className="px-5 py-2.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold text-xs rounded-xl shadow transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{isSaving ? "Saving..." : "Set Starting Page"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
