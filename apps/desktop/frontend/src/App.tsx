import React, { useState, useEffect, useRef } from 'react';
import { Toaster, toast } from 'react-hot-toast';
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
import { UpdateBanner, UpdateInfo } from './components/UpdateBanner';

export default function App() {
  const getHashPath = () => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    const [view, ...rest] = hash.split('/');
    return { view: view || 'installed', subView: rest.join('/') };
  };

  const [currentRoute, setCurrentRoute] = useState(getHashPath());
  const [appUpdateInfo, setAppUpdateInfo] = useState<UpdateInfo | null>(null);
  const [appUpdateDismissed, setAppUpdateDismissed] = useState(false);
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

    const handleHashChange = () => {
      setCurrentRoute(getHashPath());
    };
    window.addEventListener('hashchange', handleHashChange);
    
    // Initialize hash if empty
    if (!window.location.hash) {
      window.location.hash = '#/installed';
    }

    return () => window.removeEventListener('hashchange', handleHashChange);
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

  // Run update check once on startup if enabled
  useEffect(() => {
    if (config && config.auto_check_updates && !hasCheckedUpdates.current) {
      hasCheckedUpdates.current = true;
      toast('Scanning for addon updates...', { icon: '🔍' });
      checkUpdates();

      // Also check for app updates
      if ((window as any).go?.main?.App?.CheckForAppUpdates) {
        (window as any).go.main.App.CheckForAppUpdates().then((info: any) => {
          if (info) {
            setAppUpdateInfo(info);
          }
        }).catch((err: any) => console.error("Failed to check for app updates:", err));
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
          onUpdate={() => {
            if ((window as any).go?.main?.App?.ApplyAppUpdate) {
              (window as any).go.main.App.ApplyAppUpdate(appUpdateInfo)
                .catch((err: any) => toast.error(`Failed to apply update: ${err}`));
            }
          }}
          onDismiss={() => setAppUpdateDismissed(true)}
        />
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
