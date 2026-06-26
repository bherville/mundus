import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { Download, Loader2, Search } from 'lucide-react';
import { QueueDownload } from '../../wailsjs/go/main/App';
import { ErrorBox } from '../components/UIComponents';
import { AddonUrlInput } from '../components/AddonUrlInput';
import { AddonCard } from '../components/AddonCard';
import { AutocompleteSearch } from '../components/AutocompleteSearch';
import { buildInstalledDependencyKeys, isDependencySatisfied } from '../utils/dependencies';
import { DependencyConfirmModal } from '../components/DependencyConfirmModal';
import { domain } from '../../wailsjs/go/models';

export function DownloadsView() {
  const [localError, setLocalError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isResolvingDeps, setIsResolvingDeps] = useState(false);
  const [resolvingAddonId, setResolvingAddonId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedAddon, setSelectedAddon] = useState<domain.AddonMetadata | null>(null);
  const [modalDependencies, setModalDependencies] = useState<{ metadata: domain.AddonMetadata; status: 'installed' | 'available' }[]>([]);
  const [isUrlInstall, setIsUrlInstall] = useState(false);
  const [urlOrIdToInstall, setUrlOrIdToInstall] = useState('');

  const {
    catalog,
    installed,
    isLoading,
    searchQuery,
    setSearchQuery,
    fetchCatalog,
    installAddon,
    isInstalling,
    getAddonDetails,
    searchDependency,
    setActiveAddonDetails
  } = useAddonStore();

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
      // 1. Get details and dependencies
      const addonDetails = await getAddonDetails(urlOrId);
      
      if (!addonDetails.dependencies || addonDetails.dependencies.length === 0) {
        // No dependencies, install directly
        if (searchAddon) {
          await installAddon(addonDetails.id);
        } else {
          await QueueDownload(urlOrId);
        }
        return;
      }

      // 2. Resolve each dependency
      const installedKeys = buildInstalledDependencyKeys(installed);
      const resolvedDeps: { metadata: domain.AddonMetadata; status: 'installed' | 'available' }[] = [];

      for (const depName of addonDetails.dependencies) {
        const satisfied = isDependencySatisfied(depName, installedKeys);
        if (satisfied) {
          const matchedInstalled = installed.find(inst => {
            const folder = inst.installed_path ? inst.installed_path.split(/[\\/]/).pop() || '' : '';
            return inst.metadata?.name?.toLowerCase() === depName.toLowerCase() ||
                   inst.manifest_name?.toLowerCase() === depName.toLowerCase() ||
                   folder.toLowerCase() === depName.toLowerCase();
          });
          resolvedDeps.push({
            metadata: matchedInstalled?.metadata || domain.AddonMetadata.createFrom({
              id: '',
              name: depName,
              author: 'Unknown',
              version: 'Installed',
              description: '',
              dependencies: []
            }),
            status: 'installed'
          });
        } else {
          // Missing: Search catalog
          try {
            const res = await searchDependency(depName);
            if (res.results && res.results.length > 0) {
              const bestMatch = res.results.find(r => r.UID === res.best_match_id) || res.results[0];
              resolvedDeps.push({
                metadata: domain.AddonMetadata.createFrom({
                  id: bestMatch.UID,
                  name: bestMatch.UIName,
                  author: bestMatch.UIAuthorName,
                  version: bestMatch.UIVersion,
                  description: bestMatch.UIDescription,
                  dependencies: []
                }),
                status: 'available'
              });
            } else {
              // Not found in catalog
              resolvedDeps.push({
                metadata: domain.AddonMetadata.createFrom({
                  id: '',
                  name: depName,
                  author: 'Unknown',
                  version: 'N/A',
                  description: 'Dependency not found in catalog.',
                  dependencies: []
                }),
                status: 'available'
              });
            }
          } catch {
            resolvedDeps.push({
              metadata: domain.AddonMetadata.createFrom({
                id: '',
                name: depName,
                author: 'Unknown',
                version: 'N/A',
                description: 'Failed to search dependency.',
                dependencies: []
              }),
              status: 'available'
            });
          }
        }
      }

      // 3. Show confirmation modal
      setSelectedAddon(addonDetails);
      setModalDependencies(resolvedDeps);
      setIsUrlInstall(!searchAddon);
      setUrlOrIdToInstall(urlOrId);
      setModalOpen(true);
    } catch (err: any) {
      setLocalError(err.message || String(err));
    } finally {
      setResolvingAddonId(null);
      setIsResolvingDeps(false);
    }
  };

  const handleInstallWithDeps = async () => {
    if (!selectedAddon) return;
    setModalOpen(false);
    try {
      // 1. Install/queue missing dependencies
      const missingDeps = modalDependencies.filter(d => d.status === 'available' && d.metadata.id);
      for (const dep of missingDeps) {
        await QueueDownload(dep.metadata.id);
      }
      
      // 2. Install main addon
      if (isUrlInstall) {
        await QueueDownload(urlOrIdToInstall);
      } else {
        await installAddon(selectedAddon.id);
      }
    } catch (err: any) {
      setLocalError(err.message || String(err));
    }
  };

  const handleInstallOnly = async () => {
    if (!selectedAddon) return;
    setModalOpen(false);
    try {
      if (isUrlInstall) {
        await QueueDownload(urlOrIdToInstall);
      } else {
        await installAddon(selectedAddon.id);
      }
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
            <AutocompleteSearch
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              installed={installed}
              showSyntaxes={false}
            />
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

      <DependencyConfirmModal
        isOpen={modalOpen}
        addonName={selectedAddon?.name || ''}
        dependencies={modalDependencies}
        onInstallWithDeps={handleInstallWithDeps}
        onInstallOnly={handleInstallOnly}
        onCancel={() => setModalOpen(false)}
      />
    </div>
  );
}
