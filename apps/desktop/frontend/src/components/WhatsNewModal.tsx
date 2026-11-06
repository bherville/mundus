import React, { useState, useEffect } from "react";
import {
  X,
  Sparkles,
  Wrench,
  AlertTriangle,
  FileText,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useTranslation } from "react-i18next";
import {
  AppReleaseHighlight,
  HighlightItem,
  hasHighlights,
  parseAppReleaseHighlights,
} from "../utils/changelogParser";
import { GetAppChangelog } from "../../wailsjs/go/main/App";
import { useSettingsStore } from "../stores/settingsStore";

export interface WhatsNewModalProps {
  isOpen: boolean;
  version: string;
  sinceVersion?: string;
  onClose: () => void;
  onOpenFullChangelog?: () => void;
}

export type WhatsNewDismissPreference = "default" | "session" | "permanent";

export function WhatsNewModal({
  isOpen,
  version,
  sinceVersion,
  onClose,
  onOpenFullChangelog,
}: WhatsNewModalProps) {
  const { t } = useTranslation();
  const {
    setPromptSuppressed,
    isPromptSuppressed,
    setSessionPromptSuppressed,
    isSessionPromptSuppressed,
  } = useSettingsStore();

  const [highlights, setHighlights] = useState<AppReleaseHighlight[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dismissPreference, setDismissPreference] =
    useState<WhatsNewDismissPreference>("default");
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;

    // Check if previously suppressed
    if (isPromptSuppressed("whats_new")) {
      setDismissPreference("permanent");
    } else if (isSessionPromptSuppressed("whats_new")) {
      setDismissPreference("session");
    } else {
      setDismissPreference("default");
    }
    setIsLoading(true);

    GetAppChangelog()
      .then((markdown: string) => {
        const parsed = parseAppReleaseHighlights(markdown, version, sinceVersion);
        setHighlights(parsed);
      })
      .catch((err: any) => {
        console.error("Failed to load application changelog:", err);
        setHighlights([]);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [isOpen, version, sinceVersion, isPromptSuppressed, isSessionPromptSuppressed]);

  const handleDismiss = async () => {
    try {
      if (dismissPreference === "permanent") {
        setSessionPromptSuppressed("whats_new", false);
        await setPromptSuppressed("whats_new", true);
      } else if (dismissPreference === "session") {
        setSessionPromptSuppressed("whats_new", true);
        await setPromptSuppressed("whats_new", false);
      } else {
        setSessionPromptSuppressed("whats_new", false);
        await setPromptSuppressed("whats_new", false);
      }
    } catch (err) {
      console.error("Failed to update prompt suppression:", err);
    }
    onClose();
  };

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const renderHighlightList = (
    items: HighlightItem[],
    icon: React.ReactNode,
    badgeText: string,
    badgeClasses: string,
  ) => {
    if (items.length === 0) return null;

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          {icon}
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeClasses}`}>
            {badgeText}
          </span>
        </div>
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const hasDetails = item.details && item.details.trim().length > 0;
            const itemId = `${badgeText}-${idx}`;
            const isExpanded = expandedSections[itemId] ?? true;

            return (
              <div
                key={idx}
                className="bg-eso-charcoal/30 border border-eso-charcoal rounded-lg p-3 hover:border-eso-charcoal-light/60 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      {item.commit && (
                        <span className="font-mono text-[11px] bg-eso-charcoal px-1.5 py-0.5 rounded text-eso-stone border border-eso-charcoal-light/40">
                          {item.commit}
                        </span>
                      )}
                      <span className="text-sm font-semibold text-eso-light leading-snug">
                        {item.title}
                      </span>
                    </div>

                    {hasDetails && (
                      <div
                        className={`text-xs text-eso-stone prose prose-invert prose-eso max-w-none transition-all duration-200 ${
                          isExpanded ? "mt-2 opacity-100" : "h-0 overflow-hidden opacity-0"
                        }`}
                      >
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {item.details}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>

                  {hasDetails && (
                    <button
                      onClick={() => toggleSection(itemId)}
                      className="text-eso-stone/70 hover:text-eso-light p-1 rounded hover:bg-eso-charcoal/50 transition-colors flex-shrink-0"
                      title={isExpanded ? "Collapse details" : "Expand details"}
                      aria-label="Toggle details"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const hasAnyHighlights = highlights.some(hasHighlights);

  return (
    <Dialog open={isOpen} onClose={handleDismiss} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          {/* Header */}
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-center shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-gold/10 border border-eso-gold/30 rounded-lg">
                <Sparkles className="w-6 h-6 text-eso-gold" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <DialogTitle className="text-xl font-display text-eso-light">
                    {t("whatsNew.title", "What's New in Mundus")}
                  </DialogTitle>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-eso-gold/10 text-eso-gold border border-eso-gold/30">
                    v{version}
                  </span>
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  {t(
                    "whatsNew.subtitle",
                    "Discover the latest features, enhancements, and fixes in this release.",
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded p-1"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 text-eso-stone overflow-y-auto space-y-6 flex-1 min-h-[160px]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-3">
                <div className="w-8 h-8 border-2 border-eso-gold/20 border-t-eso-gold rounded-full animate-spin" />
                <p className="text-sm text-eso-stone">Loading release highlights...</p>
              </div>
            ) : !hasAnyHighlights ? (
              <div className="text-center py-8 px-4 bg-eso-charcoal/20 border border-eso-charcoal/40 rounded-xl space-y-3">
                <Sparkles className="w-8 h-8 text-eso-gold mx-auto opacity-70" />
                <h4 className="text-eso-light font-display text-base">
                  Mundus has been updated to v{version}!
                </h4>
                <p className="text-sm text-eso-stone max-w-md mx-auto">
                  {t(
                    "whatsNew.noNotes",
                    `Welcome to version ${version}! Check out the repository for detailed release notes.`,
                    { version },
                  )}
                </p>
              </div>
            ) : (
              highlights.map((release, releaseIdx) => {
                const isMulti = highlights.length > 1;

                return (
                  <div key={releaseIdx} className="space-y-5">
                    {isMulti && (
                      <div className="flex items-center gap-2 border-b border-eso-charcoal/60 pb-2">
                        <span className="text-sm font-display font-semibold text-eso-gold">
                          Version {release.version}
                        </span>
                      </div>
                    )}

                    {/* Minor Changes / New Features */}
                    {renderHighlightList(
                      release.minor,
                      <Sparkles className="w-4 h-4 text-emerald-400" />,
                      t("whatsNew.newFeatures", "New Features"),
                      "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
                    )}

                    {/* Patch Changes / Fixes & Improvements */}
                    {renderHighlightList(
                      release.patch,
                      <Wrench className="w-4 h-4 text-blue-400" />,
                      t("whatsNew.improvementsAndFixes", "Improvements & Fixes"),
                      "bg-blue-500/10 text-blue-400 border-blue-500/30",
                    )}

                    {/* Major Changes / Breaking Updates */}
                    {renderHighlightList(
                      release.major,
                      <AlertTriangle className="w-4 h-4 text-amber-400" />,
                      t("whatsNew.majorChanges", "Major Changes"),
                      "bg-amber-500/10 text-amber-400 border-amber-500/30",
                    )}

                    {/* Other */}
                    {renderHighlightList(
                      release.other,
                      <FileText className="w-4 h-4 text-eso-stone" />,
                      t("whatsNew.otherChanges", "Other Changes"),
                      "bg-eso-charcoal text-eso-stone border-eso-charcoal-light/40",
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-eso-charcoal flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-eso-charcoal/10 rounded-b-xl shrink-0">
            {/* Dismissal Preference Options */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="whats-new-dismiss-preference"
                className="text-xs text-eso-stone whitespace-nowrap"
              >
                {t("whatsNew.dismissPreferenceLabel", "After future updates:")}
              </label>
              <select
                id="whats-new-dismiss-preference"
                aria-label={t("whatsNew.dismissPreferenceLabel", "After future updates:")}
                value={dismissPreference}
                onChange={(e) =>
                  setDismissPreference(
                    e.target.value as WhatsNewDismissPreference,
                  )
                }
                className="bg-eso-charcoal text-xs text-eso-light border border-eso-charcoal-light/60 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-eso-gold cursor-pointer"
              >
                <option value="default">
                  {t(
                    "whatsNew.showOnFutureUpdates",
                    "Show What's New after future updates",
                  )}
                </option>
                <option value="session">
                  {t(
                    "whatsNew.dontShowSession",
                    "Don't show for this current session.",
                  )}
                </option>
                <option value="permanent">
                  {t(
                    "whatsNew.neverShowAgain",
                    "Don't show again. Turn off permanently.",
                  )}
                </option>
              </select>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {onOpenFullChangelog && (
                <button
                  type="button"
                  onClick={() => {
                    handleDismiss();
                    onOpenFullChangelog();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-eso-stone hover:text-eso-light bg-eso-charcoal/60 hover:bg-eso-charcoal rounded-lg transition-colors border border-eso-charcoal"
                >
                  {t("whatsNew.viewFullChangelog", "View Full Changelog")}
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                className="px-6 py-2 text-sm font-bold text-eso-navy bg-eso-gold hover:bg-eso-gold-dim rounded-lg transition-colors shadow-lg shadow-eso-gold/10 outline-none focus:ring-2 focus:ring-eso-gold"
              >
                {t("whatsNew.gotIt", "Got It!")}
              </button>
            </div>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}

