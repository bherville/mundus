import React, { useState } from "react";
import { X, Users, User, Mail, CheckCircle, Loader2, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { useSocialStore } from "../../stores/socialStore";
import { toast } from "react-hot-toast";

interface SocialOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SocialOnboardingModal({
  isOpen,
  onClose,
}: SocialOnboardingModalProps) {
  const { t } = useTranslation();
  const {
    config,
    fetchConfig,
    setPromptSuppressed,
    setSessionPromptSuppressed,
  } = useSettingsStore();
  const { registerProfile } = useSocialStore();

  const [handleInput, setHandleInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [privacyMode, setPrivacyMode] = useState(
    config?.social_privacy_mode || "public",
  );
  const [neverShowAgain, setNeverShowAgain] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleDismiss = async () => {
    setSessionPromptSuppressed("social_onboarding", true);
    if (neverShowAgain) {
      await setPromptSuppressed("social_onboarding", true);
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHandle = handleInput.trim().replace(/^@/, "");
    if (!cleanHandle) return;

    setIsSubmitting(true);
    try {
      await registerProfile(
        cleanHandle,
        displayNameInput.trim() || cleanHandle,
        emailInput.trim(),
        privacyMode,
      );
      await fetchConfig();
      toast.success(
        t("socialOnboarding.successToast", {
          handle: cleanHandle,
          defaultValue: `Welcome to Mundus Social, @${cleanHandle}!`,
        }),
      );
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to register profile");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="max-w-lg w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-start bg-eso-navy/90">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-eso-charcoal rounded-xl border border-eso-gold/30">
              <Users className="w-6 h-6 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-eso-light">
                {t("socialOnboarding.title", "Welcome to Mundus Social")}
              </h3>
              <p className="text-xs text-eso-stone mt-0.5">
                {t(
                  "socialOnboarding.subtitle",
                  "Claim your @handle to share addons directly with friends and fellow players.",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {config?.social_profile_reset_notice && (
            <div
              data-testid="onboarding-reset-banner"
              className="p-3 rounded-xl border border-amber-700/60 bg-amber-950/30 text-xs text-amber-200"
            >
              {t(
                "socialOnboarding.profileResetNotice",
                "Your social profile was reset or removed. Please claim a new @handle.",
              )}
            </div>
          )}
          <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal text-xs space-y-1">
            <p className="font-semibold text-eso-gold">
              {t(
                "socialOnboarding.claimCardTitle",
                "Choose your public @handle",
              )}
            </p>
            <p className="text-eso-stone leading-relaxed">
              {t(
                "socialOnboarding.claimCardDesc",
                "Other Mundus players will use this handle to discover your profile and send addon shares to your inbox.",
              )}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
              {t("socialOnboarding.handleLabel", "Handle (@username)")}{" "}
              <span className="text-eso-gold">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-eso-stone text-sm">
                @
              </span>
              <input
                type="text"
                required
                autoFocus
                placeholder={t(
                  "socialOnboarding.handlePlaceholder",
                  "e.g. dragonborn",
                )}
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg pl-8 pr-4 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
              {t(
                "socialOnboarding.displayNameLabel",
                "Display Name (optional)",
              )}
            </label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 w-4 h-4 text-eso-stone" />
              <input
                type="text"
                placeholder={t(
                  "socialOnboarding.displayNamePlaceholder",
                  "e.g. The Last Dragonborn",
                )}
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
              {t(
                "socialOnboarding.emailLabel",
                "Email Address (optional)",
              )}
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 w-4 h-4 text-eso-stone" />
              <input
                type="email"
                placeholder={t(
                  "socialOnboarding.emailPlaceholder",
                  "e.g. dragonborn@tamriel.org",
                )}
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
              {t(
                "socialOnboarding.privacyModeLabel",
                "Discoverability & Sharing Privacy",
              )}
            </label>
            <div className="relative">
              <select
                value={privacyMode}
                onChange={(e) => setPrivacyMode(e.target.value)}
                className="w-full appearance-none bg-eso-charcoal border border-eso-charcoal rounded-lg pl-3 pr-8 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold cursor-pointer"
              >
                <option value="public" className="bg-eso-charcoal text-eso-light">
                  {t(
                    "settings.privacy.socialPrivacyPublic",
                    "Public (Everyone)",
                  )}
                </option>
                <option value="friends_only" className="bg-eso-charcoal text-eso-light">
                  {t(
                    "settings.privacy.socialPrivacyFriends",
                    "Friends Only",
                  )}
                </option>
                <option value="private" className="bg-eso-charcoal text-eso-light">
                  {t(
                    "settings.privacy.socialPrivacyPrivate",
                    "Private (Hidden)",
                  )}
                </option>
              </select>
              <ChevronDown className="w-4 h-4 text-eso-stone absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Footer controls & Never show again */}
          <div className="pt-2 border-t border-eso-charcoal flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-eso-stone hover:text-eso-light transition-colors">
              <input
                type="checkbox"
                checked={neverShowAgain}
                onChange={(e) => setNeverShowAgain(e.target.checked)}
                className="w-4 h-4 rounded bg-eso-charcoal/50 border-eso-charcoal text-eso-gold focus:ring-eso-gold cursor-pointer accent-eso-gold"
              />
              <span>
                {t(
                  "socialOnboarding.neverShowAgain",
                  "Don't show this prompt again on startup",
                )}
              </span>
            </label>

            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={handleDismiss}
                className="px-3.5 py-2 text-xs font-semibold text-eso-stone hover:text-eso-light bg-eso-charcoal/60 hover:bg-eso-charcoal rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
              >
                {t("socialOnboarding.skipForNow", "Skip for Now")}
              </button>
              <button
                type="submit"
                disabled={!handleInput.trim() || isSubmitting}
                className="flex items-center gap-1.5 px-5 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors shadow-lg shadow-eso-gold/10 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle className="w-3.5 h-3.5" />
                )}
                <span>
                  {t(
                    "socialOnboarding.claimAndJoin",
                    "Claim Handle & Join",
                  )}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
