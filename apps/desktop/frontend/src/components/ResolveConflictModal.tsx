import React from 'react';
import { domain } from '../../wailsjs/go/models';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAddonStore } from '../stores/addonStore';
import { AddonUrlInput } from './AddonUrlInput';

interface ResolveConflictModalProps {
  isOpen: boolean;
  onClose: () => void;
  addon: domain.Addon | null;
}

export function ResolveConflictModal({ isOpen, onClose, addon }: ResolveConflictModalProps) {
  const { linkUnmanagedAddon } = useAddonStore();
  const [isLinking, setIsLinking] = React.useState<string | null>(null);

  if (!isOpen || !addon) return null;

  const folderName = addon.installed_path.split(/[\\/]/).pop() || '';

  const handleSelect = async (conflict: domain.AddonMetadata) => {
    setIsLinking(conflict.id);
    try {
      await linkUnmanagedAddon(folderName, conflict.id);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLinking(null);
    }
  };

  const handleManualLink = async (url: string) => {
    setIsLinking("manual");
    try {
      await linkUnmanagedAddon(folderName, url);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLinking(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
              <h2 className="text-xl font-display text-eso-light">Resolve Match Conflict</h2>
            </div>
            <p className="text-sm text-eso-stone">
              Multiple potential matches were found for <strong>{addon.metadata.name}</strong>. Please select the correct addon from ESOUI.
            </p>
          </div>
          <button 
            onClick={onClose}
            className="text-eso-stone hover:text-eso-light transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Conflicts List */}
        <div className="p-6 overflow-y-auto space-y-3">
          {addon.metadata.conflicts?.map((conflict) => (
            <div 
              key={conflict.id} 
              className="p-4 rounded-lg bg-eso-charcoal/30 border border-eso-charcoal flex items-center justify-between group hover:bg-eso-charcoal/50 transition-colors"
            >
              <div>
                <h3 className="text-eso-light font-medium">{conflict.name}</h3>
                <div className="flex items-center gap-3 text-xs text-eso-stone mt-1">
                  <span>By {conflict.author}</span>
                  {conflict.category && (
                    <>
                      <span>•</span>
                      <span>{conflict.category}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleSelect(conflict)}
                disabled={isLinking !== null}
                className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal text-eso-light rounded-lg hover:bg-emerald-500/20 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors border border-transparent disabled:opacity-50"
              >
                {isLinking === conflict.id ? (
                  <span className="animate-pulse">Linking...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Select
                  </>
                )}
              </button>
            </div>
          ))}

          {(!addon.metadata.conflicts || addon.metadata.conflicts.length === 0) && (
            <div className="text-center py-8 text-eso-stone">
              No potential matches provided.
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-eso-charcoal">
            <label className="block text-sm font-medium text-eso-light mb-2">
              Or manually link via ESOUI URL or ID
            </label>
            <AddonUrlInput
              onSubmit={handleManualLink}
              isProcessing={isLinking !== null}
              buttonText="Link Manually"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
