import React from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { FolderOpen } from 'lucide-react';

export function DirectorySettings() {
  const { config, updateConfig, selectDirectory, selectSavedVariablesDirectory } = useSettingsStore();

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1">Game Directories</h2>
        <p className="text-eso-stone text-sm">Configure paths to your ESO installation.</p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <FolderOpen className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">Addon Directory</h3>
              <p className="text-sm text-eso-stone">The folder where ESO loads your addons.</p>
            </div>
          </div>
          
          <div className="flex gap-3">
            <input 
              type="text" 
              readOnly
              value={config.addon_path} 
              className="flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none"
            />
            <button 
              onClick={selectDirectory}
              className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors whitespace-nowrap"
            >
              Browse...
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <FolderOpen className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">SavedVariables Directory</h3>
              <p className="text-sm text-eso-stone">The folder containing addon data and settings. Leave blank to auto-detect from Addon Directory.</p>
            </div>
          </div>
          
          <div className="flex gap-3">
            <input 
              type="text" 
              readOnly
              value={config.saved_variables_path || 'Auto-detect'} 
              className={`flex-1 bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-2.5 text-eso-light font-mono text-sm focus:outline-none ${!config.saved_variables_path ? 'text-eso-stone italic' : ''}`}
            />
            <button 
              onClick={selectSavedVariablesDirectory}
              className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-white font-medium transition-colors whitespace-nowrap"
            >
              Browse...
            </button>
            {config.saved_variables_path && (
              <button 
                onClick={() => updateConfig({ saved_variables_path: '' })}
                className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg font-medium transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
