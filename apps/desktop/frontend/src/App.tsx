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
} from "../wailsjs/go/main/App";
import { Layout } from "./components/Layout";
import { InstalledView } from "./views/InstalledView";
import { BrowseView } from "./views/BrowseView";
import { SettingsView } from "./views/SettingsView";
import { SetupWizardView } from "./views/SetupWizardView";
import { QueueView } from "./views/QueueView";
import { BackupsView } from "./views/BackupsView";
import { ProfilesView } from "./views/ProfilesView";
import { AboutView } from "./views/AboutView";
import { useSettingsStore } from "./stores/settingsStore";
import { useAddonStore } from "./stores/addonStore";
import { useQueueStore } from "./stores/queueStore";
import { useBackupStore } from "./stores/backupStore";
import { useProfileStore } from "./stores/profileStore";
import { AddonDetailsModal } from "./components/AddonDetailsModal";
import { AuthorDetailsModal } from "./components/AuthorDetailsModal";
import { DependencyConfirmModal } from "./components/DependencyConfirmModal";
import { PerformanceView } from "./views/PerformanceView";
import { UpdateBanner, UpdateInfo } from "./components/UpdateBanner";
import { UpdateConsentModal } from "./components/UpdateConsentModal";
import { UpdateProgressModal } from "./components/UpdateProgressModal";
import { applyThemeToDOM, getThemeBase } from "./themes/engine";
import i18n from "./i18n/config";

export default function App() {
  const getHashPath = () => {
    const hash = window.location.hash.replace(/^#\/?/, "");
    const [view, ...rest] = hash.split("/");
    return { view: view || "installed", subView: rest.join("/") };
  };

  const [currentRoute, setCurrentRoute] = useState(getHashPath());
  const [appUpdateInfo, setAppUpdateInfo] = useState<UpdateInfo | null>(null);
  const [appUpdateDismissed, setAppUpdateDismissed] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [updateProgressMessage, setUpdateProgressMessage] = useState("");
  const currentView = currentRoute.view;
  const subView = currentRoute.subView;
  const { config, fetchConfig, isLoading: configLoading } = useSettingsStore();
  const { updates, checkUpdates, initAddonListener, authorModal, closeAuthorModal } = useAddonStore();
  const { initQueueListener } = useQueueStore();
  const { initBackupListener } = useBackupStore();
  const { initProfileListener } = useProfileStore();
  const hasCheckedUpdates = useRef(false);

  const handleMundusURI = async (uri: string) => {
    if (!uri) return;

    // Decode URL-encoded characters (like %3A for colon) repeatedly if needed
    let decodedUri = uri.trim();
    try {
      decodedUri = decodeURIComponent(decodedUri);
      decodedUri = decodeURIComponent(decodedUri);
    } catch (e) {
      // Ignore if double decode throws
    }

    const store = useAddonStore.getState();

    try {
      const payload = await ParseShareLink(decodedUri);
      if (
        payload.kind === "list" &&
        payload.addon_ids &&
        payload.addon_ids.length > 0
      ) {
        toast("Opening shared addon list...", { icon: "📦" });
        window.location.hash = "#/installed";
        try {
          const addons = await PreviewSharedAddons(payload.addon_ids);
          if (addons && addons.length > 0) {
            store.setImportWizardAddons(addons);
          } else {
            toast.error("No valid addons found in the shared link.");
          }
        } catch (err: any) {
          LogError(`Failed to preview shared addons: ${err}`);
          toast.error(
            `Failed to load shared addons: ${err.message || String(err)}`,
          );
        }
        return;
      }

      if (payload.kind === "addon" && payload.addon_id) {
        const addonId = payload.addon_id;
        let installed = store.installed;
        if (installed.length === 0) {
          try {
            await store.fetchInstalled();
            installed = useAddonStore.getState().installed;
          } catch (err) {
            LogError(
              `Failed to fetch installed addons during URI handling: ${err}`,
            );
          }
        }

        // Check if already installed
        const installedAddon = installed.find(
          (a) =>
            a.metadata?.id === addonId ||
            a.metadata?.id === `mundus:${addonId}` ||
            a.metadata?.id === addonId.replace(/^mundus:/, ""),
        );

        if (installedAddon) {
          toast.success("Addon is already installed. Opening details...");
          store.setActiveAddonDetails(installedAddon);
          window.location.hash = "#/installed";
        } else {
          toast("Installing addon from share link...", { icon: "📦" });
          window.location.hash = "#/browse";
          try {
            const details = await GetAddonDetails(addonId);
            store.setActiveAddonDetails(details);
            await store.openDependencyModal(addonId, details);
          } catch (err: any) {
            LogError(`Failed to install addon from URI: ${err}`);
            toast.error(`Failed to load addon: ${err.message || String(err)}`);
          }
        }
        return;
      }
    } catch (parseErr) {
      // Fallback for legacy format if ParseShareLink failed
      const cleaned = decodedUri.replace(/^mundus:\/\//i, "");
      if (cleaned.toLowerCase().startsWith("install/")) {
        const addonId = cleaned.substring(8).replace(/\/$/, "").trim();
        if (addonId) {
          toast("Installing addon from web link...", { icon: "📦" });
          window.location.hash = "#/browse";
          try {
            const details = await GetAddonDetails(addonId);
            store.setActiveAddonDetails(details);
            await store.openDependencyModal(addonId, details);
          } catch (err: any) {
            LogError(`Failed to install addon from URI: ${err}`);
            toast.error(`Failed to load addon: ${err.message || String(err)}`);
          }
          return;
        }
      }
      LogError(
        `Unknown or invalid Mundus share URI: ${decodedUri} (${parseErr})`,
      );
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

    // Initialize hash if empty
    if (!window.location.hash) {
      window.location.hash = "#/installed";
    }

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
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

  const runUpdateChecks = useCallback(() => {
    toast("Scanning for addon updates...", { icon: "🔍" });
    checkUpdates(true);

    // Also queue check for app updates
    QueueAppUpdateCheck().catch((err: any) =>
      LogError(`Failed to queue app update check: ${err}`),
    );
  }, [checkUpdates]);

  // Run update check once on startup if enabled
  useEffect(() => {
    if (!config || !config.setup_complete || hasCheckedUpdates.current) {
      return;
    }

    if (config.auto_check_updates) {
      hasCheckedUpdates.current = true;
      runUpdateChecks();
    } else if (!config.update_check_prompted) {
      hasCheckedUpdates.current = true;
      setShowConsentModal(true);
    }
  }, [config, runUpdateChecks]);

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
            if (updatedConfig?.auto_check_updates) {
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
