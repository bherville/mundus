import React, { useState, useEffect, useRef, useCallback } from "react";
import { Toaster, toast } from "react-hot-toast";
import { LogError, EventsOn, EventsOff } from "../wailsjs/runtime/runtime";
import {
  SetWindowTheme,
  QueueAppUpdateCheck,
  ApplyAppUpdate,
  GetInitialURI,
  GetAddonDetails,
  ParseShareLink,
  PreviewSharedAddons,
  GetVersion,
} from "../wailsjs/go/main/App";
import { Layout } from "./components/Layout";
import { DashboardView } from "./views/DashboardView";
import { InstalledView } from "./views/InstalledView";
import { BrowseView } from "./views/BrowseView";
import { SettingsView } from "./views/SettingsView";
import { SetupWizardView } from "./views/SetupWizardView";
import { QueueView } from "./views/QueueView";
import { BackupsView } from "./views/BackupsView";
import { ProfilesView } from "./views/ProfilesView";
import { AboutView } from "./views/AboutView";
import { HelpView } from "./views/HelpView";
import { HelpDrawer } from "./components/help/HelpDrawer";
import { useHelpStore } from "./stores/helpStore";
import { useSettingsStore } from "./stores/settingsStore";
import { useAddonStore } from "./stores/addonStore";
import { useQueueStore } from "./stores/queueStore";
import { useBackupStore } from "./stores/backupStore";
import { useProfileStore } from "./stores/profileStore";
import { AddonDetailsModal } from "./components/AddonDetailsModal";
import { AuthorDetailsModal } from "./components/AuthorDetailsModal";
import { DependencyConfirmModal } from "./components/DependencyConfirmModal";
import {
  isPrivacyServiceEnabled,
  getUnacknowledgedPrivacyServices,
  PrivacyServiceDefinition,
} from "./privacy/registry";
import { UninstallModal } from "./components/UninstallModal";
import { ImportWizardModal } from "./components/ImportWizardModal";
import { PerformanceView } from "./views/PerformanceView";
import { UpdateBanner, UpdateInfo } from "./components/UpdateBanner";
import { UpdateConsentModal } from "./components/UpdateConsentModal";
import { UpdateProgressModal } from "./components/UpdateProgressModal";
import { WhatsNewModal } from "./components/WhatsNewModal";
import { PrivacyFeatureModal } from "./components/privacy/PrivacyFeatureModal";
import { StartPagePromptModal } from "./components/StartPagePromptModal";
import { SocialOnboardingModal } from "./components/social/SocialOnboardingModal";
import { ShareWithUserModal } from "./components/social/ShareWithUserModal";
import { SocialInboxDrawer } from "./components/social/SocialInboxDrawer";
import { useSocialStore } from "./stores/socialStore";
import { applyThemeToDOM, getThemeBase } from "./themes/engine";
import i18n from "./i18n/config";

