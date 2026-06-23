import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { Download, Loader2, Search } from 'lucide-react';
import { QueueDownload } from '../../wailsjs/go/main/App';
import { ErrorBox } from '../components/UIComponents';
import { AddonUrlInput } from '../components/AddonUrlInput';
import { AddonCard } from '../components/AddonCard';

export function DownloadsView() {
  const [url, setUrl] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const { 
    catalog, 
    installed,
    isLoading, 
    searchQuery, 
    setSearchQuery, 
    fetchCatalog,
    installAddon,
    isInstalling
  } = useAddonStore();

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLocalError(null);

    try {
      await QueueDownload(url.trim());
      setUrl('');
    } catch (err: any) {
      setLocalError(err.message || String(err));
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLocalError(null);
    try {
      await fetchCatalog(searchQuery);
    } catch (err: any) {
      setLocalError(err.message || String(err));
    }
  };

  return (
    <div className="space-y-6 w-full max-w-[1600px] mx-auto pt-10">
      <div>
        <h1 className="text-3xl font-display text-eso-light mb-2 flex items-center gap-3">
          <Download className="w-8 h-8 text-eso-gold" />
          Download Addon
        </h1>
        <p className="text-eso-stone">
          Search the catalog or paste the ESOUI download link directly.
        </p>
      </div>

      <div className="bg-eso-navy/50 p-6 rounded-xl border border-eso-charcoal">
        <form onSubmit={handleSearch} className="space-y-4">
          <label className="block text-sm font-medium text-eso-light mb-2">
            Search Addons Catalog
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-eso-stone" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name..."
                className="w-full pl-10 pr-4 py-2 bg-eso-charcoal border border-eso-stone/20 rounded-lg text-eso-light focus:outline-none focus:border-eso-gold focus:ring-1 focus:ring-eso-gold transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !searchQuery.trim()}
              className="px-6 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
              <span>Search</span>
            </button>
          </div>
        </form>

        {catalog && catalog.length > 0 && (
          <div className="mt-6 space-y-4">
            <h3 className="text-lg font-semibold text-eso-light">Search Results ({catalog.length})</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {catalog.slice(0, 50).map(addon => {
                const isInstalled = installed.some(a => a.metadata.id === addon.id);
                return (
                  <AddonCard
                    key={addon.id}
                    addon={addon}
                    status={isInstalled ? "installed" : "available"}
                    isInstalling={isInstalling[addon.id]}
                    onInstall={isInstalled ? undefined : () => installAddon(addon.id)}
                  />
                );
              })}
            </div>
            {catalog.length > 50 && (
              <p className="text-sm text-eso-stone text-center mt-4">Showing first 50 results. Please refine your search.</p>
            )}
          </div>
        )}
      </div>

      <div className="bg-eso-navy/50 p-6 rounded-xl border border-eso-charcoal">
        <div className="space-y-4">
          <label className="block text-sm font-medium text-eso-light mb-2">
            Direct Install via URL or ID
          </label>
          <AddonUrlInput
            onSubmit={(url) => {
              setLocalError(null);
              QueueDownload(url).catch(err => setLocalError(err.message || String(err)));
            }}
            isProcessing={isProcessing}
            buttonText={isProcessing ? "Downloading..." : "Download & Install"}
            buttonIcon={isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
          />
        </div>

        {localError && (
          <div className="mt-4">
            <ErrorBox error={localError} />
          </div>
        )}
      </div>

      <div className="bg-eso-charcoal/50 p-6 rounded-xl text-sm text-eso-stone">
        <h3 className="text-eso-light font-bold mb-2">How it works</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>Search above to browse the global ESOUI catalog.</li>
          <li>Or find the addon you want on <strong>ESOUI.com</strong></li>
          <li>Copy the URL from your browser's address bar (or just the ID number)</li>
          <li>Paste it below and hit Download</li>
          <li>Mundus will automatically download the ZIP and extract it to your AddOns folder</li>
        </ul>
      </div>
    </div>
  );
}
