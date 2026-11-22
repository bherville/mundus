import React, { useState } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import { useAccountStore } from "../stores/accountStore";
import { useBackupStore } from "../stores/backupStore";
import { useSocialStore } from "../stores/socialStore";
import {
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  ArrowRight,
  ArrowLeft,
  Shield,
  Cloud,
  UserCheck,
  Key,
  Lock,
  Loader2,
  CloudDownload,
  RefreshCw,
  Copy,
  Download,
  Check,
  AlertTriangle,
} from "lucide-react";
import { AutoDetectModal } from "../components/AutoDetectModal";
import { GetVersion } from "../../wailsjs/go/main/App";
import { store } from "../../wailsjs/go/models";
import {
  PrivacyControls,
  PrivacyValues,
} from "../components/privacy/PrivacyControls";
import {
  extractPrivacyValues,
  buildPrivacyConfigPatch,
} from "../privacy/registry";
import { HelpButton } from "../components/help/HelpButton";
import { writeClipboardText } from "../utils/clipboard";
import { downloadRecoveryKey } from "../utils/recoveryKey";
import { toast } from "react-hot-toast";

interface SetupWizardViewProps {
  onCompleted?: () => void;
}

export function SetupWizardView({ onCompleted }: SetupWizardViewProps = {}) {
  const {
    config,
    updateConfig,
    selectDirectory,
    addContext,
    switchContext,
    authenticateGoogleDrive,
  } = useSettingsStore();
  const { session, isSigningIn, signIn, cancelAuth } = useAccountStore();
  const {
    syncStatus,
    isSyncing,
    fetchSyncStatus,
    syncNow,
    setupEncryption,
    unlockEncryption,
  } = useBackupStore();
  const {
    registerProfile,
    importRecoveryKey,
    requestRecovery,
    verifyRecovery,
  } = useSocialStore();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [contexts, setContexts] = useState<
    { name: string; addonPath: string }[]
  >([{ name: "Live", addonPath: "" }]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Step 2: Account & Cloud Sync state
  const [accountMode, setAccountMode] = useState<"new" | "restore">("new");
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

  // 5 sync toggles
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

  // Social @handle claim / recovery
  const [showHandleForm, setShowHandleForm] = useState(false);
  const [handleInput, setHandleInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [isClaimingHandle, setIsClaimingHandle] = useState(false);

  const [recoveryKeyInput, setRecoveryKeyInput] = useState("");
  const [recoveryIdentifier, setRecoveryIdentifier] = useState("");
  const [recoveryOtp, setRecoveryOtp] = useState("");
  const [recoveryOtpSent, setRecoveryOtpSent] = useState(false);
  const [isRecoveringHandle, setIsRecoveringHandle] = useState(false);

  // Encryption setup / unlock
  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<
    string | null
  >(null);
  const [copiedRecoveryKey, setCopiedRecoveryKey] = useState(false);
  const [isSettingUpEncryption, setIsSettingUpEncryption] = useState(false);

  const [unlockSecret, setUnlockSecret] = useState("");
  const [isUnlockingVault, setIsUnlockingVault] = useState(false);
  const [isCheckingSync, setIsCheckingSync] = useState(false);

  // Step 3: Privacy
  const [privacyValues, setPrivacyValues] = useState<PrivacyValues>(() =>
    extractPrivacyValues(config),
  );
  const [isCompleting, setIsCompleting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleAutoDetectSuccess = (detected: Record<string, string>) => {
    const newContexts: { name: string; addonPath: string }[] = [];
    if (detected["Live"]) {
      newContexts.push({ name: "Live", addonPath: detected["Live"] });
    }
    if (detected["PTS"]) {
      newContexts.push({ name: "PTS", addonPath: detected["PTS"] });
    }

    if (newContexts.length > 0) {
      setContexts(newContexts);
    }
    setIsModalOpen(false);
  };

  const handleSelectDir = async (index: number) => {
    const path = await selectDirectory();
    if (path) {
      const newCtxs = [...contexts];
      newCtxs[index].addonPath = path;
      setContexts(newCtxs);
    }
  };

  const handleAddContextLine = () => {
    setContexts([
      ...contexts,
      { name: `Context ${contexts.length + 1}`, addonPath: "" },
    ]);
  };

  const handleRemoveContextLine = (index: number) => {
    setContexts(contexts.filter((_, i) => i !== index));
  };

  const syncContextsAndCloudDraft = async () => {
    for (const ctx of contexts) {
      if (ctx.name && ctx.addonPath) {
        await addContext(ctx.name, ctx.addonPath);
      }
    }
    if (contexts[0]?.name) {
      await switchContext(contexts[0].name);
    }
    await updateConfig({
      cloud_provider: cloudProvider,
      s3_config: new store.S3Config({
        endpoint: s3Endpoint,
        region: config?.s3_config?.region || "us-east-1",
        bucket: s3Bucket,
        access_key: s3AccessKey,
        secret_key: s3SecretKey,
      }),
      backup_include_saved_variables: includeSV,
      backup_include_addon_list: includeAddons,
      backup_include_profiles: includeProfiles,
      backup_include_preferences: includePrefs,
      backup_include_social_identity: includeSocialIdentity,
    });
  };

  const handleCheckRemoteSync = async () => {
    setIsCheckingSync(true);
    try {
      await syncContextsAndCloudDraft();
      await fetchSyncStatus();
    } catch (err: any) {
      toast.error(err.message || "Failed to check remote sync state");
    } finally {
      setIsCheckingSync(false);
    }
  };

  const handlePullRestore = async () => {
    try {
      await syncContextsAndCloudDraft();
      await syncNow("pull");
    } catch (err: any) {
      toast.error(err.message || "Failed to start cloud restore");
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockSecret.trim()) return;
    setIsUnlockingVault(true);
    try {
      await syncContextsAndCloudDraft();
      await unlockEncryption(unlockSecret.trim());
      setUnlockSecret("");
      await fetchSyncStatus();
    } catch {
      // handled by store toast
    } finally {
      setIsUnlockingVault(false);
    }
  };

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

  const handleClaimSocialHandle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim()) return;
    setIsClaimingHandle(true);
    try {
      await registerProfile(
        handleInput.trim(),
        displayNameInput.trim() || handleInput.trim(),
        emailInput.trim(),
        "public",
        "public",
        "public",
      );
      toast.success(`Claimed @${handleInput.trim()}!`);
      setShowHandleForm(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to claim handle");
    } finally {
      setIsClaimingHandle(false);
    }
  };

  const handleRecoverByKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryKeyInput.trim()) return;
    setIsRecoveringHandle(true);
    try {
      const profile = await importRecoveryKey(recoveryKeyInput.trim());
      toast.success(`Recovered @${profile.handle}!`);
      setRecoveryKeyInput("");
    } catch (err: any) {
      toast.error(err.message || "Invalid recovery key");
    } finally {
      setIsRecoveringHandle(false);
    }
  };

  const handleRequestEmailOtp = async () => {
    if (!recoveryIdentifier.trim()) return;
    setIsRecoveringHandle(true);
    try {
      await requestRecovery(recoveryIdentifier.trim());
      setRecoveryOtpSent(true);
      toast.success("Recovery code sent if an account matches");
    } catch (err: any) {
      toast.error(err.message || "Failed to send recovery code");
    } finally {
      setIsRecoveringHandle(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryIdentifier.trim() || !recoveryOtp.trim()) return;
    setIsRecoveringHandle(true);
    try {
      const profile = await verifyRecovery(
        recoveryIdentifier.trim(),
        recoveryOtp.trim(),
      );
      toast.success(`Recovered @${profile.handle}!`);
      setRecoveryOtp("");
      setRecoveryOtpSent(false);
    } catch (err: any) {
      toast.error(err.message || "Invalid verification code");
    } finally {
      setIsRecoveringHandle(false);
    }
  };

  const handleComplete = async () => {
    setSaveError(null);
    setIsCompleting(true);
    try {
      for (const ctx of contexts) {
        if (ctx.name && ctx.addonPath) {
          await addContext(ctx.name, ctx.addonPath);
        }
      }
      if (contexts[0]?.name) {
        await switchContext(contexts[0].name);
      }

      let currentVersion = "";
      try {
        currentVersion = await GetVersion();
      } catch {
        // ignore
      }

      await updateConfig({
        setup_complete: true,
        last_seen_app_version: currentVersion,
        update_check_prompted: true,
        cloud_provider: cloudProvider,
        s3_config: new store.S3Config({
          endpoint: s3Endpoint,
          region: config?.s3_config?.region || "us-east-1",
          bucket: s3Bucket,
          access_key: s3AccessKey,
          secret_key: s3SecretKey,
        }),
        backup_include_saved_variables: includeSV,
        backup_include_addon_list: includeAddons,
        backup_include_profiles: includeProfiles,
        backup_include_preferences: includePrefs,
        backup_include_social_identity: includeSocialIdentity,
        ...buildPrivacyConfigPatch(
          privacyValues,
          config || { setup_complete: true },
        ),
      });
      onCompleted?.();
    } catch (err: any) {
      const msg =
        err?.message ||
        "Failed to save setup settings. Please check permissions and retry.";
      setSaveError(msg);
    } finally {
      setIsCompleting(false);
    }
  };

  const isReady =
    contexts.length > 0 &&
    contexts.every((c) => c.name.trim() !== "" && c.addonPath !== "");

  const helpTopicId =
    currentStep === 1
      ? "getting-started#first-run-setup"
      : currentStep === 2
        ? "backups-and-cloud#cloud-sync"
        : "privacy-and-security#architecture";

  const hasAccountConnected = Boolean(
    session?.user_id || config?.account_session_token,
  );
  const isGoogleConnectedViaAccount = Boolean(
    session?.linked_providers?.some(
      (p) => p.provider === "google" && p.has_drive_scope,
    ),
  );
  const hasRemoteSnapshot = Boolean(
    syncStatus &&
      (syncStatus.remote_revision > 0 ||
        syncStatus.state === "cloud_ahead" ||
        syncStatus.state === "conflict" ||
        syncStatus.state === "synced" ||
        syncStatus.state === "encrypted_locked"),
  );

  return (
    <div className="flex h-screen bg-eso-charcoal items-center justify-center p-4 sm:p-8">
      <div className="max-w-3xl w-full max-h-[92vh] bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden flex flex-col relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-eso-gold-dim to-eso-gold" />

        <div className="p-6 sm:p-10 flex-1 min-h-0 flex flex-col">
          <div className="text-center mb-5 relative shrink-0">
            <div className="absolute right-0 top-0">
              <HelpButton topicId={helpTopicId} />
            </div>
            <h1 className="text-3xl sm:text-4xl font-display text-eso-gold tracking-wider uppercase mb-1">
              Mundus
            </h1>
            <p className="text-sm text-eso-stone">
              Welcome to your ESO Addon &amp; Cloud Sync Manager
            </p>
          </div>

          {/* 3-Step Stepper Progress Indicator */}
          <div className="flex items-center justify-center gap-2 sm:gap-3 mb-6 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                currentStep === 1
                  ? "bg-eso-gold text-eso-navy"
                  : "bg-eso-charcoal text-eso-stone hover:text-eso-light"
              }`}
            >
              <span>1</span>
              <span>Game Folders</span>
            </button>
            <div className="w-6 h-0.5 bg-eso-charcoal hidden sm:block" />
            <button
              type="button"
              onClick={() => {
                if (isReady) setCurrentStep(2);
              }}
              disabled={!isReady}
              className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                currentStep === 2
                  ? "bg-eso-gold text-eso-navy"
                  : isReady
                    ? "bg-eso-charcoal text-eso-stone hover:text-eso-light cursor-pointer"
                    : "bg-eso-charcoal/50 text-eso-stone/50 cursor-not-allowed"
              }`}
            >
              <span>2</span>
              <span>Account &amp; Cloud Sync</span>
            </button>
            <div className="w-6 h-0.5 bg-eso-charcoal hidden sm:block" />
            <button
              type="button"
              onClick={() => {
                if (isReady) setCurrentStep(3);
              }}
              disabled={!isReady}
              className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                currentStep === 3
                  ? "bg-eso-gold text-eso-navy"
                  : isReady
                    ? "bg-eso-charcoal text-eso-stone hover:text-eso-light cursor-pointer"
                    : "bg-eso-charcoal/50 text-eso-stone/50 cursor-not-allowed"
              }`}
            >
              <span>3</span>
              <span>Privacy &amp; Network</span>
            </button>
          </div>

          {currentStep === 1 && (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                <div className="p-6 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal space-y-4">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-3 mb-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-xl font-semibold text-eso-light mb-1">
                        Configure Contexts
                      </h2>
                      <p className="text-sm text-eso-stone">
                        Mundus uses &ldquo;Contexts&rdquo; to manage addons for
                        multiple installations (e.g. Live, PTS, EU). Add at
                        least one.
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-sm font-bold rounded-lg transition-colors border border-eso-gold cursor-pointer"
                      >
                        <Search className="w-4 h-4" /> Auto-Detect
                      </button>
                      <button
                        type="button"
                        onClick={handleAddContextLine}
                        className="flex items-center gap-2 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light text-sm font-medium rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Add
                      </button>
                    </div>
                  </div>

                  {contexts.map((ctx, index) => (
                    <div
                      key={index}
                      className="flex items-end gap-3 bg-eso-navy p-3 rounded-lg border border-eso-charcoal"
                    >
                      <div className="flex-1">
                        <label className="block text-xs text-eso-stone mb-1 ml-1">
                          Name
                        </label>
                        <input
                          type="text"
                          value={ctx.name}
                          onChange={(e) => {
                            const newCtxs = [...contexts];
                            newCtxs[index].name = e.target.value;
                            setContexts(newCtxs);
                          }}
                          placeholder="e.g. Live"
                          className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none focus:border-eso-gold/50"
                        />
                      </div>
                      <div className="flex-[2]">
                        <label className="block text-xs text-eso-stone mb-1 ml-1">
                          Addon Folder
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            readOnly
                            value={ctx.addonPath}
                            placeholder="No path selected"
                            className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSelectDir(index)}
                            className="px-3 py-2 bg-eso-charcoal hover:bg-eso-stone/20 rounded-lg text-eso-light font-medium transition-colors cursor-pointer"
                          >
                            Browse
                          </button>
                        </div>
                      </div>
                      {contexts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveContextLine(index)}
                          className="p-2 text-eso-stone hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors h-[38px] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-eso-charcoal/50 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  disabled={!isReady}
                  className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Next: Account &amp; Cloud Sync</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-semibold text-eso-light mb-1">
                    <Cloud className="w-5 h-5 text-eso-gold" />
                    Account &amp; Cloud Sync (Optional)
                  </h2>
                  <p className="text-sm text-eso-stone">
                    Restore an existing machine&apos;s SavedVariables, addons,
                    and profiles from Google Drive or S3, or configure Cloud
                    Sync for this machine. You can skip this and set it up
                    later in Settings.
                  </p>
                </div>

                {/* Mode Tabs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAccountMode("new")}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      accountMode === "new"
                        ? "bg-eso-gold/10 border-eso-gold text-eso-light"
                        : "bg-eso-charcoal/40 border-eso-charcoal text-eso-stone hover:text-eso-light"
                    }`}
                  >
                    <div className="text-sm font-bold text-eso-light">
                      New Setup / Configure Sync
                    </div>
                    <div className="text-xs text-eso-stone mt-0.5">
                      Choose what to sync across PCs and optionally enable
                      Zero-Knowledge encryption.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountMode("restore")}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      accountMode === "restore"
                        ? "bg-eso-gold/10 border-eso-gold text-eso-light"
                        : "bg-eso-charcoal/40 border-eso-charcoal text-eso-stone hover:text-eso-light"
                    }`}
                  >
                    <div className="text-sm font-bold text-eso-light flex items-center gap-1.5">
                      <CloudDownload className="w-4 h-4 text-eso-gold" />
                      <span>I&apos;m an Existing User — Restore Setup</span>
                    </div>
                    <div className="text-xs text-eso-stone mt-0.5">
                      Sign in with Mundus Account, Google Drive, or your
                      Recovery Key to pull your setup.
                    </div>
                  </button>
                </div>

                {/* Mundus Account OAuth Sign-In */}
                <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-eso-light flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-eso-gold" />
                        <span>Mundus Account (Google / GitLab / Microsoft)</span>
                        <HelpButton
                          variant="subtle"
                          topicId="mundus-account#linked-providers"
                        />
                      </h3>
                      <p className="text-xs text-eso-stone mt-0.5">
                        Sign in to sync your social directory handle and connect
                        Google Drive or OneDrive automatically.
                      </p>
                    </div>
                    {hasAccountConnected ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Signed in
                        {session?.handle || config?.account_handle
                          ? ` (@${session?.handle || config?.account_handle})`
                          : ""}
                      </span>
                    ) : null}
                  </div>

                  {!hasAccountConnected && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void signIn("google")}
                        className="px-3.5 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Sign in with Google
                      </button>
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void signIn("gitlab")}
                        className="px-3.5 py-1.5 bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Sign in with GitLab
                      </button>
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void signIn("microsoft")}
                        className="px-3.5 py-1.5 bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Sign in with Microsoft
                      </button>
                      {isSigningIn && (
                        <button
                          type="button"
                          onClick={() => void cancelAuth()}
                          className="px-3 py-1.5 text-xs text-amber-300 hover:underline cursor-pointer"
                        >
                          Cancel Sign-In
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Cloud Storage Destination */}
                <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-eso-light flex items-center gap-1.5">
                        <span>Cloud Storage Destination</span>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#google-drive"
                        />
                      </h3>
                      <p className="text-xs text-eso-stone mt-0.5">
                        Archives stay on your machine or your own Google Drive /
                        S3 storage — never stored on Mundus servers.
                      </p>
                    </div>
                    <select
                      aria-label="Cloud Storage Destination"
                      value={cloudProvider}
                      onChange={(e) => setCloudProvider(e.target.value)}
                      className="bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                    >
                      <option value="local">Local Snapshots Only</option>
                      <option value="gdrive">Google Drive</option>
                      <option value="s3">Amazon S3 / S3-Compatible</option>
                    </select>
                  </div>

                  {cloudProvider === "gdrive" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-eso-navy/60 rounded-lg border border-eso-charcoal">
                      <div className="text-xs text-eso-stone">
                        {isGoogleConnectedViaAccount
                          ? "Connected automatically via your Mundus Google sign-in."
                          : config?.gdrive_token
                            ? "Standalone Google Drive connected."
                            : "Authorize Google Drive appData/drive.file access to sync."}
                      </div>
                      {!isGoogleConnectedViaAccount && !config?.gdrive_token && (
                        <button
                          type="button"
                          onClick={() => void authenticateGoogleDrive()}
                          className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
                        >
                          Connect Google Drive
                        </button>
                      )}
                    </div>
                  )}

                  {cloudProvider === "s3" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 bg-eso-navy/60 rounded-lg border border-eso-charcoal">
                      <input
                        type="text"
                        placeholder="S3 Endpoint (optional for AWS)"
                        value={s3Endpoint}
                        onChange={(e) => setS3Endpoint(e.target.value)}
                        className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                      />
                      <input
                        type="text"
                        placeholder="Bucket Name"
                        value={s3Bucket}
                        onChange={(e) => setS3Bucket(e.target.value)}
                        className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                      />
                      <input
                        type="text"
                        placeholder="Access Key ID"
                        value={s3AccessKey}
                        onChange={(e) => setS3AccessKey(e.target.value)}
                        className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                      />
                      <input
                        type="password"
                        placeholder="Secret Access Key"
                        value={s3SecretKey}
                        onChange={(e) => setS3SecretKey(e.target.value)}
                        className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                      />
                    </div>
                  )}
                </div>

                {accountMode === "restore" ? (
                  <div className="space-y-4">
                    {/* Optional Portable @handle recovery */}
                    <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                      <h3 className="text-sm font-semibold text-eso-light flex items-center gap-2">
                        <Key className="w-4 h-4 text-eso-gold" />
                        Restore Portable Social @Handle (Optional)
                      </h3>
                      {config?.social_handle ? (
                        <div className="text-xs text-emerald-400 font-medium">
                          Restored handle: @{config.social_handle}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <form
                            onSubmit={handleRecoverByKey}
                            className="space-y-2 p-3 bg-eso-navy/60 rounded-lg border border-eso-charcoal"
                          >
                            <div className="text-xs font-semibold text-eso-stone">
                              By Recovery Key
                            </div>
                            <input
                              type="password"
                              value={recoveryKeyInput}
                              onChange={(e) =>
                                setRecoveryKeyInput(e.target.value)
                              }
                              placeholder="mundus-key-v1:..."
                              className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                            />
                            <button
                              type="submit"
                              disabled={
                                isRecoveringHandle || !recoveryKeyInput.trim()
                              }
                              className="px-3 py-1 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-gold/50 text-eso-gold text-xs font-semibold rounded transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              Restore with Key
                            </button>
                          </form>

                          <form
                            onSubmit={handleVerifyEmailOtp}
                            className="space-y-2 p-3 bg-eso-navy/60 rounded-lg border border-eso-charcoal"
                          >
                            <div className="text-xs font-semibold text-eso-stone">
                              By Handle or Verified Email
                            </div>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={recoveryIdentifier}
                                onChange={(e) =>
                                  setRecoveryIdentifier(e.target.value)
                                }
                                placeholder="@handle or email"
                                className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                              />
                              <button
                                type="button"
                                disabled={
                                  isRecoveringHandle ||
                                  !recoveryIdentifier.trim()
                                }
                                onClick={handleRequestEmailOtp}
                                className="px-2.5 py-1 bg-eso-charcoal border border-eso-charcoal-light text-eso-light text-xs rounded hover:border-eso-gold cursor-pointer disabled:opacity-50"
                              >
                                Send Code
                              </button>
                            </div>
                            {recoveryOtpSent && (
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  maxLength={6}
                                  value={recoveryOtp}
                                  onChange={(e) =>
                                    setRecoveryOtp(
                                      e.target.value.replace(/\D/g, ""),
                                    )
                                  }
                                  placeholder="6-digit OTP"
                                  className="w-28 bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1 text-xs font-mono text-eso-light"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    isRecoveringHandle ||
                                    recoveryOtp.length !== 6
                                  }
                                  className="px-2.5 py-1 bg-eso-gold text-eso-navy text-xs font-bold rounded cursor-pointer disabled:opacity-50"
                                >
                                  Verify
                                </button>
                              </div>
                            )}
                          </form>
                        </div>
                      )}
                    </div>

                    {/* Check Cloud Status & Pull Setup */}
                    {cloudProvider !== "local" && (
                      <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-eso-light">
                              Pull Setup from Cloud
                            </h3>
                            <p className="text-xs text-eso-stone mt-0.5">
                              {hasRemoteSnapshot
                                ? `Found cloud Rev #${syncStatus?.remote_revision || 1}${syncStatus?.remote_device_name ? ` from ${syncStatus.remote_device_name}` : ""}.`
                                : "Check your connected storage for an existing Mundus snapshot."}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isCheckingSync}
                              onClick={() => void handleCheckRemoteSync()}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light text-eso-light text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${isCheckingSync ? "animate-spin" : ""}`}
                              />
                              <span>Check Cloud Sync</span>
                            </button>
                            {hasRemoteSnapshot &&
                              syncStatus?.state !== "encrypted_locked" && (
                                <button
                                  type="button"
                                  disabled={isSyncing}
                                  onClick={() => void handlePullRestore()}
                                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  <CloudDownload className="w-3.5 h-3.5" />
                                  <span>
                                    {isSyncing
                                      ? "Restoring..."
                                      : "Restore Cloud Setup"}
                                  </span>
                                </button>
                              )}
                          </div>
                        </div>

                        {syncStatus?.state === "encrypted_locked" && (
                          <form
                            onSubmit={handleUnlockVault}
                            className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg space-y-2"
                          >
                            <div className="text-xs text-red-200 flex items-center gap-1.5 font-semibold">
                              <Lock className="w-3.5 h-3.5" />
                              <span>
                                Remote snapshot is Zero-Knowledge encrypted.
                                Unlock with your Passphrase or Recovery Key:
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <input
                                type="password"
                                value={unlockSecret}
                                onChange={(e) =>
                                  setUnlockSecret(e.target.value)
                                }
                                placeholder="Passphrase or mundus-key-v1:..."
                                className="flex-1 min-w-[200px] bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:border-eso-gold"
                              />
                              <button
                                type="submit"
                                disabled={
                                  isUnlockingVault || !unlockSecret.trim()
                                }
                                className="px-3.5 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                {isUnlockingVault
                                  ? "Unlocking..."
                                  : "Unlock Vault"}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Optional Handle Claim */}
                    {!config?.social_handle && (
                      <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-eso-light">
                              Portable Social @Handle (Optional)
                            </h3>
                            <p className="text-xs text-eso-stone mt-0.5">
                              Claim a unique @handle now or later for addon
                              sharing with friends.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowHandleForm(!showHandleForm)}
                            className="px-3 py-1 bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold text-eso-gold text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            {showHandleForm ? "Hide" : "Claim @Handle"}
                          </button>
                        </div>

                        {showHandleForm && (
                          <form
                            onSubmit={handleClaimSocialHandle}
                            className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-eso-charcoal/60"
                          >
                            <input
                              type="text"
                              value={handleInput}
                              onChange={(e) => setHandleInput(e.target.value)}
                              placeholder="handle (e.g. dragonborn)"
                              className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                            />
                            <input
                              type="text"
                              value={displayNameInput}
                              onChange={(e) =>
                                setDisplayNameInput(e.target.value)
                              }
                              placeholder="Display Name"
                              className="bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                            />
                            <div className="flex gap-1.5">
                              <input
                                type="email"
                                value={emailInput}
                                onChange={(e) => setEmailInput(e.target.value)}
                                placeholder="Recovery email (optional)"
                                className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                              />
                              <button
                                type="submit"
                                disabled={
                                  isClaimingHandle || !handleInput.trim()
                                }
                                className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded cursor-pointer disabled:opacity-50"
                              >
                                {isClaimingHandle ? "..." : "Claim"}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}

                    {/* 5 Data Sync Toggles */}
                    <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-2.5">
                      <h3 className="text-sm font-semibold text-eso-light flex items-center gap-1.5">
                        <span>What to Sync in Your Cloud Backup</span>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#what-to-sync"
                        />
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-eso-navy/60 border border-eso-charcoal">
                          <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={includeSV}
                              onChange={(e) => setIncludeSV(e.target.checked)}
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
                              onChange={(e) =>
                                setIncludeAddons(e.target.checked)
                              }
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
                              onChange={(e) =>
                                setIncludeProfiles(e.target.checked)
                              }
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
                              onChange={(e) => setIncludePrefs(e.target.checked)}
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
                              onChange={(e) =>
                                setIncludeSocialIdentity(e.target.checked)
                              }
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
                    <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-2.5">
                      <h3 className="text-sm font-semibold text-eso-light flex items-center gap-2 flex-wrap">
                        <Lock className="w-4 h-4 text-eso-gold" />
                        <span>Password-Protect Cloud Sync Backups (Optional)</span>
                        <HelpButton
                          variant="subtle"
                          topicId="backups-and-cloud#zero-knowledge-encryption"
                        />
                      </h3>
                      <p className="text-xs text-eso-stone leading-relaxed">
                        Lock your cloud backups with a password before they
                        leave your PC. Neither Google, Amazon, nor Mundus can
                        read your files — only you can unlock them on another
                        computer using your password or your Mundus Recovery
                        Key.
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
                            className="flex-1 min-w-[160px] bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
                          />
                          <input
                            type="password"
                            value={confirmPassphrase}
                            onChange={(e) =>
                              setConfirmPassphrase(e.target.value)
                            }
                            placeholder="Confirm password"
                            className="flex-1 min-w-[160px] bg-eso-charcoal border border-eso-charcoal-light rounded px-2.5 py-1.5 text-xs text-eso-light"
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
                        <div className="p-2.5 bg-eso-navy/80 border border-eso-gold/40 rounded-lg flex flex-wrap items-center justify-between gap-2">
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
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-eso-charcoal/50 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors cursor-pointer border border-eso-charcoal"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
                >
                  <span>Next: Privacy Preferences</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="shrink-0">
                <h2 className="flex items-center gap-2 text-xl font-semibold text-eso-light mb-1">
                  <Shield className="w-5 h-5 text-eso-gold" />
                  Privacy &amp; Network Preferences
                </h2>
                <p className="text-sm text-eso-stone">
                  Configure how Mundus communicates with outside services. You
                  can change these preferences at any time in Settings.
                </p>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                <PrivacyControls
                  variant="wizard"
                  values={privacyValues}
                  onChange={(key, val) =>
                    setPrivacyValues((prev) => ({ ...prev, [key]: val }))
                  }
                />
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-200 flex items-center gap-2 shrink-0"
                >
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-3 border-t border-eso-charcoal/50 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  disabled={isCompleting}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors cursor-pointer border border-eso-charcoal disabled:opacity-50"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleComplete()}
                  disabled={!isReady || isCompleting}
                  className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isCompleting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5" />
                  )}
                  <span>{saveError ? "Retry Finish Setup" : "Finish Setup"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <AutoDetectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleAutoDetectSuccess}
      />
    </div>
  );
}
