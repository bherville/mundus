import React, { useEffect, useState } from "react";
import {
  UserCheck,
  LogOut,
  Link2,
  Unlink,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  ArrowRightLeft,
  Cloud,
  FolderOpen,
  CheckCircle,
  Lock,
  Unlock,
  Key,
  RefreshCw,
  Copy,
  Download,
  Check,
  Send,
  Save,
  User,
  Database,
  Layers,
  Sliders,
  Package,
  Globe,
  Plus,
  Trash2,
  ExternalLink,
  Pencil,
  PlugZap,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  GetAccountPreferences,
  UpdateAccountPreferences,
} from "../../../wailsjs/go/main/App";
import { store } from "../../../wailsjs/go/models";
import { PrivacyGate } from "../../privacy/PrivacyGate";
import { isPrivacyServiceEnabled } from "../../privacy/registry";
import { useAccountStore, AccountProviderId } from "../../stores/accountStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useBackupStore } from "../../stores/backupStore";
import { useSocialStore } from "../../stores/socialStore";
import { HelpButton } from "../../components/help/HelpButton";
import { SettingToggleRow } from "../../components/privacy/PrivacyControls";
import { downloadRecoveryKey } from "../../utils/recoveryKey";
import { CloudDestinationModal } from "../../components/backups/CloudDestinationModal";
import {
  getEffectiveDestinations,
  getProviderMeta,
} from "../../utils/cloudDestinations";

const PROVIDER_META: Array<{
  id: AccountProviderId;
  label: string;
  scopeNote: string;
}> = [
  {
    id: "google",
    label: "Google",
    scopeNote: "Profile, email & Google Drive sync (drive.file)",
  },
  {
    id: "gitlab",
    label: "GitLab",
    scopeNote: "read_user only (zero repo write access)",
  },
  {
    id: "microsoft",
    label: "Microsoft",
    scopeNote: "Profile, email & Microsoft OneDrive sync (Files.ReadWrite)",
  },
];

