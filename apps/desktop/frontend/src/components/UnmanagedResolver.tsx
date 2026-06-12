import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { main } from '../../wailsjs/go/models';

import { Link2 } from 'lucide-react';

interface UnmanagedResolverProps {
  addonName: string;
  folderName: string;
  author?: string;
  version?: string;
  description?: string;
  onLink: (url: string) => void;
  isInstalling?: boolean;
}

export function UnmanagedResolver({ addonName, folderName, author, version, description, onLink, isInstalling }: UnmanagedResolverProps) {
  const { searchDependency } = useAddonStore();
  const [expanded, setExpanded] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolution, setResolution] = useState<main.DependencyResolution | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');

  const handleResolve = async () => {
    setResolving(true);
    try {
      const res = await searchDependency(addonName);
      if (res.results && res.results.length > 0) {
        setResolution(res);
        setSelectedId(res.best_match_id || res.results[0].UIID);
      } else {
        alert(`No results found on ESOUI for: ${addonName}`);
      }
    } catch (e: any) {
      alert(`Error searching ESOUI: ${e}`);
    } finally {
      setResolving(false);
    }
  };

  const handleLink = () => {
    if (selectedId) {
      onLink(selectedId);
      setResolution(null);
    }
  };

  return (
    <>
      <button 
        className="flex items-center justify-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors border border-transparent focus:border-eso-gold shadow-sm"
        onClick={() => setExpanded(true)}
        title="Manually link this addon to ESOUI"
      >
        <Link2 className="w-4 h-4" />
        <span>Link Manually</span>
      </button>

      {expanded && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 text-left">
          <div className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-md w-full flex flex-col">
            <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
              <div>
                <h2 className="text-xl font-display text-eso-light mb-1">Link Manually</h2>
                <p className="text-sm text-eso-stone">
                  Link <strong>{addonName}</strong> to ESOUI to enable updates.
                </p>
              </div>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <div className="bg-eso-navy border border-eso-charcoal rounded-lg p-3 text-sm text-eso-stone space-y-1">
                <p><span className="text-eso-light font-medium">Folder Name:</span> {folderName}</p>
                {author && <p><span className="text-eso-light font-medium">Author:</span> {author}</p>}
                {version && <p><span className="text-eso-light font-medium">Version:</span> {version}</p>}
                {description && <p className="line-clamp-2"><span className="text-eso-light font-medium">Description:</span> {description}</p>}
              </div>

              {resolution ? (
                <div className="flex flex-col gap-2">
                  <div className="text-eso-light text-sm">Matches found for <strong>{addonName}</strong>:</div>
                  <select 
                    className="w-full text-ellipsis overflow-hidden bg-eso-charcoal text-eso-light p-2 rounded-lg outline-none border border-eso-charcoal-light focus:border-eso-gold"
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    {resolution.results.map(r => (
                      <option key={r.UIID} value={r.UIID}>
                        {r.UIName} {r.UIID === resolution.best_match_id ? '(Best Match)' : ''}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2 justify-end mt-4">
                    <button 
                      className="px-4 py-2 text-eso-stone hover:text-eso-light rounded-lg transition-colors"
                      onClick={() => setResolution(null)}
                    >
                      Back
                    </button>
                    <button 
                      className="px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50"
                      onClick={() => {
                        handleLink();
                        setExpanded(false);
                      }}
                      disabled={isInstalling}
                    >
                      Confirm & Link
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-sm text-eso-light">Search ESOUI</label>
                    <button 
                      className="w-full px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors border border-eso-charcoal-light"
                      onClick={handleResolve}
                      disabled={resolving || isInstalling}
                    >
                      {resolving ? 'Searching...' : 'Search for Addon'}
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <hr className="flex-1 border-eso-charcoal" />
                    <span className="text-eso-stone text-xs uppercase font-bold tracking-wider">Or</span>
                    <hr className="flex-1 border-eso-charcoal" />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm text-eso-light">Paste URL or ID</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        id={`link-url-${folderName}`}
                        placeholder="https://www.esoui.com/..."
                        className="flex-1 bg-eso-charcoal border border-eso-charcoal-light text-eso-light rounded-lg px-3 py-2 focus:outline-none focus:border-eso-gold min-w-0"
                      />
                      <button
                        onClick={() => {
                          const input = document.getElementById(`link-url-${folderName}`) as HTMLInputElement;
                          if (input && input.value && onLink) {
                            onLink(input.value);
                            setExpanded(false);
                          }
                        }}
                        className="px-4 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 disabled:opacity-50 shrink-0"
                        disabled={isInstalling}
                      >
                        Link
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end mt-2">
                    <button 
                      className="px-4 py-2 text-eso-stone hover:text-eso-light rounded-lg transition-colors"
                      onClick={() => setExpanded(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
