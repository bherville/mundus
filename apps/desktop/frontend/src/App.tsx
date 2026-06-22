import React, { useState, useEffect, useRef } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { LogError } from '../wailsjs/runtime/runtime';
import { Layout } from './components/Layout';
import { InstalledView } from './views/InstalledView';
import { DownloadsView } from './views/DownloadsView';
import { SettingsView } from './views/SettingsView';
import { SetupWizardView } from './views/SetupWizardView';
import { QueueView } from './views/QueueView';
import { BackupsView } from './views/BackupsView';
import { ProfilesView } from './views/ProfilesView';
import { AboutView } from './views/AboutView';
import { useSettingsStore } from './stores/settingsStore';
import { useAddonStore } from './stores/addonStore';
import { useQueueStore } from './stores/queueStore';
import { AddonDetailsModal } from './components/AddonDetailsModal';
import { PerformanceView } from './views/PerformanceView';
import { UpdateBanner, UpdateInfo } from './components/UpdateBanner';
import { UpdateConsentModal } from './components/UpdateConsentModal';
import { UpdateProgressModal } from './components/UpdateProgressModal';

export default function App() {
  const getHashPath = () => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    const [view, ...rest] = hash.split('/');
    return { view: view || 'installed', subView: rest.join('/') };
  };

  const [currentRoute, setCurrentRoute] = useState(getHashPath());
  const [appUpdateInfo, setAppUpdateInfo] = useState<UpdateInfo | null>(null);
  const [appUpdateDismissed, setAppUpdateDismissed] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [updateProgressMessage, setUpdateProgressMessage] = useState('');
  const currentView = currentRoute.view;
  const subView = currentRoute.subView;
  const { config, fetchConfig, isLoading: configLoading } = useSettingsStore();
  const { updates, checkUpdates, initAddonListener } = useAddonStore();
  const { initQueueListener } = useQueueStore();
  const hasCheckedUpdates = useRef(false);

  useEffect(() => {
    fetchConfig();
    initQueueListener();
    initAddonListener();

    // Listen for app updates found by the queue manager
    (window as any).runtime?.EventsOn?.('app-update-found', (info: any) => {
      const state = useSettingsStore.getState();
      if (state.config?.ignored_app_version !== info.version) {
        setAppUpdateInfo(info);
      }
    });

    (window as any).runtime?.EventsOn?.('app-update-progress', (message: string) => {
      setUpdateProgressMessage(message);
    });

    const handleHashChange = () => {
      setCurrentRoute(getHashPath());
    };
    window.addEventListener('hashchange', handleHashChange);
    
    // Initialize hash if empty
    if (!window.location.hash) {
      window.location.hash = '#/installed';
    }

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      (window as any).runtime?.EventsOff?.('app-update-found');
      (window as any).runtime?.EventsOff?.('app-update-progress');
    };
  }, [fetchConfig, initQueueListener, initAddonListener]);

  useEffect(() => {
    if (!config || !config.theme) return;

    const applyTheme = (theme: string) => {
      if (theme === 'system') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
      } else {
        document.documentElement.setAttribute('data-theme', theme);
      }
      
      if ((window as any).go?.main?.App?.SetWindowTheme) {
        (window as any).go.main.App.SetWindowTheme(theme);
      }
    };

    applyTheme(config.theme);

    if (config.theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyTheme('system');
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [config?.theme]);

  const runUpdateChecks = () => {
    toast('Scanning for addon updates...', { icon: '🔍' });
    checkUpdates();

    // Also queue check for app updates
    if ((window as any).go?.main?.App?.QueueAppUpdateCheck) {
      (window as any).go.main.App.QueueAppUpdateCheck().catch((err: any) => LogError(`Failed to queue app update check: ${err}`));
    }
  };

  // Run update check once on startup if enabled
  useEffect(() => {
    if (config && !hasCheckedUpdates.current) {
      if (!config.update_check_prompted) {
        setShowConsentModal(true);
        hasCheckedUpdates.current = true;
      } else if (config.auto_check_updates) {
        hasCheckedUpdates.current = true;
        runUpdateChecks();
      }
    }
  }, [config, checkUpdates]);

  if (configLoading && !config) {
    return (
      <div className="flex h-full bg-eso-charcoal items-center justify-center">
        <div className="text-eso-gold font-display text-xl animate-pulse">Loading Mundus...</div>
      </div>
    );
  }

  // Show setup wizard if not complete
  if (config && !config.setup_complete) {
    return <SetupWizardView />;
  }

  const renderView = () => {
    switch (currentView) {
      case 'installed': return <InstalledView />;
      case 'downloads': return <DownloadsView />;
      case 'performance': return <PerformanceView />;
      case 'queue': return <QueueView />;
      case 'backups': return <BackupsView />;
      case 'profiles': return <ProfilesView />;
      case 'about': return <AboutView />;
      case 'settings': return <SettingsView subView={subView} />;
      default: return <InstalledView />;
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
            if ((window as any).go?.main?.App?.ApplyAppUpdate) {
              (window as any).go.main.App.ApplyAppUpdate(appUpdateInfo)
                .catch((err: any) => {
                  toast.error(`Failed to apply update: ${err}`);
                  setIsUpdatingApp(false);
                });
            }
          }}
          onDismiss={() => setAppUpdateDismissed(true)}
          onSkip={() => {
            setAppUpdateDismissed(true);
            useSettingsStore.getState().updateConfig({ ignored_app_version: appUpdateInfo.version });
          }}
        />
      )}
      <UpdateProgressModal isOpen={isUpdatingApp} message={updateProgressMessage} />
      {showConsentModal && (
        <UpdateConsentModal onComplete={() => {
          setShowConsentModal(false);
          // If enabled, run the checks now
          const updatedConfig = useSettingsStore.getState().config;
          if (updatedConfig?.auto_check_updates) {
             runUpdateChecks();
          }
        }} />
      )}
      <Layout 
        currentView={currentView} 
        onChangeView={(view) => { window.location.hash = `#/${view}`; }}
        updateCount={updates.length}
      >
        {renderView()}
      </Layout>
      <AddonDetailsModal />
      <Toaster position="bottom-right" toastOptions={{
        style: {
          background: '#2A2D34',
          color: '#E8E9F3',
          border: '1px solid #454955',
        },
        success: {
          iconTheme: {
            primary: '#F0A868',
            secondary: '#1A1C23',
          },
        },
      }} />
    </>
  );
}