export function AccountCloudSettings() {
  const { t } = useTranslation();
  const {
    config,
    updateConfig,
    fetchConfig,
    selectBackupDirectory,
    authenticateGoogleDrive,
  } = useSettingsStore();
  const {
    session,
    isLoading: isAccountLoading,
    isSigningIn,
    linkingProvider,
    unlinkingProvider,
    isLinkingLegacy,
    fetchStatus,
    signIn,
    linkProvider,
    cancelAuth,
    unlinkProvider,
    linkLegacyHandle,
    signOut,
  } = useAccountStore();
  const {
    syncStatus,
    destinations: storeDestinations,
    isSyncing,
    fetchSyncStatus,
    fetchDestinations,
    upsertDestination,
    removeDestination,
    testDestination,
    authenticateDestination,
    disconnectDestination,
    openDestinationLocation,
    syncNow,
    syncDestination,
    disconnectGDrive,
    setupEncryption,
    disableEncryption,
    unlockEncryption,
  } = useBackupStore();
  const {
    updateProfile,
    requestEmailVerification,
    confirmEmailVerification,
    exportRecoveryKey,
    rotateRecoveryKey,
    logoutProfile,
  } = useSocialStore();

  // Social profile form state
  const [displayName, setDisplayName] = useState(
    config?.social_display_name || "",
  );
  const [email, setEmail] = useState(config?.social_email || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [showEmailOtp, setShowEmailOtp] = useState(false);
  const [verificationOtp, setVerificationOtp] = useState("");
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [exportedKey, setExportedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Encryption state
  const [passphraseInput, setPassphraseInput] = useState("");
  const [unlockSecretInput, setUnlockSecretInput] = useState("");
  const [isEncryptionBusy, setIsEncryptionBusy] = useState(false);

  // Cloud destination modal / action state
  const [isDestModalOpen, setIsDestModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<store.CloudDestination | null>(
    null,
  );
  const [testingDestId, setTestingDestId] = useState<string | null>(null);
  const [authingDestId, setAuthingDestId] = useState<string | null>(null);

  useEffect(() => {
    if (
      config?.mundus_account_enabled !== false &&
      !session &&
      !isAccountLoading
    ) {
      void fetchStatus();
    }
    void fetchSyncStatus();
    void fetchDestinations?.();
  }, [config?.mundus_account_enabled]);

  useEffect(() => {
    setDisplayName(config?.social_display_name || "");
    setEmail(config?.social_email || "");
  }, [config?.social_display_name, config?.social_email]);

  if (!config) return null;

  const isAccountEnabled = isPrivacyServiceEnabled(config, "mundus_account");
  const linkedProviders = session?.linked_providers || [];
  const googleProvider = linkedProviders.find((p) => p.provider === "google");
  const microsoftProvider = linkedProviders.find(
    (p) => p.provider === "microsoft",
  );
  const hasGoogleLinked = Boolean(googleProvider);
  const hasGoogleDriveReady = Boolean(
    googleProvider &&
    (googleProvider.has_drive_scope ||
      googleProvider.scopes?.includes(
        "https://www.googleapis.com/auth/drive.file",
      )),
  );
  const hasOneDriveReady = Boolean(
    microsoftProvider &&
    (microsoftProvider.has_onedrive_scope ||
      microsoftProvider.scopes?.some((s) =>
        ["files.readwrite", "files.readwrite.all"].includes(s.toLowerCase()),
      )),
  );
  const effectiveDestinations = getEffectiveDestinations(
    config,
    storeDestinations,
  );
  const hasLegacySocialToken = Boolean(config.social_token);
  const hasLegacyGDriveToken = Boolean(config.gdrive_token);
  const canLinkLegacy =
    Boolean(session) &&
    hasLegacySocialToken &&
    config.social_handle &&
    config.social_handle !== session?.handle;

  const autoSyncEnabled = config.auto_sync_enabled !== false;
  const includeSavedVars = config.backup_include_saved_variables !== false;
  const includeAddons = config.backup_include_addon_list !== false;
  const includeProfiles = config.backup_include_profiles !== false;
  const includePrefs = config.backup_include_preferences !== false;
  const includeIdentity = Boolean(config.backup_include_social_identity);

  const [prefTimezone, setPrefTimezone] = useState<string>("UTC");
  const [prefTimeFormat, setPrefTimeFormat] = useState<"12h" | "24h">("12h");
  const [isLoadingPrefs, setIsLoadingPrefs] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setIsLoadingPrefs(true);
    GetAccountPreferences()
      .then((prefs) => {
        if (cancelled || !prefs) return;
        if (prefs.timezone) setPrefTimezone(prefs.timezone);
        if (prefs.time_format === "24h" || prefs.time_format === "12h") {
          setPrefTimeFormat(prefs.time_format);
        }
      })
      .catch(() => {
        // Non-fatal: keep default UTC / 12h if offline or not yet set.
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPrefs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.user_id]);

  const handleSaveCloudPreferences = async (
    nextTimezone: string,
    nextFormat: "12h" | "24h",
  ) => {
    const prevTimezone = prefTimezone;
    const prevFormat = prefTimeFormat;
    setPrefTimezone(nextTimezone);
    setPrefTimeFormat(nextFormat);
    setIsSavingPrefs(true);
    try {
      const saved = await UpdateAccountPreferences(nextTimezone, nextFormat);
      if (saved?.timezone) setPrefTimezone(saved.timezone);
      if (saved?.time_format === "24h" || saved?.time_format === "12h") {
        setPrefTimeFormat(saved.time_format);
      }
      toast.success(
        t(
          "settings.account.prefsSaved",
          "Synced timezone and clock format updated",
        ),
      );
    } catch (err: any) {
      setPrefTimezone(prevTimezone);
      setPrefTimeFormat(prevFormat);
      toast.error(err?.message || "Failed to save cloud preferences");
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleSaveSocialProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.social_handle) return;
    setIsSavingProfile(true);
    try {
      const trimmedEmail = email.trim();
      const emailNeedsVerification =
        trimmedEmail !== "" &&
        (trimmedEmail.toLowerCase() !==
          (config.social_email || "").toLowerCase() ||
          !config.social_email_verified);
      await updateProfile(
        config.social_handle,
        displayName.trim() || config.social_handle,
        trimmedEmail,
        config.social_sharing_privacy || config.social_privacy_mode || "public",
        config.social_discoverability || config.social_privacy_mode || "public",
        config.social_sharing_privacy || config.social_privacy_mode || "public",
      );
      await fetchConfig();
      if (emailNeedsVerification) {
        setShowEmailOtp(true);
        toast.success("Profile saved! Check your email for the 6-digit code.");
      } else {
        toast.success("Social profile updated.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleEnableEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphraseInput.trim() && !config.social_token) {
      toast.error("Please enter a sync passphrase to enable encryption.");
      return;
    }
    setIsEncryptionBusy(true);
    try {
      const recoveryKey = await setupEncryption(passphraseInput.trim());
      await fetchConfig();
      setPassphraseInput("");
      if (recoveryKey) {
        setExportedKey(recoveryKey);
      }
      toast.success("Zero-knowledge encryption enabled for Cloud Sync!");
    } catch (err: any) {
      toast.error(err.message || "Failed to enable encryption");
    } finally {
      setIsEncryptionBusy(false);
    }
  };

  const handleUnlockEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockSecretInput.trim()) return;
    setIsEncryptionBusy(true);
    try {
      await unlockEncryption(unlockSecretInput.trim());
      await fetchConfig();
      setUnlockSecretInput("");
      toast.success("Cloud Sync vault unlocked on this machine!");
    } catch (err: any) {
      toast.error(err.message || "Invalid passphrase or recovery key");
    } finally {
      setIsEncryptionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-eso-gold" />
            <span>
              {t("settings.accountCloud.title", "Account & Cloud Sync")}
            </span>
          </h2>
          <p className="text-sm text-eso-stone mt-1">
            {t(
              "settings.accountCloud.subtitle",
              "Manage your Mundus Account, multi-machine Cloud Sync, content toggles, and zero-knowledge encryption.",
            )}
          </p>
        </div>
        <HelpButton topicId="mundus-account#overview" />
      </div>

      {/* 1. Mundus Account & Linked OAuth Providers */}
      <PrivacyGate
        service="mundus_account"
        fallback={
          <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
              <ShieldAlert className="w-4 h-4" />
              <span>
                {t(
                  "settings.account.privacyDisabledTitle",
                  "Mundus Account is disabled in Privacy Settings",
                )}
              </span>
            </div>
            <p className="text-xs text-eso-stone leading-relaxed">
              {t(
                "settings.account.privacyDisabledDesc",
                "Enable Mundus Account Sign-In in Privacy & Network settings to connect Google or GitLab accounts.",
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                window.location.hash = "#/settings/privacy";
              }}
              className="px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold transition-colors cursor-pointer"
            >
              {t(
                "settings.account.openPrivacySettings",
                "Open Privacy Settings",
              )}
            </button>
          </div>
        }
      >
        {!session ? (
          <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-eso-light">
                {t("settings.account.signInTitle", "Sign in to Mundus")}
              </h3>
              <p className="text-xs text-eso-stone leading-relaxed">
                {t(
                  "settings.account.signInDesc",
                  "Mundus never stores passwords. Sign in via your browser using Google or read-only GitLab verification to unify your @handle and Google Drive sync.",
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => signIn("google")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-eso-gold text-eso-navy font-semibold text-sm hover:bg-yellow-500 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {t("settings.account.signInGoogle", "Sign in with Google")}
                </span>
              </button>

              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => signIn("gitlab")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {t("settings.account.signInGitLab", "Sign in with GitLab")}
                </span>
              </button>

              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => signIn("microsoft")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {t(
                    "settings.account.signInMicrosoft",
                    "Sign in with Microsoft",
                  )}
                </span>
              </button>

              {isSigningIn && (
                <button
                  type="button"
                  data-testid="cancel-account-signin-btn"
                  onClick={() => cancelAuth()}
                  className="px-4 py-2.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 font-semibold text-sm transition-colors cursor-pointer"
                >
                  {t("settings.account.cancelAuth", "Cancel")}
                </button>
              )}
            </div>
            {isSigningIn && (
              <p className="text-xs text-eso-stone">
                {t(
                  "settings.account.waitingForBrowser",
                  "Complete authentication in your browser or cancel to retry.",
                )}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-semibold text-eso-light">
                    {session.display_name || session.handle}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-eso-gold/15 text-eso-gold border border-eso-gold/30">
                    @{session.handle}
                  </span>
                  {session.email_verified && (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-700/50">
                      <CheckCircle2 className="w-3 h-3" />
                      {t("settings.account.verified", "Verified")}
                    </span>
                  )}
                </div>
                {session.email && (
                  <p className="text-xs text-eso-stone">{session.email}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => signOut()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-red-950/50 text-eso-light hover:text-red-300 border border-eso-charcoal text-xs font-semibold transition-colors cursor-pointer self-start sm:self-center"
              >
                <LogOut className="w-4 h-4" />
                <span>{t("settings.account.signOut", "Sign Out")}</span>
              </button>
            </div>

            {(canLinkLegacy || (hasLegacySocialToken && !session.handle)) && (
              <div
                data-testid="legacy-handle-link-card"
                className="p-5 rounded-xl bg-amber-950/20 border border-amber-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-eso-gold">
                    <ArrowRightLeft className="w-4 h-4" />
                    <span>
                      {t(
                        "settings.account.legacyLinkTitle",
                        "Link Existing Social Handle",
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-eso-stone leading-relaxed">
                    {t("settings.account.legacyLinkDesc", {
                      handle: config.social_handle,
                      defaultValue: `Found existing social handle @${config.social_handle}. Link it to preserve your friends, blocks, and inbox history.`,
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isLinkingLegacy}
                  onClick={() => linkLegacyHandle()}
                  className="px-4 py-2 rounded-lg bg-eso-gold text-eso-navy text-xs font-bold hover:bg-yellow-500 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {isLinkingLegacy
                    ? t("settings.account.linking", "Linking...")
                    : t("settings.account.linkHandleBtn", {
                        handle: config.social_handle,
                        defaultValue: `Link @${config.social_handle}`,
                      })}
                </button>
              </div>
            )}

            {hasLegacyGDriveToken && !hasGoogleLinked && (
              <div
                data-testid="legacy-gdrive-link-card"
                className="p-5 rounded-xl bg-sky-950/20 border border-sky-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                    <Cloud className="w-4 h-4" />
                    <span>
                      {t(
                        "settings.account.legacyGDriveTitle",
                        "Connect Existing Google Drive Sync",
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-eso-stone leading-relaxed">
                    {t(
                      "settings.account.legacyGDriveDesc",
                      "Found an existing Google Drive connection on this computer. Link your Google account here to sync across devices.",
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={linkingProvider === "google"}
                    onClick={() => linkProvider("google")}
                    className="px-4 py-2 rounded-lg bg-eso-gold text-eso-navy text-xs font-bold hover:bg-yellow-500 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    {linkingProvider === "google"
                      ? t("settings.account.linking", "Linking...")
                      : t("settings.account.linkGoogleBtn", "Link Google")}
                  </button>
                  {linkingProvider === "google" && (
                    <button
                      type="button"
                      data-testid="cancel-legacy-gdrive-link-btn"
                      onClick={() => cancelAuth()}
                      className="px-3 py-2 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {t("settings.account.cancelAuth", "Cancel")}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-eso-light">
                    {t(
                      "settings.account.linkedProvidersTitle",
                      "Linked Sign-In & Cloud Providers",
                    )}
                  </h3>
                  <p className="text-xs text-eso-stone mt-0.5">
                    {t(
                      "settings.account.linkedProvidersDesc",
                      "Link Google (unlocks Google Drive cloud sync) and GitLab to sign in with either account.",
                    )}
                  </p>
                </div>
                <HelpButton topicId="mundus-account#linked-providers" />
              </div>

              <div className="divide-y divide-eso-charcoal/70">
                {PROVIDER_META.map((prov) => {
                  const linked = linkedProviders.find(
                    (p) => p.provider === prov.id,
                  );
                  const isLastProvider =
                    Boolean(linked) && linkedProviders.length <= 1;
                  const isProvDriveReady =
                    prov.id === "google" &&
                    Boolean(
                      linked?.has_drive_scope ||
                      linked?.scopes?.includes(
                        "https://www.googleapis.com/auth/drive.file",
                      ),
                    );
                  const isProvOneDriveReady =
                    prov.id === "microsoft" &&
                    Boolean(
                      linked?.has_onedrive_scope ||
                      linked?.scopes?.some((s) =>
                        ["files.readwrite", "files.readwrite.all"].includes(
                          s.toLowerCase(),
                        ),
                      ),
                    );

                  return (
                    <div
                      key={prov.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-eso-light">
                            {prov.label}
                          </span>
                          {linked && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-700/50">
                              {t("settings.account.linked", "Linked")}
                            </span>
                          )}
                          {linked && prov.id === "google" && (
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded border ${
                                isProvDriveReady
                                  ? "bg-sky-950/50 text-sky-300 border-sky-700/50"
                                  : "bg-amber-950/50 text-amber-300 border-amber-700/50"
                              }`}
                            >
                              {isProvDriveReady
                                ? t(
                                    "settings.account.driveBackupsReady",
                                    "Google Drive Sync: Enabled",
                                  )
                                : t(
                                    "settings.account.drivePermissionNeeded",
                                    "Drive Sync: Permission Needed",
                                  )}
                            </span>
                          )}
                          {linked && prov.id === "microsoft" && (
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded border ${
                                isProvOneDriveReady
                                  ? "bg-sky-950/50 text-sky-300 border-sky-700/50"
                                  : "bg-amber-950/50 text-amber-300 border-amber-700/50"
                              }`}
                            >
                              {isProvOneDriveReady
                                ? t(
                                    "settings.account.onedriveBackupsReady",
                                    "OneDrive Sync: Enabled",
                                  )
                                : t(
                                    "settings.account.onedrivePermissionNeeded",
                                    "OneDrive Sync: Permission Needed",
                                  )}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-eso-stone">
                          {prov.scopeNote}
                        </p>
                      </div>

                      {linked ? (
                        <div className="flex items-center gap-2 shrink-0">
                          {prov.id === "google" && !isProvDriveReady && (
                            <button
                              type="button"
                              disabled={linkingProvider === "google"}
                              onClick={() => linkProvider("google")}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-gold text-eso-navy hover:bg-yellow-500 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <Cloud className="w-3.5 h-3.5" />
                              <span>
                                {linkingProvider === "google"
                                  ? t("settings.account.linking", "Linking...")
                                  : t(
                                      "settings.account.grantDriveAccess",
                                      "Grant Drive Access",
                                    )}
                              </span>
                            </button>
                          )}
                          {prov.id === "microsoft" && !isProvOneDriveReady && (
                            <button
                              type="button"
                              disabled={linkingProvider === "microsoft"}
                              onClick={() => linkProvider("microsoft")}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-gold text-eso-navy hover:bg-yellow-500 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <Cloud className="w-3.5 h-3.5" />
                              <span>
                                {linkingProvider === "microsoft"
                                  ? t("settings.account.linking", "Linking...")
                                  : t(
                                      "settings.account.grantOneDriveAccess",
                                      "Grant OneDrive Access",
                                    )}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={
                              isLastProvider || unlinkingProvider === prov.id
                            }
                            onClick={() => unlinkProvider(prov.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-red-950/50 text-eso-stone hover:text-red-300 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <Unlink className="w-3.5 h-3.5" />
                            <span>
                              {t("settings.account.unlink", "Unlink")}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={linkingProvider === prov.id}
                            onClick={() => linkProvider(prov.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>
                              {linkingProvider === prov.id
                                ? t("settings.account.linking", "Linking...")
                                : t("settings.account.link", {
                                    provider: prov.label,
                                    defaultValue: `Link ${prov.label}`,
                                  })}
                            </span>
                          </button>
                          {linkingProvider === prov.id && (
                            <button
                              type="button"
                              data-testid={`cancel-link-${prov.id}-btn`}
                              onClick={() => cancelAuth()}
                              className="px-3 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-200 border border-red-800/60 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              {t("settings.account.cancelAuth", "Cancel")}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              className="p-6 rounded-xl bg-eso-navy/60 border border-eso-charcoal space-y-4"
              data-testid="synced-preferences-card"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-eso-gold shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-eso-light">
                      {t(
                        "settings.account.syncedPrefsTitle",
                        "Synced Web Preferences",
                      )}
                    </h3>
                    <p className="text-xs text-eso-stone mt-0.5">
                      {t(
                        "settings.account.syncedPrefsDesc",
                        "Sync your display timezone and clock format between Mundus Desktop and Weekly Vendors on the web.",
                      )}
                    </p>
                  </div>
                </div>
                <HelpButton topicId="mundus-account#synced-preferences" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="account-pref-timezone"
                    className="block text-xs font-medium text-eso-stone"
                  >
                    {t("settings.account.timezoneLabel", "Display Timezone")}
                  </label>
                  <select
                    id="account-pref-timezone"
                    value={prefTimezone}
                    disabled={isLoadingPrefs || isSavingPrefs}
                    onChange={(e) =>
                      void handleSaveCloudPreferences(
                        e.target.value,
                        prefTimeFormat,
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg bg-eso-navy border border-eso-charcoal text-xs text-eso-light focus:outline-none focus:border-eso-gold disabled:opacity-50"
                  >
                    {Array.from(
                      new Set([
                        prefTimezone || "UTC",
                        "UTC",
                        "America/New_York",
                        "America/Chicago",
                        "America/Denver",
                        "America/Los_Angeles",
                        "Europe/London",
                        "Europe/Paris",
                        "Europe/Berlin",
                        "Asia/Tokyo",
                        "Australia/Sydney",
                      ]),
                    ).map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-eso-stone">
                    {t("settings.account.timeFormatLabel", "Clock Format")}
                  </span>
                  <div className="inline-flex rounded-lg bg-eso-navy border border-eso-charcoal p-1">
                    {(["12h", "24h"] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        disabled={isLoadingPrefs || isSavingPrefs}
                        onClick={() =>
                          void handleSaveCloudPreferences(prefTimezone, fmt)
                        }
                        aria-pressed={prefTimeFormat === fmt}
                        className={`px-3 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer disabled:opacity-50 ${
                          prefTimeFormat === fmt
                            ? "bg-eso-gold/20 text-eso-gold border border-eso-gold/40"
                            : "text-eso-stone hover:text-eso-light"
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </PrivacyGate>

      {/* 2. Social Handle & Portable Recovery Key Card */}
      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <User className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-eso-light">
                Social Handle &amp; Portable Recovery Key
              </h3>
              <p className="text-xs text-eso-stone">
                Manage your @handle profile, email verification, and
                cross-device recovery key.
              </p>
            </div>
          </div>
          {config.social_handle && (
            <button
              type="button"
              onClick={async () => {
                await logoutProfile();
                await fetchConfig();
                toast.success("Signed out of social handle on this device");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-red-950/50 text-eso-stone hover:text-red-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Unlink Device</span>
            </button>
          )}
        </div>

        {config.social_handle ? (
          <form onSubmit={handleSaveSocialProfile} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-eso-stone mb-1 uppercase">
                  Handle
                </label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={`@${config.social_handle}`}
                  className="w-full bg-eso-charcoal/40 border border-eso-charcoal rounded-lg px-3 py-1.5 text-xs text-eso-stone font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-eso-stone mb-1 uppercase">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-eso-stone uppercase">
                    Recovery Email
                  </label>
                  {config.social_email &&
                    (config.social_email_verified ? (
                      <span className="text-[11px] text-emerald-400">
                        Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await requestEmailVerification();
                          setShowEmailOtp(true);
                          toast.success("Verification code sent!");
                        }}
                        className="text-[11px] text-eso-gold hover:underline cursor-pointer"
                      >
                        Verify Email
                      </button>
                    ))}
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                />
              </div>
            </div>

            {showEmailOtp && (
              <div className="flex items-center gap-2 p-3 bg-eso-charcoal/40 rounded-lg border border-eso-charcoal">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={verificationOtp}
                  onChange={(e) => setVerificationOtp(e.target.value)}
                  className="w-32 bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1 text-xs font-mono text-eso-light"
                />
                <button
                  type="button"
                  disabled={isVerifyingOtp || verificationOtp.length !== 6}
                  onClick={async () => {
                    setIsVerifyingOtp(true);
                    try {
                      await confirmEmailVerification(verificationOtp.trim());
                      setShowEmailOtp(false);
                      setVerificationOtp("");
                      await fetchConfig();
                      toast.success("Email verified!");
                    } catch (err: any) {
                      toast.error(err.message || "Invalid code");
                    } finally {
                      setIsVerifyingOtp(false);
                    }
                  }}
                  className="px-3 py-1 bg-eso-gold text-eso-navy text-xs font-bold rounded cursor-pointer"
                >
                  Confirm
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-eso-charcoal/70">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const key = await exportRecoveryKey();
                      setExportedKey(key);
                    } catch (err: any) {
                      toast.error(err.message || "Failed to export key");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold rounded-lg border border-eso-charcoal cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Export Recovery Key</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const nextKey = await rotateRecoveryKey();
                      setExportedKey(nextKey);
                      await fetchConfig();
                      toast.success(
                        "Master recovery key rotated! Other sessions signed out.",
                      );
                    } catch (err: any) {
                      toast.error(err.message || "Failed to rotate key");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg border border-eso-charcoal cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Rotate Key</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Profile</span>
              </button>
            </div>

            {exportedKey && (
              <div className="p-3 bg-eso-charcoal/60 border border-eso-gold/30 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-eso-gold">
                    Portable Recovery Key (save in your password manager)
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(exportedKey);
                        setCopiedKey(true);
                        toast.success("Copied recovery key!");
                        setTimeout(() => setCopiedKey(false), 2500);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-eso-gold hover:underline cursor-pointer"
                    >
                      {copiedKey ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey ? "Copied" : "Copy"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const saved = await downloadRecoveryKey(
                            exportedKey,
                            config.social_handle,
                          );
                          if (saved) {
                            toast.success("Recovery key downloaded!");
                          }
                        } catch (err: any) {
                          toast.error(err?.message || "Failed to download key");
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs text-eso-gold hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
                <div className="font-mono text-[11px] text-eso-light break-all select-all">
                  {exportedKey}
                </div>
              </div>
            )}
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-eso-charcoal/30 rounded-lg border border-eso-charcoal">
            <p className="text-xs text-eso-stone">
              Claim a public @handle or recover an existing identity using your
              recovery key or email code.
            </p>
            <button
              type="button"
              onClick={() => useSocialStore.getState().requestOnboarding()}
              className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors cursor-pointer shrink-0"
            >
              Claim @Handle / Recover
            </button>
          </div>
        )}
      </div>

      {/* 3. Cloud Sync Destinations & Local Cache */}
      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-charcoal rounded-lg">
                <Cloud className="w-5 h-5 text-eso-gold" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Cloud Sync Destinations &amp; Version History
                </h3>
                <p className="text-sm text-eso-stone">
                  Link one or more remote cloud destinations (Google Drive,
                  OneDrive, Dropbox, S3, or Azure Storage) to sync and back up
                  simultaneously.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <HelpButton topicId="backups-and-cloud#cloud-destinations" />
              <button
                type="button"
                onClick={() => {
                  setEditingDest(null);
                  setIsDestModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Destination</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-eso-light">
                  Active Remote Destinations
                </div>
                <div className="text-[11px] text-eso-stone">
                  {effectiveDestinations.length === 0
                    ? "Local Snapshots Only (no remote destinations configured)"
                    : `${effectiveDestinations.filter((d) => d.enabled).length} enabled · ${effectiveDestinations.filter((d) => d.enabled && d.sync_enabled).length} auto-syncing`}
                </div>
              </div>
              {effectiveDestinations.some(
                (d) => d.enabled && d.sync_enabled,
              ) && (
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => syncNow("auto")}
                  className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {isSyncing ? "Syncing..." : "Sync All"}
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-eso-stone mb-1.5">
                Version History Retention (Revisions)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={config.sync_retention_count || 15}
                onChange={(e) =>
                  updateConfig({
                    sync_retention_count: Math.max(
                      1,
                      parseInt(e.target.value || "15", 10),
                    ),
                  })
                }
                className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
              />
            </div>
          </div>

          <SettingToggleRow
            icon={RefreshCw}
            title="Automatic Multi-Machine Sync"
            description="Automatically pull newer revisions on launch and push updates when addons, profiles, or preferences change."
            checked={autoSyncEnabled}
            onChange={(val) => updateConfig({ auto_sync_enabled: val })}
          />

          {effectiveDestinations.length > 0 && (
            <div className="space-y-3 pt-1">
              {effectiveDestinations.map((dest) => {
                const meta = getProviderMeta(dest.provider);
                const isGDrive = dest.provider === "gdrive";
                const isOneDrive = dest.provider === "onedrive";
                const isDropbox = dest.provider === "dropbox";
                const isAccountLinkedReady =
                  (isGDrive &&
                    isAccountEnabled &&
                    Boolean(session) &&
                    hasGoogleDriveReady &&
                    dest.use_account !== false) ||
                  (isOneDrive &&
                    isAccountEnabled &&
                    Boolean(session) &&
                    hasOneDriveReady &&
                    dest.use_account !== false);
                const hasOAuthToken = Boolean(dest.oauth_token);
                const destSync = syncStatus?.destinations?.find(
                  (ds) => ds.destination_id === dest.id,
                );

                return (
                  <div
                    key={dest.id}
                    data-testid={`cloud-dest-card-${dest.id}`}
                    className="p-4 rounded-xl bg-eso-charcoal/30 border border-eso-charcoal space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-sm font-semibold text-eso-light">
                            {dest.name || meta.label}
                          </span>
                          {destSync && (
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-eso-navy/80 border border-eso-charcoal text-eso-stone">
                              {destSync.state}
                              {destSync.remote_revision
                                ? ` · Rev #${destSync.remote_revision}`
                                : ""}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-eso-stone flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>
                            Prefix:{" "}
                            <code className="text-eso-light">
                              {dest.prefix || "MundusBackups"}
                            </code>
                          </span>
                          {dest.provider === "s3" && dest.s3_config?.bucket && (
                            <span>
                              Bucket:{" "}
                              <code className="text-eso-light">
                                {dest.s3_config.bucket}
                              </code>
                            </span>
                          )}
                          {dest.provider === "azure" &&
                            dest.azure_config?.container && (
                              <span>
                                Container:{" "}
                                <code className="text-eso-light">
                                  {dest.azure_config.container}
                                </code>
                              </span>
                            )}
                          {isAccountLinkedReady ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                              <CheckCircle className="w-3.5 h-3.5" />
                              Connected via Mundus Account
                              {session?.email ? ` (${session.email})` : ""}
                            </span>
                          ) : (isGDrive || isOneDrive || isDropbox) &&
                            hasOAuthToken ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                              <CheckCircle className="w-3.5 h-3.5" />
                              Authenticated with {meta.shortLabel}
                            </span>
                          ) : isGDrive || isOneDrive || isDropbox ? (
                            <span className="text-amber-300">
                              Authentication required
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <label className="inline-flex items-center gap-1.5 text-xs text-eso-light cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dest.enabled !== false}
                            onChange={async (e) => {
                              await upsertDestination(
                                store.CloudDestination.createFrom({
                                  ...dest,
                                  enabled: e.target.checked,
                                }),
                              );
                              await fetchConfig();
                            }}
                            className="accent-eso-gold"
                          />
                          <span>Enabled</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-eso-light cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dest.sync_enabled !== false}
                            onChange={async (e) => {
                              await upsertDestination(
                                store.CloudDestination.createFrom({
                                  ...dest,
                                  sync_enabled: e.target.checked,
                                }),
                              );
                              await fetchConfig();
                            }}
                            className="accent-eso-gold"
                          />
                          <span>Auto-Sync</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-eso-charcoal/60">
                      {(isGDrive || isOneDrive || isDropbox) && (
                        <>
                          {isAccountLinkedReady ? (
                            <button
                              type="button"
                              disabled={
                                linkingProvider ===
                                (isGDrive ? "google" : "microsoft")
                              }
                              onClick={() =>
                                linkProvider(isGDrive ? "google" : "microsoft")
                              }
                              className="px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg border border-eso-charcoal-light cursor-pointer"
                            >
                              Re-Authorize
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={
                                authingDestId === dest.id ||
                                isSigningIn ||
                                Boolean(linkingProvider)
                              }
                              onClick={async () => {
                                setAuthingDestId(dest.id);
                                try {
                                  if (
                                    (isGDrive || isOneDrive) &&
                                    isAccountEnabled &&
                                    dest.use_account !== false
                                  ) {
                                    const p = isGDrive ? "google" : "microsoft";
                                    if (session) {
                                      await linkProvider(p);
                                    } else {
                                      await signIn(p);
                                    }
                                  } else {
                                    await authenticateDestination(dest.id);
                                    await fetchConfig();
                                    toast.success(
                                      `Connected ${dest.name || meta.label}!`,
                                    );
                                  }
                                } catch (err: any) {
                                  toast.error(
                                    err?.message || "Authentication failed",
                                  );
                                } finally {
                                  setAuthingDestId(null);
                                }
                              }}
                              className="px-3 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              {authingDestId === dest.id
                                ? "Connecting..."
                                : hasOAuthToken
                                  ? `Re-Authenticate ${meta.shortLabel}`
                                  : `Connect ${meta.shortLabel}`}
                            </button>
                          )}

                          {hasOAuthToken && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (dest.id === "legacy-gdrive") {
                                  await disconnectGDrive();
                                } else {
                                  await disconnectDestination(dest.id);
                                }
                                await fetchConfig();
                                toast.success(`${meta.label} disconnected`);
                              }}
                              className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              {isGDrive
                                ? "Disconnect Google Drive"
                                : `Disconnect ${meta.shortLabel}`}
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        disabled={testingDestId === dest.id}
                        onClick={async () => {
                          setTestingDestId(dest.id);
                          try {
                            await testDestination(dest);
                            toast.success(
                              `${dest.name || meta.label} connection verified!`,
                            );
                          } catch (err: any) {
                            toast.error(
                              err?.message || "Connection test failed",
                            );
                          } finally {
                            setTestingDestId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <PlugZap className="w-3.5 h-3.5 text-eso-gold" />
                        <span>
                          {testingDestId === dest.id
                            ? "Testing..."
                            : "Test Connection"}
                        </span>
                      </button>

                      {dest.enabled !== false && (
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => syncDestination(dest.id, "auto")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-eso-gold" />
                          <span>Sync Now</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openDestinationLocation(dest.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-eso-gold" />
                        <span>Open</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingDest(dest);
                          setIsDestModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await removeDestination(dest.id);
                          await fetchConfig();
                          toast.success(`Removed ${dest.name || meta.label}`);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <CloudDestinationModal
          isOpen={isDestModalOpen}
          initialDestination={editingDest}
          onClose={() => {
            setIsDestModalOpen(false);
            setEditingDest(null);
          }}
          onSave={async (dest) => {
            await upsertDestination(dest);
            await fetchConfig();
          }}
          onTest={async (dest) => {
            await testDestination(dest);
          }}
        />

        {/* Local Cache Folder */}
        <div className="p-6 border-b border-eso-charcoal space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-eso-light">
            <FolderOpen className="w-4 h-4 text-eso-gold" />
            <span>Local Backup Cache Directory</span>
          </div>
          <div className="flex gap-3">
            <input
              type="text"
              readOnly
              value={config.backup_path || "Auto-detect (~/.mundus/backups)"}
              className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2 text-eso-light font-mono text-xs"
            />
            <button
              type="button"
              onClick={selectBackupDirectory}
              className="px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-white text-xs font-medium cursor-pointer"
            >
              Browse...
            </button>
          </div>
        </div>

        {/* 4. 5 Granular Content Toggles */}
        <div className="p-6 border-b border-eso-charcoal space-y-2">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-base font-semibold text-white">
                What to Save in Cloud Sync
              </h3>
              <p className="text-xs text-eso-stone">
                Choose which categories are synchronized to your cloud storage
                and version history.
              </p>
            </div>
            <HelpButton topicId="backups-and-cloud#what-to-sync" />
          </div>

          <div className="divide-y divide-eso-charcoal/40">
            <SettingToggleRow
              icon={Database}
              title="SavedVariables (.lua Addon Settings & Game Data)"
              description="In-game addon settings, UI layouts, and character variable tables."
              helpTopicId="backups-and-cloud#sync-saved-variables"
              checked={includeSavedVars}
              onChange={(val) =>
                updateConfig({ backup_include_saved_variables: val })
              }
            />
            <SettingToggleRow
              icon={Package}
              title="Installed Addons Manifest"
              description="Record installed addon IDs so a new PC automatically downloads and installs them on restore."
              helpTopicId="backups-and-cloud#sync-addons-manifest"
              checked={includeAddons}
              onChange={(val) =>
                updateConfig({ backup_include_addon_list: val })
              }
            />
            <SettingToggleRow
              icon={Layers}
              title="Loadout Profiles & Character Assignments"
              description="Saved addon profiles, sub-profiles, and AddOnSettings.txt character links."
              helpTopicId="backups-and-cloud#sync-profiles"
              checked={includeProfiles}
              onChange={(val) => updateConfig({ backup_include_profiles: val })}
            />
            <SettingToggleRow
              icon={Sliders}
              title="App Preferences, Vendor Watchlist & Followed Authors"
              description="Theme, language, dashboard widget layout, vendor watchlist items, and author links."
              helpTopicId="backups-and-cloud#sync-preferences"
              checked={includePrefs}
              onChange={(val) =>
                updateConfig({ backup_include_preferences: val })
              }
            />
            <SettingToggleRow
              icon={Key}
              title="Mundus Social Identity (@handle & login key — password protection recommended)"
              description="Optionally include your @handle login key inside cloud backups so a new PC signs into your social profile automatically. We recommend turning on Password Protection below when this is enabled."
              helpTopicId="backups-and-cloud#sync-social-identity"
              checked={includeIdentity}
              onChange={(val) =>
                updateConfig({ backup_include_social_identity: val })
              }
            />
          </div>
        </div>

        {/* 5. Password-Protected Backups (Zero-Knowledge AES-256-GCM) */}
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-charcoal rounded-lg">
                {config.backup_encryption_enabled ? (
                  <Lock className="w-5 h-5 text-emerald-400" />
                ) : (
                  <Unlock className="w-5 h-5 text-eso-gold" />
                )}
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  Password-Protect Cloud Sync Backups (Zero-Knowledge AES-256)
                </h3>
                <p className="text-xs text-eso-stone">
                  Lock your cloud backups with a password before upload. Neither
                  Google, Amazon, nor Mundus can read them — only you can unlock
                  them using your password or your Mundus Recovery Key.
                </p>
              </div>
            </div>
            <HelpButton topicId="backups-and-cloud#zero-knowledge-encryption" />
          </div>

          {syncStatus?.state === "encrypted_locked" && (
            <form
              onSubmit={handleUnlockEncryption}
              className="p-4 bg-amber-950/30 border border-amber-700/60 rounded-xl space-y-3"
            >
              <div className="text-xs font-semibold text-amber-300">
                Cloud snapshots are password-protected. Unlock this machine with
                your Sync Password or Portable Recovery Key:
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="Enter Sync Passphrase or mundus-key-v1:..."
                  value={unlockSecretInput}
                  onChange={(e) => setUnlockSecretInput(e.target.value)}
                  className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-xs text-eso-light"
                />
                <button
                  type="submit"
                  disabled={isEncryptionBusy || !unlockSecretInput.trim()}
                  className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 cursor-pointer disabled:opacity-50"
                >
                  Unlock Vault
                </button>
              </div>
            </form>
          )}

          {config.backup_encryption_enabled ? (
            <div className="space-y-3">
              <div className="p-4 bg-emerald-950/20 border border-emerald-700/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                    <Lock className="w-4 h-4" />
                    <span>Password Protection Active (AES-256-GCM)</span>
                  </div>
                  <p className="text-xs text-eso-stone">
                    {config.backup_vault_key
                      ? "Your unlock key is cached safely on this computer so background sync works automatically."
                      : "Enter your backup password or Recovery Key above to unlock syncing on this PC."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await disableEncryption();
                    await fetchConfig();
                    toast.success(
                      "Password protection disabled for future snapshots",
                    );
                  }}
                  className="px-3 py-1.5 bg-eso-charcoal hover:bg-red-950/50 text-eso-light hover:text-red-300 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                >
                  Disable Encryption
                </button>
              </div>

              {exportedKey && !config.social_handle && (
                <div className="p-3 bg-eso-charcoal/60 border border-eso-gold/30 rounded-lg space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-eso-gold">
                      Backup Recovery Key (copy or download to a safe place)
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(exportedKey);
                          setCopiedKey(true);
                          toast.success("Copied recovery key!");
                          setTimeout(() => setCopiedKey(false), 2500);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-eso-gold hover:underline cursor-pointer"
                      >
                        {copiedKey ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey ? "Copied" : "Copy"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const saved =
                              await downloadRecoveryKey(exportedKey);
                            if (saved) {
                              toast.success("Recovery key downloaded!");
                            }
                          } catch (err: any) {
                            toast.error(
                              err?.message || "Failed to download key",
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 text-xs text-eso-gold hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>
                  <div className="font-mono text-[11px] text-eso-light break-all select-all">
                    {exportedKey}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleEnableEncryption}
              className="p-4 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl space-y-3"
            >
              <label className="block text-xs font-medium text-eso-stone">
                Set a Backup Protection Password
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  placeholder="Enter strong sync passphrase..."
                  value={passphraseInput}
                  onChange={(e) => setPassphraseInput(e.target.value)}
                  className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-xs text-eso-light"
                />
                <button
                  type="submit"
                  disabled={isEncryptionBusy}
                  className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 cursor-pointer disabled:opacity-50"
                >
                  {isEncryptionBusy
                    ? "Enabling..."
                    : "Enable Zero-Knowledge Encryption"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
