import React, { useState } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { FolderOpen, Key, Save, Loader2, CheckCircle2 } from 'lucide-react';

export function SettingsView() {
  const { config, updateConfig, selectDirectory, isLoading } = useSettingsStore();
  const [esouiToken, setEsouiToken] = useState(config?.api_keys?.['esoui'] || '');
  const [showSaved, setShowSaved] = useState(false);

  const handleSave = async () => {
    await updateConfig({
      api_keys: { ...config?.api_keys, esoui: esouiToken }
    });
    
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 3000);
  };

  if (!config) return null;

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-display text-white mb-2">Settings</h1>
        <p className="text-eso-stone">Configure Mundus and your ESO integration.</p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <FolderOpen className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Addon Directory</h2>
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
              className="px-4 py-2.5 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-white font-medium transition-colors whitespace-nowrap"
            >
              Browse...
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Key className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Minion Migration</h2>
              <p className="text-sm text-eso-stone">Import your addons from Minion by locating minion.xml.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                Select your <strong>minion.xml</strong> file to link all existing addons to Mundus.
              </span>
              
              <button 
                onClick={async () => {
                  try {
                    // Use a simple prompt or input to get the path? 
                    // Actually, we can just trigger a file picker or let them paste the path.
                    // For now, let them paste the path.
                    const path = prompt("Enter the full path to minion.xml:");
                    if (path) {
                      // We need a store function to call ImportMinionConfig
                      if ((window as any).go?.main?.App?.ImportMinionConfig) {
                        await (window as any).go.main.App.ImportMinionConfig(path);
                        alert('Import successful!');
                      }
                    }
                  } catch (e: any) {
                    alert('Error: ' + e);
                  }
                }}
                className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
              >
                <span>Import from Minion</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
