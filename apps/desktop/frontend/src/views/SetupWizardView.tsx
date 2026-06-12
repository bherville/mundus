import React, { useState } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { FolderOpen, Key, ArrowRight, CheckCircle2 } from 'lucide-react';

export function SetupWizardView() {
  const { config, updateConfig, selectDirectory } = useSettingsStore();
  const [step, setStep] = useState(1);
  const [esouiToken, setEsouiToken] = useState('');

  const handleComplete = async () => {
    await updateConfig({
      setup_complete: true,
      api_keys: { ...config?.api_keys, esoui: esouiToken }
    });
  };

  return (
    <div className="flex h-screen bg-eso-charcoal items-center justify-center p-8">
      <div className="max-w-xl w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-eso-gold-dim to-eso-gold" />
        
        <div className="p-10">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-display text-eso-gold tracking-wider uppercase mb-2">Mundus</h1>
            <p className="text-eso-stone">Welcome to your new ESO Addon Manager</p>
          </div>

          {step === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-start gap-4 p-4 bg-eso-charcoal/50 rounded-xl border border-eso-charcoal">
                <div className="p-3 bg-eso-navy rounded-lg mt-1">
                  <FolderOpen className="w-6 h-6 text-eso-gold" />
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-eso-light mb-1">Locate Addon Folder</h2>
                  <p className="text-sm text-eso-stone mb-4">
                    Mundus needs to know where Elder Scrolls Online loads your addons.
                  </p>
                  
                  <div className="flex gap-3">
                    <input 
                      type="text" 
                      readOnly
                      value={config?.addon_path || ''}
                      placeholder="No path selected"
                      className="flex-1 bg-eso-navy border border-eso-charcoal rounded-lg px-4 py-2 text-eso-light text-sm focus:outline-none"
                    />
                    <button 
                      onClick={selectDirectory}
                      className="px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-eso-light font-medium transition-colors"
                    >
                      Browse
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button 
                  onClick={handleComplete}
                  disabled={!config?.addon_path}
                  className="flex items-center gap-2 px-6 py-2.5 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Finish Setup</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