export default function App() {
  const getHashPath = () => {
    const hash = window.location.hash.replace(/^#\/?/, "");
    const [view, ...rest] = hash.split("/");
    return { view: view || "", subView: rest.join("/") };
  };

  const [currentRoute, setCurrentRoute] = useState(getHashPath());
  const [appUpdateInfo, setAppUpdateInfo] = useState<UpdateInfo | null>(null);
  const [appUpdateDismissed, setAppUpdateDismissed] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [unackPrivacyServices, setUnackPrivacyServices] = useState<
    PrivacyServiceDefinition[]
  >([]);
  const [showSocialOnboarding, setShowSocialOnboarding] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [updateProgressMessage, setUpdateProgressMessage] = useState("");
  const [showWhatsNewModal, setShowWhatsNewModal] = useState(false);
  const [showStartPagePrompt, setShowStartPagePrompt] = useState(false);
  const [currentAppVersion, setCurrentAppVersion] = useState<string>("");
  const [previousAppVersion, setPreviousAppVersion] = useState<
    string | undefined
  >(undefined);
  const hasCheckedWhatsNew = useRef(false);
  const currentView = currentRoute.view;
  const subView = currentRoute.subView;
  const { config, fetchConfig, isLoading: configLoading } = useSettingsStore();
  const {
    updates,
    checkUpdates,
    initAddonListener,
    authorModal,
    closeAuthorModal,
    importWizardAddons,
    importWizardOptions,
    setImportWizardAddons,
    queueImportSelected,
    openShareLink,
  } = useAddonStore();
  const { initQueueListener } = useQueueStore();
  const { initBackupListener } = useBackupStore();
  const { initProfileListener } = useProfileStore();
  const hasCheckedUpdates = useRef(false);
  const onboardingRequested = useSocialStore((s) => s.onboardingRequested);
  const openHelpForView = useHelpStore((s) => s.openHelpForView);

  // Global F1 or Ctrl+/ shortcut to open help drawer for current view
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "F1" ||
        ((e.ctrlKey || e.metaKey) && e.key === "/")
      ) {
        e.preventDefault();
        openHelpForView(currentView, subView);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentView, subView, openHelpForView]);

  // Allow other surfaces (e.g. the Inbox system notice) to request the claim-handle modal
  useEffect(() => {
    if (onboardingRequested) {
      setShowSocialOnboarding(true);
      useSocialStore.getState().clearOnboardingRequest();
    }
  }, [onboardingRequested]);

  const handleMundusURI = async (uri: string) => {
    if (!uri) return;
    try {
      if (uri.startsWith("mundus://email-verified")) {
        await useSocialStore.getState().refreshProfile();
        toast.success("Email successfully verified!");
        return;
      }
      if (uri.startsWith("mundus://social-recover")) {
        const parsedUrl = new URL(
          uri.replace("mundus://", "http://localhost/"),
        );
        const identifier = parsedUrl.searchParams.get("identifier");
        const code = parsedUrl.searchParams.get("code");
        if (identifier && code) {
          const profile = await useSocialStore
            .getState()
            .verifyRecovery(identifier, code);
          toast.success(`Account recovered! Welcome back, @${profile.handle}.`);
          return;
        }
      }
      await openShareLink(uri);
    } catch (err: any) {
      LogError(`Failed to handle Mundus URI: ${err}`);
      toast.error(err.message || "Failed to process link");
    }
  };

  const handleImportConfirm = async (selectedIds: string[]) => {
    setImportWizardAddons(null);
    try {
      await queueImportSelected(selectedIds);
      toast.success(
        `Successfully queued ${selectedIds.length} addon${selectedIds.length !== 1 ? "s" : ""} for install.`,
      );
    } catch (err) {
      LogError(`Import failed: ${err}`);
      toast.error(`Import failed: ${err}`);
    }
  };

  useEffect(() => {
    fetchConfig();
    initQueueListener();
    initAddonListener();
    initBackupListener();
    initProfileListener();

    // Check for initial launch URI
    GetInitialURI()
      .then((uri: string) => {
        if (uri) {
          handleMundusURI(uri);
        }
      })
      .catch((err: any) => LogError(`Failed to get initial URI: ${err}`));

    // Listen for subsequent URI launches
    EventsOn("mundus-uri", (uri: string) => {
      handleMundusURI(uri);
    });

    // Listen for app updates found by the queue manager
    EventsOn("app-update-found", (info: any) => {
      const state = useSettingsStore.getState();
      if (state.config?.ignored_app_version !== info.version) {
        setAppUpdateInfo(info);
      }
    });

    EventsOn("app-update-progress", (message: string) => {
      setUpdateProgressMessage(message);
    });

    const handleHashChange = () => {
      setCurrentRoute(getHashPath());
    };
    window.addEventListener("hashchange", handleHashChange);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        fetchConfig();
        const cfg = useSettingsStore.getState().config;
        if (
          cfg?.social_token &&
          cfg?.social_email &&
          !cfg?.social_email_verified
        ) {
          useSocialStore.getState().refreshProfile();
        }
      }
    };
    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    // Initialize hash if empty or navigate to configured default starting page
    if (!window.location.hash || window.location.hash === "#" || window.location.hash === "#/") {
      const defaultPage = config?.default_start_page || "dashboard";
      window.location.hash = `#/${defaultPage}`;
    }

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
      EventsOff("app-update-found");
      EventsOff("app-update-progress");
      EventsOff("mundus-uri");
    };
  }, [fetchConfig, initQueueListener, initAddonListener]);

  useEffect(() => {
    if (!config || !config.theme) return;

    const applyTheme = (theme: string) => {
      applyThemeToDOM(theme);

      SetWindowTheme(getThemeBase(theme));
    };

    applyTheme(config.theme);

    if (config.theme === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const handleChange = () => applyTheme("system");
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
  }, [config?.theme]);

  useEffect(() => {
    if (!config || !config.locale) return;
    i18n.changeLanguage(config.locale);
  }, [config?.locale]);

  useEffect(() => {
    const isSocialEnabled = isPrivacyServiceEnabled(config, "social_sharing");
    if (!config || !isSocialEnabled || !config.social_token) return;

    const cleanup = useSocialStore.getState().initSocialListener();
    return () => {
      cleanup?.();
    };
  }, [config?.social_token, config?.social_enabled]);

  const runUpdateChecks = useCallback(() => {
    const currentConfig = useSettingsStore.getState().config;
    const shouldCheckAddons = isPrivacyServiceEnabled(
      currentConfig,
      "addon_updates",
    );
    const shouldCheckApp = isPrivacyServiceEnabled(
      currentConfig,
      "app_updates",
    );

    if (shouldCheckAddons) {
      toast("Scanning for addon updates...", { icon: "🔍" });
      checkUpdates(true);
    }

    if (shouldCheckApp) {
      // Also queue check for app updates
      QueueAppUpdateCheck().catch((err: any) =>
        LogError(`Failed to queue app update check: ${err}`),
      );
    }
  }, [checkUpdates]);

  // Check for newly added privacy services or onboarding prompts
  const hasCheckedOnboarding = useRef(false);
  useEffect(() => {
    if (!config || !config.setup_complete) {
      return;
    }

    // 1. Check for newly introduced privacy framework services
    const unack = getUnacknowledgedPrivacyServices(config);
    if (unack.length > 0 && !hasCheckedOnboarding.current) {
      hasCheckedOnboarding.current = true;
      setUnackPrivacyServices(unack);
      return;
    }

    // 2. Check if user has not yet seen the dashboard / chosen their start page
    const settingsState = useSettingsStore.getState();
    const isStartPageSuppressed =
      settingsState.isPromptSuppressed("start_page_prompt") ||
      settingsState.isSessionPromptSuppressed("start_page_prompt");

    if (
      !config.has_seen_dashboard &&
      !isStartPageSuppressed &&
      unackPrivacyServices.length === 0
    ) {
      setShowStartPagePrompt(true);
      return;
    }

    // 3. Check for Social onboarding if enabled and user has no @handle (prompted on startup or after revocation)
    const isSocialEnabled = isPrivacyServiceEnabled(config, "social_sharing");
    const hasHandle = Boolean(config.social_handle && config.social_token);
    const isSuppressed =
      settingsState.isPromptSuppressed("social_onboarding") ||
      settingsState.isSessionPromptSuppressed("social_onboarding");

    if (
      isSocialEnabled &&
      !hasHandle &&
      !isSuppressed &&
      !showSocialOnboarding
    ) {
      setShowSocialOnboarding(true);
    }
  }, [config]);

  // Run update check once on startup if enabled
  useEffect(() => {
    if (!config || !config.setup_complete || hasCheckedUpdates.current) {
      return;
    }

    const shouldCheckAddons = isPrivacyServiceEnabled(config, "addon_updates");
    const shouldCheckApp = isPrivacyServiceEnabled(config, "app_updates");

    if (shouldCheckAddons || shouldCheckApp) {
      hasCheckedUpdates.current = true;
      runUpdateChecks();
    } else if (!config.update_check_prompted) {
      hasCheckedUpdates.current = true;
      setShowConsentModal(true);
    }
  }, [config, runUpdateChecks]);

  // Check for post-upgrade What's New modal
  useEffect(() => {
    if (!config || !config.setup_complete || hasCheckedWhatsNew.current) {
      return;
    }

    hasCheckedWhatsNew.current = true;

    GetVersion()
      .then(async (currentVer: string) => {
        if (!currentVer) return;
        setCurrentAppVersion(currentVer);
        const lastSeen = config.last_seen_app_version;

        if (!lastSeen) {
          // If no last seen version is recorded, record current version without prompting
          await useSettingsStore.getState().setLastSeenAppVersion(currentVer);
          return;
        }

        if (lastSeen !== currentVer && currentVer !== "dev") {
          // Upgrade detected!
          setPreviousAppVersion(lastSeen);
          // Persist the current version so it is never shown again for this version
          await useSettingsStore.getState().setLastSeenAppVersion(currentVer);

          const settingsState = useSettingsStore.getState();
          const isSuppressed =
            settingsState.isPromptSuppressed("whats_new") ||
            settingsState.isSessionPromptSuppressed("whats_new");
          if (!isSuppressed) {
            setShowWhatsNewModal(true);
          }
        }
      })
      .catch((err: any) => {
        LogError(`Failed to verify app version for What's New: ${err}`);
      });
  }, [config]);

  if (configLoading && !config) {
    return (
      <div className="flex h-full bg-eso-charcoal items-center justify-center">
        <div className="text-eso-gold font-display text-xl animate-pulse">
          Loading Mundus...
        </div>
      </div>
    );
  }

  // Show setup wizard if not complete
  if (config && !config.setup_complete) {
    return <SetupWizardView />;
  }

  const renderView = () => {
    switch (currentView) {
      case "dashboard":
        return <DashboardView />;
      case "installed":
        return <InstalledView />;
      case "browse":
        return <BrowseView />;
      case "performance":
        return <PerformanceView />;
      case "queue":
        return <QueueView />;
      case "backups":
        return <BackupsView />;
      case "profiles":
        return <ProfilesView />;
      case "about":
        return <AboutView />;
      case "help":
        return <HelpView subView={subView} />;
      case "settings":
        return <SettingsView subView={subView} />;
      default:
        return <InstalledView />;
    }
  };

  return (
    <>
      {!appUpdateDismissed && appUpdateInfo && (
        <UpdateBanner
          updateInfo={appUpdateInfo}
          isUpdating={isUpdatingApp}
          onUpdate={() => {
            setIsUpdatingApp(true);
            ApplyAppUpdate(appUpdateInfo as any).catch((err: any) => {
              toast.error(`Failed to apply update: ${err}`);
              setIsUpdatingApp(false);
            });
          }}
          onDismiss={() => setAppUpdateDismissed(true)}
          onSkip={() => {
            setAppUpdateDismissed(true);
            useSettingsStore
              .getState()
              .updateConfig({ ignored_app_version: appUpdateInfo.version });
          }}
        />
      )}
      <UpdateProgressModal
        isOpen={isUpdatingApp}
        message={updateProgressMessage}
      />
      {showConsentModal && (
        <UpdateConsentModal
          onComplete={() => {
            setShowConsentModal(false);
            // If enabled, run the checks now
            const updatedConfig = useSettingsStore.getState().config;
            if (isPrivacyServiceEnabled(updatedConfig, "app_updates")) {
              runUpdateChecks();
            }
          }}
        />
      )}
      <Layout
        currentView={currentView}
        onChangeView={(view) => {
          window.location.hash = `#/${view}`;
        }}
        updateCount={updates.length}
      >
        {renderView()}
      </Layout>
      <AddonDetailsModal />
      <AuthorDetailsModal
        isOpen={authorModal.isOpen}
        onClose={closeAuthorModal}
        authorName={authorModal.name}
        providerName={authorModal.provider}
      />
      <DependencyConfirmModal />
      <UninstallModal />
      <ImportWizardModal
        isOpen={importWizardAddons !== null}
        addons={importWizardAddons || []}
        title={importWizardOptions?.title}
        subtitle={importWizardOptions?.subtitle}
        confirmText={importWizardOptions?.confirmText}
        onConfirm={handleImportConfirm}
        onCancel={() => setImportWizardAddons(null)}
      />
      <WhatsNewModal
        isOpen={
          showWhatsNewModal &&
          unackPrivacyServices.length === 0 &&
          !showStartPagePrompt
        }
        version={currentAppVersion || "latest"}
        sinceVersion={previousAppVersion}
        onClose={() => setShowWhatsNewModal(false)}
        onOpenFullChangelog={() => {
          setShowWhatsNewModal(false);
          window.location.hash = "#/about";
        }}
      />
      {unackPrivacyServices.length > 0 && (
        <PrivacyFeatureModal
          unacknowledgedServices={unackPrivacyServices}
          onComplete={() => {
            setUnackPrivacyServices([]);
            const updatedConfig = useSettingsStore.getState().config;
            const settingsState = useSettingsStore.getState();
            if (
              !updatedConfig?.has_seen_dashboard &&
              !settingsState.isPromptSuppressed("start_page_prompt") &&
              !settingsState.isSessionPromptSuppressed("start_page_prompt")
            ) {
              setShowStartPagePrompt(true);
              return;
            }
            const isSocialEnabled = isPrivacyServiceEnabled(
              updatedConfig,
              "social_sharing",
            );
            const hasHandle = Boolean(
              updatedConfig?.social_handle && updatedConfig?.social_token,
            );
            const isSuppressed =
              settingsState.isPromptSuppressed("social_onboarding") ||
              settingsState.isSessionPromptSuppressed("social_onboarding");
            if (isSocialEnabled && !hasHandle && !isSuppressed) {
              setShowSocialOnboarding(true);
            }
          }}
        />
      )}
      <StartPagePromptModal
        isOpen={showStartPagePrompt && unackPrivacyServices.length === 0}
        onClose={() => setShowStartPagePrompt(false)}
      />
      <SocialOnboardingModal
        isOpen={
          showSocialOnboarding &&
          unackPrivacyServices.length === 0 &&
          !showStartPagePrompt
        }
        onClose={() => setShowSocialOnboarding(false)}
      />
      <ShareWithUserModal />
      <SocialInboxDrawer />
      <HelpDrawer />
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#2A2D34",
            color: "#E8E9F3",
            border: "1px solid #454955",
          },
          success: {
            iconTheme: {
              primary: "#F0A868",
              secondary: "#1A1C23",
            },
          },
        }}
      />
    </>
  );
}
