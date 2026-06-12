import React, { useEffect } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { AddonCard } from '../components/AddonCard';
import { DownloadCloud, Loader2 } from 'lucide-react';

export function UpdatesView() {
  const { updates, isLoading, error, checkUpdates, installAddon, isInstalling } = useAddonStore();

  useEffect(() => {
    checkUpdates();
  }, [checkUpdates]);

  if (isLoading && updates.length === 0) {
    return (
      <div className="flex flex-col h-full items-center justify-center space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-eso-gold" />
        <p className="text-eso-stone">Checking for updates...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl">
        Error checking for updates: {error}
      </div>
    );
  }

  if (updates.length === 0) {
    return (
      <div className="flex flex-col h-full items-center justify-center text-eso-stone space-y-4">
        <DownloadCloud className="w-24 h-24 opacity-20 text-emerald-400" />
        <h2 className="text-2xl font-display text-white">You're All Set!</h2>
        <p>All your installed addons are up to date.</p>
        <button 
          onClick={() => checkUpdates()}
          className="mt-4 px-6 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 text-white rounded-lg transition-colors border border-eso-charcoal"
        >
          Check Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display text-white mb-2">Available Updates</h1>
          <p className="text-eso-stone">New versions are available for the following addons.</p>
        </div>
        <button 
          onClick={() => checkUpdates()}
          disabled={isLoading}
          className="px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 text-white rounded-lg transition-colors border border-eso-charcoal disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <div className="flex flex-col gap-4 min-w-0">
        {updates.map((addon) => (
          <AddonCard
            key={addon.id}
            addon={addon}
            status="update_ready"
            isInstalling={isInstalling[addon.id]}
            onUpdate={() => installAddon(addon.id)}
          />
        ))}
      </div>
    </div>
  );
}
