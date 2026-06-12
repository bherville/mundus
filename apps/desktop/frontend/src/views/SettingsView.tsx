import React, { useState } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { useAddonStore } from '../stores/addonStore';
import { FolderOpen, Key, Save, Loader2, CheckCircle2, RefreshCw, AlertTriangle, Palette } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { ConfirmModal } from '../components/ConfirmModal';

export function SettingsView() {
  const { config, updateConfig, selectDirectory, isLoading } = useSettingsStore();
  const [esouiToken, setEsouiToken] = useState(config?.api_keys?.['esoui'] || '');
  const [showSaved, setShowSaved] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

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
        <h1 className="text-3xl font-display text-eso-light mb-2">Settings</h1>
        <p className="text-eso-stone">Configure Mundus and your ESO integration.</p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Palette className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-eso-light">Appearance</h2>
              <p className="text-sm text-eso-stone">Customize the look and feel of Mundus.</p>
            </div>
          </div>
          
          <div className="flex gap-4">
            {['system', 'dark', 'light'].map((theme) => (
              <button
                key={theme}
                onClick={() => updateConfig({ theme })}
                className={`flex-1 capitalize py-3 px-4 rounded-lg font-medium border transition-colors ${
                  config.theme === theme 
                    ? 'bg-eso-gold/10 border-eso-gold text-eso-gold' 
                    : 'bg-eso-charcoal border-eso-charcoal text-eso-stone hover:text-eso-light hover:border-eso-stone'
                }`}
              >
                {theme}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <FolderOpen className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-eso-light">Addon Directory</h2>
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

        <div className="p-6 border-b border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <FolderOpen className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">SavedVariables Directory</h2>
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
              onClick={useSettingsStore.getState().selectSavedVariablesDirectory}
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

        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <Key className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-eso-light">Minion Migration</h2>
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
                    if ((window as any).go?.main?.App?.ImportMinionConfig) {
                      await (window as any).go.main.App.ImportMinionConfig();
                      toast.success('Minion import queued! Check the task queue for progress.');
                    }
                  } catch (e: any) {
                    toast.error('Error: ' + e);
                  }
                }}
                className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
              >
                <span>Import from Minion</span>
              </button>
            </div>
          </div>
        </div>
        <div className="p-6 border-t border-eso-charcoal">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-eso-charcoal rounded-lg">
              <RefreshCw className="w-5 h-5 text-eso-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-eso-light">Automation</h2>
              <p className="text-sm text-eso-stone">Configure automatic update behaviors.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                <strong>Automatically Check For Updates</strong><br/>
                If enabled, Mundus will automatically scan for available updates in the background when the app starts.
              </span>
              
              <button 
                onClick={async () => {
                  await updateConfig({ auto_check_updates: !config.auto_check_updates });
                  toast.success(config.auto_check_updates ? 'Auto-check disabled' : 'Auto-check enabled');
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.auto_check_updates ? 'bg-eso-gold' : 'bg-eso-charcoal'}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.auto_check_updates ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-eso-light">Troubleshooting</h2>
              <p className="text-sm text-eso-stone">Advanced destructive actions to fix broken configurations.</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-eso-stone">
                <strong>Reset All Addon Links</strong><br/>
                This will clear all manual links and custom ignores, and initiate a fresh scan of your directory.
              </span>
              
              <button 
                onClick={() => setShowResetConfirm(true)}
                className="flex items-center gap-2 px-6 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold rounded-lg border border-red-500/20 transition-colors whitespace-nowrap"
              >
                <span>Reset Links</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showResetConfirm}
        title="Reset All Addon Links"
        message={
          <>
            <p className="mb-2">Are you sure you want to reset <strong>ALL</strong> addon links?</p>
            <p>This will permanently clear all manually linked addons and custom update ignores, and initiate a fresh scan of your local directory.</p>
          </>
        }
        confirmText="Reset Links"
        isDestructive={true}
        onConfirm={async () => {
          setShowResetConfirm(false);
          try {
            await useAddonStore.getState().relinkAllAddons();
            toast.success('Successfully reset all addon links and queued re-scan.');
          } catch (e: any) {
            toast.error('Error resetting links: ' + e);
          }
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
}
