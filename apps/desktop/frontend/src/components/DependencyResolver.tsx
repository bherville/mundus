import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { manager } from '../../wailsjs/go/models';

interface DependencyResolverProps {
  depName: string;
}

export function DependencyResolver({ depName }: DependencyResolverProps) {
  const { searchDependency, installAddon } = useAddonStore();
  const [resolving, setResolving] = useState(false);
  const [resolution, setResolution] = useState<manager.DependencyResolution | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');

  const handleResolve = async () => {
    setResolving(true);
    try {
      const res = await searchDependency(depName);
      if (res.results && res.results.length === 1) {
        // Auto install if only one result
        await installAddon(res.results[0].UIID);
      } else if (res.results && res.results.length > 1) {
        setResolution(res);
        setSelectedId(res.best_match_id || res.results[0].UIID);
      } else {
        // No results
        alert(`No results found for dependency: ${depName}`);
      }
    } catch (e: any) {
      alert(`Error resolving dependency: ${e}`);
    } finally {
      setResolving(false);
    }
  };

  const handleInstall = async () => {
    if (selectedId) {
      await installAddon(selectedId);
      setResolution(null);
    }
  };

  if (resolution) {
    return (
      <div className="flex flex-col gap-2 mt-2 p-3 bg-eso-charcoal rounded-lg border border-eso-gold/30">
        <div className="text-eso-light text-sm">Multiple matches found for <strong>{depName}</strong>. Please select the correct one:</div>
        <select 
          className="w-full max-w-[200px] sm:max-w-[400px] text-ellipsis overflow-hidden bg-eso-navy text-eso-light p-2 rounded outline-none border border-eso-charcoal-light focus:border-eso-gold"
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
            className="px-3 py-1 bg-eso-gold/20 hover:bg-eso-gold/40 text-eso-gold font-bold rounded transition-colors text-sm"
            onClick={handleInstall}
          >
            Confirm & Install
          </button>
        </div>
      </div>
    );
  }

  return (
    <button 
      className="ml-2 px-2 py-0.5 bg-eso-gold/20 hover:bg-eso-gold/40 text-eso-gold rounded text-xs transition-colors font-semibold"
      onClick={handleResolve}
      disabled={resolving}
    >
      {resolving ? 'Resolving...' : 'Auto-Install'}
    </button>
  );
}
