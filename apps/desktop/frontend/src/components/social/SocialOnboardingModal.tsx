import React, { useState } from "react";
import {
  X,
  Users,
  User,
  Mail,
  CheckCircle,
  Loader2,
  ChevronDown,
  Key,
  Send,
  Copy,
  Download,
  Check,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { useSocialStore } from "../../stores/socialStore";
import { useAccountStore } from "../../stores/accountStore";
import { isPrivacyServiceEnabled } from "../../privacy/registry";
import { downloadRecoveryKey } from "../../utils/recoveryKey";
import { toast } from "react-hot-toast";
import { HelpButton } from "../help/HelpButton";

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
  const {
    registerProfile,
    requestRecovery,
    verifyRecovery,
    importRecoveryKey,
    exportRecoveryKey,
  } = useSocialStore();

  const [mode, setMode] = useState<"claim" | "recover">("claim");
  const [recoverMethod, setRecoverMethod] = useState<"email" | "key">("email");

  // Claim fields
  const [handleInput, setHandleInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [discoverabilityMode, setDiscoverabilityMode] = useState(config?.social_discoverability || config?.social_privacy_mode || "public");
  const [sharingMode, setSharingMode] = useState(config?.social_sharing_privacy || config?.social_privacy_mode || "public");

  // Recovery fields
  const [recoverIdentifier, setRecoverIdentifier] = useState("");
  const [recoverCode, setRecoverCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [recoveryKeyInput, setRecoveryKeyInput] = useState("");

  // Post-claim recovery key presentation
  const [registeredKey, setRegisteredKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [neverShowAgain, setNeverShowAgain] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isAccountEnabled = isPrivacyServiceEnabled(config, "mundus_account");
  const {
    signIn: signInAccount,
    isSigningIn: isSigningInAccount,
    cancelAuth: cancelAccountAuth,
  } = useAccountStore();

  const handleAccountSignIn = async (
    provider: "google" | "gitlab" | "microsoft",
  ) => {
    const sess = await signInAccount(provider);
    if (sess) {
      await fetchConfig();
      onClose();
    }
  };

  if (!isOpen) return null;

  const handleDismiss = async () => {
    setSessionPromptSuppressed("social_onboarding", true);
    if (neverShowAgain) {
      await setPromptSuppressed("social_onboarding", true);
    }
    onClose();
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHandle = handleInput.trim().replace(/^@/, "");
    if (!cleanHandle) return;

    setIsSubmitting(true);
    try {
      await registerProfile(
        cleanHandle,
        displayNameInput.trim() || cleanHandle,
        emailInput.trim(),
        sharingMode,
        discoverabilityMode,
        sharingMode,
      );
      await fetchConfig();
      toast.success(
        t("socialOnboarding.successToast", {
          handle: cleanHandle,
          defaultValue: `Welcome to Mundus Social, @${cleanHandle}!`,
        }),
      );
      try {
        const key = await exportRecoveryKey();
        if (key) {
          setRegisteredKey(key);
          setIsSubmitting(false);
          return;
        }
      } catch {}
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to register profile");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestEmailCode = async () => {
    const ident = recoverIdentifier.trim();
    if (!ident) {
      toast.error("Please enter your @handle or email address");
      return;
    }
    setIsSubmitting(true);
    try {
      await requestRecovery(ident);
      setCodeSent(true);
      toast.success(
        t(
          "socialOnboarding.codeSentSuccess",
          "Verification code sent! Please check your email.",
        ),
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to send recovery code");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const ident = recoverIdentifier.trim();
    const code = recoverCode.trim();
    if (!ident || !code) return;

    setIsSubmitting(true);
    try {
      const prof = await verifyRecovery(ident, code);
      await fetchConfig();
      toast.success(
        t("socialOnboarding.recoverSuccess", {
          handle: prof.handle,
          defaultValue: `Account recovered successfully! Welcome back, @${prof.handle}.`,
        }),
      );
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to verify recovery code");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImportKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = recoveryKeyInput.trim();
    if (!key) return;

    setIsSubmitting(true);
    try {
      const prof = await importRecoveryKey(key);
      await fetchConfig();
      toast.success(
        t("socialOnboarding.importKeySuccess", {
          handle: prof.handle,
          defaultValue: `Identity restored successfully! Welcome back, @${prof.handle}.`,
        }),
      );
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Invalid or revoked recovery key");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyKey = () => {
    if (!registeredKey) return;
    navigator.clipboard.writeText(registeredKey);
    setCopiedKey(true);
    toast.success("Recovery key copied to clipboard!");
    setTimeout(() => setCopiedKey(false), 3000);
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
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-eso-light">
                  {t("socialOnboarding.title", "Welcome to Mundus Social")}
                </h3>
                <HelpButton topicId="social-sharing#claiming-handle" />
              </div>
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
            className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Post-Registration Key Card */}
        {registeredKey ? (
          <div className="p-6 space-y-4">
            <div className="p-4 bg-emerald-950/30 border border-emerald-700/60 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <CheckCircle className="w-4 h-4" />
                <span>Account Created & Handle Claimed!</span>
              </div>
              <p className="text-xs text-emerald-200/90 leading-relaxed">
                Save your portable <strong>Recovery Key</strong> in a safe place
                (such as a password manager). You can use this key to reclaim
                your @handle on any device without an email address.
              </p>
              <div className="pt-2">
                <div className="p-2.5 bg-eso-navy border border-eso-charcoal rounded-lg font-mono text-xs text-eso-light break-all select-all">
                  {registeredKey}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCopyKey}
                className="flex items-center gap-1.5 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
              >
                {copiedKey ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedKey ? "Copied!" : "Copy Recovery Key"}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const saved = await downloadRecoveryKey(
                      registeredKey,
                      handleInput.trim() || config?.social_handle,
                    );
                    if (saved) {
                      toast.success("Recovery key saved!");
                    }
                  } catch (err: any) {
                    toast.error(err?.message || "Failed to download key");
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold rounded-lg transition-colors border border-eso-gold/40 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Key</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors shadow cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Mode Switcher Tabs */}
            {isAccountEnabled && (
              <div className="px-6 pt-4 pb-2 border-b border-eso-charcoal/70 bg-eso-navy/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs">
                  <p className="font-semibold text-eso-light">
                    {t(
                      "socialOnboarding.accountBannerTitle",
                      "Sign in with Mundus Account",
                    )}
                  </p>
                  <p className="text-eso-stone">
                    {t(
                      "socialOnboarding.accountBannerDesc",
                      "Use Google, GitLab, or Microsoft instead of managing a separate handle.",
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={isSigningInAccount}
                    onClick={() => handleAccountSignIn("google")}
                    className="px-3 py-1.5 rounded-lg bg-eso-gold text-eso-navy text-xs font-bold hover:bg-yellow-500 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Google
                  </button>
                  <button
                    type="button"
                    disabled={isSigningInAccount}
                    onClick={() => handleAccountSignIn("gitlab")}
                    className="px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    GitLab
                  </button>
                  <button
                    type="button"
                    disabled={isSigningInAccount}
                    onClick={() => handleAccountSignIn("microsoft")}
                    className="px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Microsoft
                  </button>
                  {isSigningInAccount && (
                    <button
                      type="button"
                      data-testid="cancel-social-onboarding-auth-btn"
                      onClick={() => cancelAccountAuth()}
                      className="px-2.5 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {t("settings.account.cancelAuth", "Cancel")}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex border-b border-eso-charcoal bg-eso-charcoal/30">
              <button
                type="button"
                onClick={() => setMode("claim")}
                className={`flex-1 py-3 text-xs font-bold transition-colors border-b-2 cursor-pointer ${
                  mode === "claim"
                    ? "border-eso-gold text-eso-gold bg-eso-charcoal/40"
                    : "border-transparent text-eso-stone hover:text-eso-light"
                }`}
              >
                {t("socialOnboarding.claimTab", "Claim New @Handle")}
              </button>
              <button
                type="button"
                onClick={() => setMode("recover")}
                className={`flex-1 py-3 text-xs font-bold transition-colors border-b-2 cursor-pointer ${
                  mode === "recover"
                    ? "border-eso-gold text-eso-gold bg-eso-charcoal/40"
                    : "border-transparent text-eso-stone hover:text-eso-light"
                }`}
              >
                {t("socialOnboarding.recoverTab", "Recover Existing Account")}
              </button>
            </div>

            {/* Mode 1: Claim New @Handle */}
            {mode === "claim" && (
              <form onSubmit={handleClaimSubmit} className="p-6 space-y-5">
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
                      "Who can find your profile?",
                    )}
                  </label>
                  <div className="relative">
                    <select
                      value={discoverabilityMode}
                      onChange={(e) => setDiscoverabilityMode(e.target.value)}
                      className="w-full appearance-none bg-eso-charcoal border border-eso-charcoal rounded-lg pl-3 pr-8 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold cursor-pointer"
                    >
                      <option
                        value="public"
                        className="bg-eso-charcoal text-eso-light"
                      >
                        {t(
                          "settings.privacy.socialPrivacyPublic",
                          "Public (Everyone)",
                        )}
                      </option>
                      <option
                        value="friends_only"
                        className="bg-eso-charcoal text-eso-light"
                      >
                        {t(
                          "settings.privacy.socialPrivacyFriends",
                          "Friends Only",
                        )}
                      </option>
                      <option
                        value="private"
                        className="bg-eso-charcoal text-eso-light"
                      >
                        {t(
                          "settings.privacy.socialPrivacyPrivate",
                          "Private (Hidden)",
                        )}
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-eso-stone absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider mt-3">
                  {t("settings.privacy.socialSharingPrivacyTitle", "Who can send you shares?")}
                  <select value={sharingMode} onChange={(e) => setSharingMode(e.target.value)} className="mt-1 w-full appearance-none bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold cursor-pointer">
                    <option value="public">{t("settings.privacy.socialPrivacyPublic", "Public (Everyone)")}</option>
                    <option value="friends_only">{t("settings.privacy.socialPrivacyFriends", "Friends Only")}</option>
                    <option value="private">{t("settings.privacy.socialPrivacyPrivate", "Private (Hidden)")}</option>
                  </select>
                </label>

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
            )}

            {/* Mode 2: Recover Existing Account */}
            {mode === "recover" && (
              <div className="p-6 space-y-5">
                <div className="flex gap-2 p-1 bg-eso-charcoal/60 rounded-xl border border-eso-charcoal">
                  <button
                    type="button"
                    onClick={() => setRecoverMethod("email")}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      recoverMethod === "email"
                        ? "bg-eso-navy text-eso-gold shadow"
                        : "text-eso-stone hover:text-eso-light"
                    }`}
                  >
                    Email Recovery Code
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecoverMethod("key")}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      recoverMethod === "key"
                        ? "bg-eso-navy text-eso-gold shadow"
                        : "text-eso-stone hover:text-eso-light"
                    }`}
                  >
                    Recovery Key
                  </button>
                </div>

                {recoverMethod === "email" ? (
                  <form onSubmit={handleVerifyEmailCode} className="space-y-4">
                    <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal text-xs space-y-1">
                      <p className="font-semibold text-eso-gold">
                        Recover via 6-Digit Email Code
                      </p>
                      <p className="text-eso-stone leading-relaxed">
                        Enter your existing @handle or recovery email address.
                        We will send a 6-digit one-time code to reclaim your
                        identity.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                        Handle or Email Address
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          placeholder="e.g. @dragonborn or dragonborn@tamriel.org"
                          value={recoverIdentifier}
                          onChange={(e) => setRecoverIdentifier(e.target.value)}
                          className="flex-1 bg-eso-charcoal/50 border border-eso-charcoal rounded-lg px-3 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                        />
                        <button
                          type="button"
                          onClick={handleRequestEmailCode}
                          disabled={!recoverIdentifier.trim() || isSubmitting}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold rounded-lg transition-colors border border-eso-charcoal disabled:opacity-50 cursor-pointer"
                        >
                          {isSubmitting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{codeSent ? "Resend Code" : "Send Code"}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                        6-Digit Recovery Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        required
                        placeholder="123456"
                        value={recoverCode}
                        onChange={(e) => setRecoverCode(e.target.value)}
                        className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg px-3 py-2 text-sm font-mono tracking-widest text-eso-light focus:outline-none focus:border-eso-gold text-center"
                      />
                    </div>

                    <div className="pt-2 border-t border-eso-charcoal flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleDismiss}
                        className="px-3.5 py-2 text-xs font-semibold text-eso-stone hover:text-eso-light bg-eso-charcoal/60 hover:bg-eso-charcoal rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={
                          !recoverIdentifier.trim() ||
                          !recoverCode.trim() ||
                          isSubmitting
                        }
                        className="flex items-center gap-1.5 px-5 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors shadow disabled:opacity-50 cursor-pointer"
                      >
                        {isSubmitting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle className="w-3.5 h-3.5" />
                        )}
                        <span>Recover Account</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleImportKeySubmit} className="space-y-4">
                    <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal text-xs space-y-1">
                      <p className="font-semibold text-eso-gold">
                        Restore via Portable Recovery Key
                      </p>
                      <p className="text-eso-stone leading-relaxed">
                        Paste your exported <code>mundus-key-v1:...</code> key
                        or 64-character bearer token to instantly restore your
                        account on this machine.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                        Recovery Key or Token
                      </label>
                      <textarea
                        required
                        rows={3}
                        placeholder="mundus-key-v1:..."
                        value={recoveryKeyInput}
                        onChange={(e) => setRecoveryKeyInput(e.target.value)}
                        className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg p-3 text-xs font-mono text-eso-light focus:outline-none focus:border-eso-gold resize-none"
                      />
                    </div>

                    <div className="pt-2 border-t border-eso-charcoal flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleDismiss}
                        className="px-3.5 py-2 text-xs font-semibold text-eso-stone hover:text-eso-light bg-eso-charcoal/60 hover:bg-eso-charcoal rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!recoveryKeyInput.trim() || isSubmitting}
                        className="flex items-center gap-1.5 px-5 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors shadow disabled:opacity-50 cursor-pointer"
                      >
                        {isSubmitting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Key className="w-3.5 h-3.5" />
                        )}
                        <span>Restore Account</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
