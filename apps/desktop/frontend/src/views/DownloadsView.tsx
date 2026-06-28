import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { Download, Loader2, Search } from 'lucide-react';
import { ErrorBox } from '../components/UIComponents';
import { AddonUrlInput } from '../components/AddonUrlInput';
import { AddonCard } from '../components/AddonCard';
import { AutocompleteSearch } from '../components/AutocompleteSearch';
import { domain } from '../../wailsjs/go/models';

export function DownloadsView() {
  const [localError, setLocalError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isResolvingDeps, setIsResolvingDeps] = useState(false);
  const [resolvingAddonId, setResolvingAddonId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const {
    catalog,
    installed,
    isLoading,
    searchQuery,
    setSearchQuery,
    fetchCatalog,
    isInstalling,
    openDependencyModal,
    setActiveAddonDetails,
    categories,
    fetchCategories
  } = useAddonStore();

  React.useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const filteredCatalog = React.useMemo(() => {
    if (!catalog) return [];
    if (!selectedCategory) return catalog;
    return catalog.filter(addon => addon.category === selectedCategory);
  }, [catalog, selectedCategory]);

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

  const handleInstallFlow = async (urlOrId: string, searchAddon?: domain.AddonMetadata) => {
    setLocalError(null);
    if (searchAddon) {
      setResolvingAddonId(urlOrId);
    } else {
      setIsResolvingDeps(true);
    }

    try {
      await openDependencyModal(urlOrId, searchAddon);
    } catch (err: any) {
      setLocalError(err.message || String(err));
    } finally {
      setResolvingAddonId(null);
      setIsResolvingDeps(false);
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
            <AutocompleteSearch
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              installed={installed}
              showSyntaxes={false}
            />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-eso-navy text-eso-light border border-eso-charcoal rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-eso-gold min-w-[200px]"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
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
            <h3 className="text-lg font-semibold text-eso-light">Search Results ({filteredCatalog.length})</h3>
            {filteredCatalog.length === 0 ? (
              <p className="text-sm text-eso-stone text-center py-8">No results found in this category.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                  {filteredCatalog.slice(0, 50).map(addon => {
                    const isInstalled = installed.some(a => a.metadata.id === addon.id);
                    const isResolving = resolvingAddonId === addon.id;
                    return (
                      <AddonCard
                        key={addon.id}
                        addon={addon}
                        status={isInstalled ? "installed" : "available"}
                        isInstalling={isInstalling[addon.id] || isResolving}
                        onInstall={isInstalled ? undefined : () => handleInstallFlow(addon.id, addon)}
                        onClick={() => setActiveAddonDetails(addon)}
                      />
                    );
                  })}
                </div>
                {filteredCatalog.length > 50 && (
                  <p className="text-sm text-eso-stone text-center mt-4">Showing first 50 results. Please refine your search.</p>
                )}
              </>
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
              handleInstallFlow(url);
            }}
            isProcessing={isProcessing || isResolvingDeps}
            buttonText={isProcessing || isResolvingDeps ? "Processing..." : "Download & Install"}
            buttonIcon={isProcessing || isResolvingDeps ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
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
