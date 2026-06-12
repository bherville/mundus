import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { main } from '../../wailsjs/go/models';

interface UnmanagedResolverProps {
  addonName: string;
  folderName: string;
  onLink: (url: string) => void;
  isInstalling?: boolean;
}

export function UnmanagedResolver({ addonName, folderName, onLink, isInstalling }: UnmanagedResolverProps) {
  const { searchDependency } = useAddonStore();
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

  if (resolution) {
    return (
      <div className="flex flex-col gap-2 mt-2 p-3 bg-eso-charcoal rounded-lg border border-eso-gold/30">
        <div className="text-eso-light text-sm">Matches found for <strong>{addonName}</strong>:</div>
        <select 
          className="w-full text-ellipsis overflow-hidden bg-eso-navy text-eso-light p-2 rounded outline-none border border-eso-charcoal-light focus:border-eso-gold"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {resolution.results.map(r => (
            <option key={r.UIID} value={r.UIID}>
              {r.UIName} {r.UIID === resolution.best_match_id ? '(Best Match)' : ''}
            </option>
          ))}
        </select>
        <div className="flex gap-2 justify-end mt-2">
          <button 
            className="px-3 py-1 bg-eso-charcoal-light hover:bg-red-500/20 text-eso-light rounded transition-colors text-sm"
            onClick={() => setResolution(null)}
          >
            Cancel
          </button>
          <button 
            className="px-3 py-1 bg-eso-gold text-eso-navy font-bold rounded hover:bg-yellow-500 transition-colors text-sm disabled:opacity-50"
            onClick={handleLink}
            disabled={isInstalling}
          >
            Confirm & Link
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 text-sm flex flex-col gap-2 w-full">
      <p className="text-eso-stone">This addon is not managed. Link it to ESOUI to enable updates.</p>
      
      <div className="flex flex-wrap items-center gap-2">
        <button 
          className="px-4 py-2 bg-eso-charcoal-light hover:bg-eso-charcoal text-white rounded-lg transition-colors border border-eso-charcoal-light focus:border-eso-gold disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
          onClick={handleResolve}
          disabled={resolving || isInstalling}
        >
          {resolving ? 'Searching...' : 'Search ESOUI'}
        </button>
        
        <div className="text-eso-stone/50 text-xs">OR</div>

        <div className="flex flex-1 gap-2 min-w-[200px]">
          <input
            type="text"
            id={`link-url-${folderName}`}
            placeholder="Manual URL or ID"
            className="flex-1 bg-eso-charcoal border border-eso-charcoal-light text-white rounded-lg px-3 py-1.5 focus:outline-none focus:border-eso-gold min-w-0 w-full"
          />
          <button
            onClick={() => {
              const input = document.getElementById(`link-url-${folderName}`) as HTMLInputElement;
              if (input && input.value && onLink) {
                onLink(input.value);
              }
            }}
            className="px-3 py-1.5 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 disabled:opacity-50 shrink-0"
            disabled={isInstalling}
          >
            Link
          </button>
        </div>
      </div>
    </div>
  );
}
