import React, { useEffect } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { AddonCard } from '../components/AddonCard';
import { DependencyResolver } from '../components/DependencyResolver';
import { PackageOpen, Loader2, Download } from 'lucide-react';
import { QueueAutoLink } from '../../wailsjs/go/main/App';

export function InstalledView() {
  const { installed, isLoading, error, fetchInstalled, removeAddon, isInstalling, exportAddons, importAddons } = useAddonStore();

  useEffect(() => {
    fetchInstalled();
  }, [fetchInstalled]);

  if (isLoading && installed.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-eso-gold" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl">
        Error loading addons: {error}
      </div>
    );
  }

  if (installed.length === 0) {
    return (
      <div className="flex flex-col h-full items-center justify-center text-eso-stone space-y-4">
        <PackageOpen className="w-24 h-24 opacity-20" />
        <h2 className="text-2xl font-display text-white">No Addons Installed</h2>
        <p>Head over to the Downloads tab to install addons.</p>
      </div>
    );
  }

  const unmanagedCount = installed.filter(a => a.status === 'Unmanaged').length;

  const handleAutoLink = async () => {
    try {
      await QueueAutoLink();
    } catch (err: any) {
      alert(`Error queuing task: ${err.message || String(err)}`);
    }
  };


  const handleExport = async (format: string) => {
    try {
      const savePath = await exportAddons(format);
      if (savePath) {
        // We could show a toast here, but we removed alerts.
        // It successfully saved.
      }
    } catch (err: any) {
      // Just log it or use alert if necessary, though we removed most alerts.
      console.error("Export failed:", err);
    }
  };

  const handleImport = async () => {
    try {
      const count = await importAddons();
      if (count > 0) {
        console.log(`Successfully queued ${count} addons for import.`);
      }
    } catch (err: any) {
      console.error("Import failed:", err);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto h-full flex flex-col pt-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 w-full min-w-0">
        <div className="flex-1 min-w-0 w-full">
          <h1 className="text-3xl font-display text-white mb-2 truncate">My Addons</h1>
          <p className="text-eso-stone truncate">Manage your currently installed ESO addons.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full md:w-auto">
          {unmanagedCount > 0 && (
            <button
              onClick={handleAutoLink}
              disabled={isLoading}
              className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 disabled:opacity-50 whitespace-nowrap"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Auto-Link Unmanaged ({unmanagedCount})
            </button>
          )}
          <button
            onClick={handleImport}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal text-eso-light font-bold rounded-lg hover:bg-eso-charcoal-light hover:text-white transition-colors disabled:opacity-50 whitespace-nowrap border border-transparent focus:border-eso-gold shadow-sm"
          >
            <Download className="w-4 h-4 rotate-180" />
            Import
          </button>
          <div className="relative">
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  handleExport(e.target.value);
                }
              }}
              className="appearance-none block w-full items-center gap-2 px-4 py-2 pl-10 pr-8 bg-eso-charcoal text-eso-light font-bold rounded-lg hover:bg-eso-charcoal-light hover:text-white transition-colors cursor-pointer outline-none border border-transparent focus:border-eso-gold shadow-sm"
            >
              <option value="" disabled hidden>Export As...</option>
              <option value="json" className="bg-eso-navy text-eso-light">Export as JSON</option>
              <option value="csv" className="bg-eso-navy text-eso-light">Export as CSV</option>
            </select>
            <Download className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 pointer-events-none text-eso-light" />
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none text-eso-light opacity-50 text-xs">▼</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 pb-10 min-w-0">
        {installed.map((addon) => {
          // Addon.InstalledPath e.g. "/path/to/AddOns/SkyShards" -> we need "SkyShards"
          const folderName = addon.installed_path ? addon.installed_path.split(/[\\/]/).pop() || '' : '';
          
          // Check for missing dependencies
          let missingDeps: string[] = [];
          if (addon.metadata.dependencies && addon.metadata.dependencies.length > 0) {
            missingDeps = addon.metadata.dependencies.filter(dep => {
              // check if any installed addon matches this dependency
              return !installed.some(inst => {
                const instFolder = inst.installed_path ? inst.installed_path.split(/[\\/]/).pop() || '' : '';
                return instFolder.toLowerCase() === dep.toLowerCase() || inst.metadata.name.toLowerCase() === dep.toLowerCase();
              });
            });
          }

          return (
            <div key={addon.metadata.id || folderName} className="flex flex-col gap-2">
              <AddonCard
                addon={addon.metadata}
                status={addon.status}
                isInstalling={isInstalling[addon.metadata.id || folderName]}
                onRemove={addon.status !== 'Unmanaged' ? () => removeAddon(addon.metadata.id) : undefined}
                onLink={(url) => {
                  if (folderName) {
                    useAddonStore.getState().linkUnmanagedAddon(folderName, url);
                  }
                }}
              />
              {missingDeps.length > 0 && (
                <div className="mx-4 px-4 py-2 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 rounded-lg text-sm flex flex-col gap-1">
                  <strong>Missing Dependencies:</strong>
                  <ul className="list-disc pl-5">
                    {missingDeps.map(dep => (
                      <li key={dep} className="mt-2 text-sm">
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <span className="truncate flex-1 min-w-0" title={dep}>{dep}</span>
                          <div className="shrink-0">
                            <DependencyResolver depName={dep} />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="text-yellow-500/70 text-xs mt-2">Click Auto-Install to search and install missing dependencies directly.</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
