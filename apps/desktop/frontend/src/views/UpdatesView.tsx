import React, { useEffect } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { useSettingsStore } from '../stores/settingsStore';
import { AddonCard } from '../components/AddonCard';
import { DownloadCloud, Loader2, ArrowUpCircle } from 'lucide-react';
import { LoadingView, ErrorBox, EmptyState } from '../components/UIComponents';
import { formatDistanceToNow } from 'date-fns';

export function UpdatesView() {
  const { updates, installed, isLoading, error, checkUpdates, installAddon, updateAll, ignoreUpdate, isInstalling } = useAddonStore();
  const { config } = useSettingsStore();

  const lastChecked = config?.last_update_check 
    ? formatDistanceToNow(new Date(config.last_update_check), { addSuffix: true })
    : 'never';

  const unmanagedAddons = installed.filter(a => a.status === 'Unmanaged');

  useEffect(() => {
    checkUpdates();
  }, [checkUpdates]);

  if (isLoading && updates.length === 0) {
    return <LoadingView message="Checking for updates..." />;
  }

  if (error) {
    return <ErrorBox error={error} prefix="Error checking for updates" />;
  }

  return (
    <div className="space-y-6 w-full max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display text-eso-light mb-2">Available Updates</h1>
          <p className="text-eso-stone">New versions are available for the following addons.</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-xs text-eso-stone">Last checked: {lastChecked}</p>
            <span className="text-xs text-eso-stone/30">•</span>
            <p className="text-xs text-eso-stone/60 italic">Unmanaged addons are excluded</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => checkUpdates()}
            disabled={isLoading}
            className="px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light rounded-lg transition-colors border border-eso-charcoal disabled:opacity-50 flex items-center"
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {isLoading ? 'Checking...' : 'Refresh'}
          </button>
          <button 
            onClick={() => updateAll()}
            disabled={isLoading || updates.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors border border-transparent disabled:opacity-50 shadow-sm"
          >
            <ArrowUpCircle className="w-4 h-4" />
            Update All
          </button>
        </div>
      </div>

      {updates.length === 0 ? (
        <EmptyState 
          icon={DownloadCloud}
          title="You're All Set!"
          message="All your managed addons are up to date."
          iconColorClass="text-emerald-400 opacity-20"
        >
          <p className="text-sm text-eso-stone/50 italic mt-2">Note: Unmanaged addons must be linked before they can be checked for updates.</p>
          <button 
            onClick={() => checkUpdates()}
            className="mt-6 px-6 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light rounded-lg transition-colors border border-eso-charcoal"
          >
            Check Again
          </button>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4 min-w-0">
          {updates.map((addon) => {
            const installedAddon = installed.find(a => a.metadata.id === addon.id);
            const folderName = installedAddon?.installed_path ? installedAddon.installed_path.split(/[\\/]/).pop() || '' : '';
            return (
              <AddonCard
                key={addon.id}
                addon={addon}
                status="update_ready"
                folderName={folderName}
                isInstalling={isInstalling[addon.id]}
                onUpdate={() => installAddon(addon.id)}
                onIgnore={() => ignoreUpdate(addon.id, true)}
              />
            );
          })}
        </div>
      )}

      {unmanagedAddons.length > 0 && (
        <div className="mt-8 pt-8 border-t border-eso-charcoal">
          <h2 className="text-xl font-display text-eso-light mb-2">Unmanaged Addons</h2>
          <p className="text-sm text-eso-stone mb-4">
            These addons are installed but not currently managed by Mundus. They must be linked to ESOUI to receive updates.
          </p>
          <div className="bg-eso-navy/50 rounded-lg border border-eso-charcoal overflow-hidden">
            <ul className="divide-y divide-eso-charcoal max-h-[300px] overflow-y-auto">
              {unmanagedAddons.map(addon => (
                <li key={addon.metadata.id || addon.installed_path} className="px-4 py-3 flex justify-between items-center text-sm hover:bg-eso-charcoal/30 transition-colors">
                  <div>
                    <div className="text-eso-light font-medium">{addon.metadata.name || 'Unknown Addon'}</div>
                    <div className="text-eso-stone/80 text-xs mt-0.5 font-mono">{addon.installed_path.split(/[/\\]/).pop()}</div>
                  </div>
                  <span className="px-2 py-0.5 bg-eso-stone/20 text-eso-stone rounded text-[10px] uppercase font-bold">Unmanaged</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
