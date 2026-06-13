import React, { useState } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { useAddonStore } from '../../stores/addonStore';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { ConfirmModal } from '../../components/ConfirmModal';

export function AdvancedSettings() {
  const { config } = useSettingsStore();
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  if (!config) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display text-eso-light mb-1">Advanced</h2>
        <p className="text-eso-stone text-sm">Troubleshooting and destructive actions.</p>
      </div>

      <div className="bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-hidden">
        <div className="p-6 border-b border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/10 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-eso-light">Troubleshooting</h3>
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
