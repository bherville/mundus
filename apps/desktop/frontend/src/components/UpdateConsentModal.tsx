import React from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { ShieldCheck, Server, XCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface UpdateConsentModalProps {
  onComplete: () => void;
}

export function UpdateConsentModal({ onComplete }: UpdateConsentModalProps) {
  const { updateConfig } = useSettingsStore();

  const handleEnable = async () => {
    await updateConfig({
      update_check_prompted: true,
      auto_check_updates: true
    });
    toast.success('Automatic updates enabled!');
    onComplete();
  };

  const handleDisable = async () => {
    await updateConfig({
      update_check_prompted: true,
      auto_check_updates: false
    });
    toast('Automatic updates disabled.', { icon: 'ℹ️' });
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="max-w-lg w-full bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-eso-gold-dim to-eso-gold" />
        
        <div className="p-8">
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-eso-charcoal rounded-full border border-eso-gold/30">
              <ShieldCheck className="w-12 h-12 text-eso-gold" />
            </div>
          </div>
          
          <h2 className="text-2xl font-display text-eso-gold text-center tracking-wider mb-4">
            Enable Automatic Updates?
          </h2>
          
          <p className="text-eso-light text-center mb-6 leading-relaxed">
            Mundus can automatically check for updates to both your installed addons and the Mundus application itself when you start the app.
          </p>

          <div className="bg-eso-charcoal/50 border border-eso-charcoal rounded-lg p-4 mb-8 space-y-3">
            <div className="flex items-start gap-3">
              <Server className="w-5 h-5 text-eso-stone mt-0.5 flex-shrink-0" />
              <p className="text-sm text-eso-stone">
                If enabled, Mundus will periodically send network requests to <strong>ESOUI</strong> and <strong>GitLab/Backblaze B2</strong> to fetch the latest version information.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-eso-stone mt-0.5 flex-shrink-0" />
              <p className="text-sm text-eso-stone">
                You can change this at any time in the General Settings menu.
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <button 
              onClick={handleDisable}
              className="flex-1 px-4 py-3 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light font-medium rounded-lg transition-colors border border-eso-charcoal hover:border-eso-stone"
            >
              No, Thanks
            </button>
            <button 
              onClick={handleEnable}
              className="flex-1 px-4 py-3 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-bold rounded-lg transition-colors shadow-lg hover:shadow-eso-gold/20"
            >
              Enable Auto-Check
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
