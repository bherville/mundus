import React from 'react';
import { X, HelpCircle } from 'lucide-react';
import { Dialog, DialogPanel, DialogTitle, DialogBackdrop } from '@headlessui/react';
import { domain } from '../../wailsjs/go/models';
import { AddonCard } from './AddonCard';

export interface DependencyConfirmModalProps {
  isOpen: boolean;
  addonName: string;
  dependencies: { metadata: domain.AddonMetadata; status: 'installed' | 'available' }[];
  onInstallWithDeps: () => void;
  onInstallOnly: () => void;
  onCancel: () => void;
}

export function DependencyConfirmModal({
  isOpen,
  addonName,
  dependencies,
  onInstallWithDeps,
  onInstallOnly,
  onCancel,
}: DependencyConfirmModalProps) {
  // Separate into missing and installed dependencies
  const missingDeps = dependencies.filter(d => d.status === 'available');
  const installedDeps = dependencies.filter(d => d.status === 'installed');

  return (
    <Dialog open={isOpen} onClose={onCancel} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-2xl w-full flex flex-col transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
            <div className="flex items-center gap-3">
              <HelpCircle className="w-6 h-6 text-eso-gold" />
              <DialogTitle className="text-xl font-display text-eso-light">
                Dependencies Required
              </DialogTitle>
            </div>
            <button
              onClick={onCancel}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6 text-eso-stone flex flex-col gap-4 overflow-y-auto max-h-[50vh]">
            <p className="text-sm">
              <strong className="text-eso-light">{addonName}</strong> depends on the following libraries.
            </p>

            {missingDeps.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-eso-gold">
                  Missing Dependencies (Will be Installed)
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {missingDeps.map((dep) => (
                    <AddonCard
                      key={dep.metadata.id || dep.metadata.name}
                      addon={dep.metadata}
                      status="available"
                      compact={true}
                    />
                  ))}
                </div>
              </div>
            )}

            {installedDeps.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                  Satisfied Dependencies (Already Installed)
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {installedDeps.map((dep) => (
                    <AddonCard
                      key={dep.metadata.id || dep.metadata.name}
                      addon={dep.metadata}
                      status="installed"
                      compact={true}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-eso-charcoal flex flex-col sm:flex-row justify-end gap-3 bg-eso-charcoal/10 rounded-b-xl">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal outline-none focus:ring-2 focus:ring-eso-gold"
            >
              Cancel
            </button>
            <button
              onClick={onInstallOnly}
              className="px-4 py-2 font-semibold rounded-lg bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal transition-colors outline-none focus:ring-2 focus:ring-eso-gold"
            >
              Install Only
            </button>
            <button
              onClick={onInstallWithDeps}
              className="px-4 py-2 font-semibold rounded-lg bg-eso-gold hover:bg-yellow-500 text-eso-navy border border-transparent transition-colors outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-eso-navy focus:ring-eso-gold"
            >
              Install with Dependencies
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
