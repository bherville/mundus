import React, { useEffect, useRef, useState } from "react";
import {
  Shield,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Cloud,
  UserCheck,
  Lock,
  Copy,
  Download,
  Check,
  Settings,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAccountStore } from "../../stores/accountStore";
import { useBackupStore } from "../../stores/backupStore";
import { store } from "../../../wailsjs/go/models";
import {
  PrivacyServiceDefinition,
  PrivacyValues,
  extractPrivacyValues,
  buildAcknowledgedServicesMap,
} from "../../privacy/registry";
import { PrivacyControls } from "./PrivacyControls";
import { writeClipboardText } from "../../utils/clipboard";
import { downloadRecoveryKey } from "../../utils/recoveryKey";
import { toast } from "react-hot-toast";
import { HelpButton } from "../help/HelpButton";

interface PrivacyFeatureModalProps {
  unacknowledgedServices: PrivacyServiceDefinition[];
  onComplete: () => void | Promise<void>;
  onDeferSession?: () => void | Promise<void>;
}

export function PrivacyFeatureModal({
  unacknowledgedServices,
  onComplete,
  onDeferSession,
}: PrivacyFeatureModalProps) {
  const { t } = useTranslation();
  const { config, updateConfig, authenticateGoogleDrive } = useSettingsStore();
  const { session, isSigningIn, signIn, cancelAuth } = useAccountStore();
  const { setupEncryption } = useBackupStore();

  const hasAccountOrCloudSetup = unacknowledgedServices.some(
    (s) => s.id === "cloud_backups" || s.id === "mundus_account",
  );

  const [privacyValues, setPrivacyValues] = useState<PrivacyValues>(() =>
    extractPrivacyValues(config),
  );
  const [cloudProvider, setCloudProvider] = useState<string>(
    config?.cloud_provider || "local",
  );
  const [s3Endpoint, setS3Endpoint] = useState(
    config?.s3_config?.endpoint || "",
  );
  const [s3Bucket, setS3Bucket] = useState(config?.s3_config?.bucket || "");
  const [s3AccessKey, setS3AccessKey] = useState(
    config?.s3_config?.access_key || "",
  );
  const [s3SecretKey, setS3SecretKey] = useState(
    config?.s3_config?.secret_key || "",
  );

  const [includeSV, setIncludeSV] = useState(
    config?.backup_include_saved_variables ?? true,
  );
  const [includeAddons, setIncludeAddons] = useState(
    config?.backup_include_addon_list ?? true,
  );
  const [includeProfiles, setIncludeProfiles] = useState(
    config?.backup_include_profiles ?? true,
  );
  const [includePrefs, setIncludePrefs] = useState(
    config?.backup_include_preferences ?? true,
  );
  const [includeSocialIdentity, setIncludeSocialIdentity] = useState(
    config?.backup_include_social_identity ?? false,
  );

  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<
    string | null
  >(null);
  const [copiedRecoveryKey, setCopiedRecoveryKey] = useState(false);
  const [isSettingUpEncryption, setIsSettingUpEncryption] = useState(false);

  const hasUserEditedRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeferring, setIsDeferring] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasUserEditedRef.current && config) {
      setPrivacyValues(extractPrivacyValues(config));
      setCloudProvider(config.cloud_provider || "local");
      setS3Endpoint(config.s3_config?.endpoint || "");
      setS3Bucket(config.s3_config?.bucket || "");
      setS3AccessKey(config.s3_config?.access_key || "");
      setS3SecretKey(config.s3_config?.secret_key || "");
      setIncludeSV(config.backup_include_saved_variables ?? true);
      setIncludeAddons(config.backup_include_addon_list ?? true);
      setIncludeProfiles(config.backup_include_profiles ?? true);
      setIncludePrefs(config.backup_include_preferences ?? true);
      setIncludeSocialIdentity(config.backup_include_social_identity ?? false);
    }
  }, [config]);

  const serviceIds = unacknowledgedServices.map((s) => s.id);

  const hasAccountConnected = Boolean(
    session?.user_id || config?.account_session_token,
  );
  const isGoogleConnectedViaAccount = Boolean(
    session?.linked_providers?.some(
      (p) => p.provider === "google" && p.has_drive_scope,
    ),
  );
  const isAccountToggleEnabled =
    privacyValues.mundus_account_enabled !== false;
  const isCloudBackupsToggleEnabled =
    privacyValues.cloud_backups_enabled !== false;

  const handleSetupEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.length < 8) {
      toast.error("Passphrase must be at least 8 characters");
      return;
    }
    if (passphrase !== confirmPassphrase) {
      toast.error("Passphrases do not match");
      return;
    }
    setIsSettingUpEncryption(true);
    try {
      const recoveryKey = await setupEncryption(passphrase);
      if (recoveryKey) {
        setGeneratedRecoveryKey(recoveryKey);
      }
      setPassphrase("");
      setConfirmPassphrase("");
    } catch {
      // store handles toast
    } finally {
      setIsSettingUpEncryption(false);
    }
  };

  const handleSave = async (openAccountSettingsAfter = false) => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const updates: Record<string, any> = {
        acknowledged_privacy_services: buildAcknowledgedServicesMap(
          config,
          serviceIds,
        ),
      };

      for (const svc of unacknowledgedServices) {
        if (privacyValues[svc.configKey] !== undefined) {
          updates[svc.configKey] = privacyValues[svc.configKey];
        }
        const subControls = [
          ...(svc.subControl ? [svc.subControl] : []),
          ...(svc.subControls || []),
        ];
        for (const control of subControls) {
          if (privacyValues[control.configKey] !== undefined) {
            updates[control.configKey] = privacyValues[control.configKey];
          }
        }
      }

      if (hasAccountOrCloudSetup) {
        updates.cloud_provider = cloudProvider;
        if (cloudProvider === "s3") {
          updates.s3_config = new store.S3Config({
            endpoint: s3Endpoint,
            region: config?.s3_config?.region || "us-east-1",
            bucket: s3Bucket,
            access_key: s3AccessKey,
            secret_key: s3SecretKey,
          });
        }
        updates.backup_include_saved_variables = includeSV;
        updates.backup_include_addon_list = includeAddons;
        updates.backup_include_profiles = includeProfiles;
        updates.backup_include_preferences = includePrefs;
        updates.backup_include_social_identity = includeSocialIdentity;
      }

      await updateConfig(updates);
      const storeError = useSettingsStore.getState?.()?.error;
      if (storeError) {
        throw new Error(storeError);
      }

      toast.success(
        t("privacyModal.toastSaved", "Privacy preferences saved."),
      );
      await onComplete();
      if (openAccountSettingsAfter) {
        window.location.hash = "#/settings/account";
      }
    } catch (err: any) {
      const message =
        err?.message ||
        t(
          "privacyModal.toastFailed",
          "Failed to save privacy preferences. Please try again.",
        );
      setSaveError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeferSession = async () => {
    setIsDeferring(true);
    try {
      if (onDeferSession) {
        await onDeferSession();
      } else {
        useSettingsStore
          .getState?.()
          ?.setSessionPromptSuppressed?.("privacy_consent", true);
        await onComplete();
      }
    } finally {
      setIsDeferring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-feature-modal-title"
        className="max-w-2xl w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100vh-2rem)]"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-eso-charcoal bg-eso-navy/90 flex items-start gap-4 shrink-0">
          <div className="p-3 bg-eso-charcoal rounded-xl border border-eso-gold/30 shrink-0">
            <Shield className="w-6 h-6 text-eso-gold" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                id="privacy-feature-modal-title"
                className="text-xl font-bold text-eso-light"
              >
                {t(
                  "privacyModal.title",
                  "New Connected Features & Privacy Review",
                )}
              </h2>
              <HelpButton topicId="privacy-and-security#upgrade-consent" />
              <span className="bg-eso-gold/20 text-eso-gold text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                NEW
              </span>
            </div>
            <p className="text-xs text-eso-stone mt-1 leading-relaxed">
              {t(
                "privacyModal.description",
                "Mundus has added new feature(s) that connect to external network services. Because your privacy is paramount, you can review and configure your preferences before using them.",
              )}
            </p>
          </div>
        </div>

        {/* Scrollable Privacy Controls + Optional Upgrade Account/Sync Setup */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4">
          {saveError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/50 text-xs text-red-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-red-100">
                  {t(
                    "privacyModal.saveErrorTitle",
                    "Could not save privacy preferences",
                  )}
                </p>
                <p className="text-red-200/90">{saveError}</p>
              </div>
            </div>
          )}

          <PrivacyControls
            variant="wizard"
            serviceIds={serviceIds}
            hideDisclosures={true}
            values={privacyValues}
            onChange={(key, val) => {
              hasUserEditedRef.current = true;
              setPrivacyValues((prev) => ({ ...prev, [key]: val }));
            }}
          />

          {hasAccountOrCloudSetup && (
            <div className="pt-2 space-y-4 border-t border-eso-charcoal">
              <div>
                <h3 className="text-sm font-bold text-eso-light flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-eso-gold" />
                  <span>Account &amp; Cloud Sync Setup (Optional)</span>
                  <HelpButton
                    variant="subtle"
                    topicId="backups-and-cloud#cloud-sync"
                  />
                </h3>
                <p className="text-xs text-eso-stone mt-0.5">
                  Set up Mundus Account sign-in, Cloud Sync storage, synced
                  categories, or backup password protection right now, or
                  configure later in Settings -&gt; Account &amp; Sync.
                </p>
              </div>

              {isAccountToggleEnabled && (
                <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold text-eso-light flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-eso-gold" />
                        <span>Mundus Account (Google / GitLab / Microsoft)</span>
                        <HelpButton
                          variant="subtle"
                          topicId="mundus-account#linked-providers"
                        />
                      </h4>
                      <p className="text-[11px] text-eso-stone mt-0.5">
                        Sign in to link your @handle directory profile and
                        enable Google Drive or OneDrive sync across devices.
                      </p>
                    </div>
                    {hasAccountConnected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>
                          Signed in
                          {session?.handle || config?.account_handle
                            ? ` (@${session?.handle || config?.account_handle})`
                            : ""}
                        </span>
                      </span>
                    )}
                  </div>

                  {!hasAccountConnected && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void signIn("google")}
                        className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Sign in with Google
                      </button>
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void signIn("gitlab")}
                        className="px-3 py-1.5 bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Sign in with GitLab
                      </button>
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void signIn("microsoft")}
                        className="px-3 py-1.5 bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Sign in with Microsoft
                      </button>
                      {isSigningIn && (
                        <button
                          type="button"
                          onClick={() => void cancelAuth()}
                          className="px-2.5 py-1.5 text-xs text-amber-300 hover:underline cursor-pointer"
                        >
                          Cancel Sign-In
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {isCloudBackupsToggleEnabled && (
                <>
                  <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold text-eso-light flex items-center gap-1.5">
                          <span>Cloud Sync Destination</span>
                          <HelpButton
                            variant="subtle"
                            topicId="backups-and-cloud#google-drive"
                          />
                        </h4>
                        <p className="text-[11px] text-eso-stone mt-0.5">
                          Choose where your rolling snapshots and multi-machine
                          sync backups live.
                        </p>
                      </div>
                      <select
                        aria-label="Cloud Sync Destination"
                        value={cloudProvider}
                        onChange={(e) => {
                          hasUserEditedRef.current = true;
                          setCloudProvider(e.target.value);
                        }}
                        className="bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                      >
                        <option value="local">Local Snapshots Only</option>
                        <option value="gdrive">Google Drive</option>
                        <option value="s3">Amazon S3 / S3-Compatible</option>
                      </select>
                    </div>

                    {cloudProvider === "gdrive" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-eso-navy/60 rounded-lg border border-eso-charcoal text-xs">
                        <span className="text-eso-stone">
                          {isGoogleConnectedViaAccount
                            ? "Connected automatically via your Mundus Google sign-in."
                            : config?.gdrive_token
                              ? "Standalone Google Drive connected."
                              : "Authorize Google Drive access to sync across machines."}
                        </span>
                        {!isGoogleConnectedViaAccount &&
                          !config?.gdrive_token &&
                          authenticateGoogleDrive && (
                            <button
                              type="button"
                              onClick={() => void authenticateGoogleDrive()}
                              className="px-3 py-1 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
                            >
                              Connect Google Drive
                            </button>
                          )}
                      </div>
                    )}

                    {cloudProvider === "s3" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-eso-navy/60 rounded-lg border border-eso-charcoal">
                        <input
                          type="text"
                          placeholder="S3 Endpoint (optional for AWS)"
                          value={s3Endpoint}
                          onChange={(e) => {
                            hasUserEditedRef.current = true;
                            setS3Endpoint(e.target.value);
                          }}
                          className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                        />
                        <input
                          type="text"
                          placeholder="Bucket Name"
                          value={s3Bucket}
                          onChange={(e) => {
                            hasUserEditedRef.current = true;
                            setS3Bucket(e.target.value);
                          }}
                          className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                        />
                        <input
                          type="text"
                          placeholder="Access Key ID"
                          value={s3AccessKey}
                          onChange={(e) => {
                            hasUserEditedRef.current = true;
                            setS3AccessKey(e.target.value);
                          }}
                          className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                        />
                        <input
                          type="password"
                          placeholder="Secret Access Key"
                          value={s3SecretKey}
                          onChange={(e) => {
                            hasUserEditedRef.current = true;
                            setS3SecretKey(e.target.value);
                          }}
                          className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                        />
                      </div>
                    )}
                  </div>

                  {/* 5 Data Sync Toggles */}
                  <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-2">
                    <h4 className="text-xs font-semibold text-eso-light flex items-center gap-1.5">
                      <span>What to Sync in Your Cloud Backup</span>
                      <HelpButton
                        variant="subtle"
                        topicId="backups-and-cloud#what-to-sync"
                      />
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={includeSV}
                            onChange={(e) => {
                              hasUserEditedRef.current = true;
                              setIncludeSV(e.target.checked);
                            }}
                            className="accent-eso-gold shrink-0"
                          />
                          <span className="text-eso-light font-medium">
                            SavedVariables (.lua)
                          </span>
                        </label>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#sync-saved-variables"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={includeAddons}
                            onChange={(e) => {
                              hasUserEditedRef.current = true;
                              setIncludeAddons(e.target.checked);
                            }}
                            className="accent-eso-gold shrink-0"
                          />
                          <span className="text-eso-light font-medium">
                            Installed Addons Manifest
                          </span>
                        </label>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#sync-addons-manifest"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={includeProfiles}
                            onChange={(e) => {
                              hasUserEditedRef.current = true;
                              setIncludeProfiles(e.target.checked);
                            }}
                            className="accent-eso-gold shrink-0"
                          />
                          <span className="text-eso-light font-medium">
                            Loadout Profiles &amp; Characters
                          </span>
                        </label>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#sync-profiles"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={includePrefs}
                            onChange={(e) => {
                              hasUserEditedRef.current = true;
                              setIncludePrefs(e.target.checked);
                            }}
                            className="accent-eso-gold shrink-0"
                          />
                          <span className="text-eso-light font-medium">
                            Preferences, Watchlist &amp; Followed Authors
                          </span>
                        </label>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#sync-preferences"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal sm:col-span-2">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={includeSocialIdentity}
                            onChange={(e) => {
                              hasUserEditedRef.current = true;
                              setIncludeSocialIdentity(e.target.checked);
                            }}
                            className="accent-eso-gold shrink-0"
                          />
                          <span className="text-eso-light font-medium">
                            Mundus Social Identity (@handle &amp; login key — password protection recommended)
                          </span>
                        </label>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#sync-social-identity"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Password Protection / Zero-Knowledge Encryption */}
                  <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-2">
                    <h4 className="text-xs font-semibold text-eso-light flex items-center gap-1.5 flex-wrap">
                      <Lock className="w-3.5 h-3.5 text-eso-gold" />
                      <span>Password-Protect Cloud Sync Backups (Optional)</span>
                      <HelpButton
                        variant="subtle"
                        topicId="backups-and-cloud#zero-knowledge-encryption"
                      />
                    </h4>
                    <p className="text-[11px] text-eso-stone leading-relaxed">
                      Lock your cloud backups with a password before they leave
                      your PC. Neither Google, Amazon, nor Mundus can read your
                      files — only you can unlock them on another computer using
                      your password or your Mundus Recovery Key.
                    </p>
                    {config?.backup_encryption_enabled ? (
                      <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Password protection (AES-256) enabled.</span>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSetupEncryption}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="password"
                          value={passphrase}
                          onChange={(e) => setPassphrase(e.target.value)}
                          placeholder="Backup password (min 8 chars)"
                          className="flex-1 min-w-[140px] bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                        />
                        <input
                          type="password"
                          value={confirmPassphrase}
                          onChange={(e) => setConfirmPassphrase(e.target.value)}
                          placeholder="Confirm password"
                          className="flex-1 min-w-[140px] bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                        />
                        <button
                          type="submit"
                          disabled={
                            isSettingUpEncryption || passphrase.length < 8
                          }
                          className="px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-gold/50 text-eso-gold text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          {isSettingUpEncryption
                            ? "Locking..."
                            : "Enable Password Lock"}
                        </button>
                      </form>
                    )}

                    {generatedRecoveryKey && (
                      <div className="p-2 bg-eso-navy/80 border border-eso-gold/40 rounded-lg flex flex-wrap items-center justify-between gap-2">
                        <code className="text-[11px] font-mono text-eso-gold break-all select-all flex-1 min-w-0">
                          {generatedRecoveryKey}
                        </code>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok =
                                await writeClipboardText(generatedRecoveryKey);
                              if (ok) {
                                setCopiedRecoveryKey(true);
                                toast.success("Copied Recovery Key");
                                setTimeout(
                                  () => setCopiedRecoveryKey(false),
                                  2000,
                                );
                              }
                            }}
                            className="px-2 py-1 bg-eso-gold text-eso-navy text-[11px] font-bold rounded flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            {copiedRecoveryKey ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedRecoveryKey ? "Copied" : "Copy"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const saved = await downloadRecoveryKey(
                                  generatedRecoveryKey,
                                  config?.social_handle,
                                );
                                if (saved) {
                                  toast.success("Downloaded Recovery Key");
                                }
                              } catch (err: any) {
                                toast.error(
                                  err?.message || "Failed to download key",
                                );
                              }
                            }}
                            className="px-2 py-1 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-gold/50 text-eso-gold text-[11px] font-bold rounded flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-eso-charcoal flex flex-wrap items-center justify-end gap-3 bg-eso-charcoal/20 shrink-0">
          {saveError && (
            <button
              type="button"
              disabled={isSaving || isDeferring}
              onClick={handleDeferSession}
              className="px-4 py-2.5 text-xs font-semibold text-eso-stone hover:text-eso-light bg-eso-charcoal/70 hover:bg-eso-charcoal rounded-lg border border-eso-charcoal-light/40 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {t(
                "privacyModal.deferSession",
                "Continue for This Session",
              )}
            </button>
          )}
          {hasAccountOrCloudSetup && (
            <button
              type="button"
              disabled={isSaving || isDeferring}
              onClick={() => void handleSave(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-eso-gold" />
              <span>Save &amp; Open Account Settings</span>
            </button>
          )}
          <button
            type="button"
            disabled={isSaving || isDeferring}
            onClick={() => void handleSave(false)}
            className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-eso-gold-dim transition-colors shadow-lg shadow-eso-gold/10 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>
              {isSaving
                ? t("privacyModal.saving", "Saving...")
                : t("privacyModal.savePreferences", "Save Privacy Preferences")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
