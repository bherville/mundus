import React from 'react';
import { X, AlertTriangle, HelpCircle } from 'lucide-react';

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ 
  isOpen, 
  title, 
  message, 
  confirmText = "Confirm", 
  cancelText = "Cancel", 
  isDestructive = false,
  onConfirm, 
  onCancel 
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-lg w-full flex flex-col animate-in fade-in zoom-in duration-200">
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
          <div className="flex items-center gap-3">
            {isDestructive ? (
              <AlertTriangle className="w-6 h-6 text-red-500" />
            ) : (
              <HelpCircle className="w-6 h-6 text-eso-gold" />
            )}
            <h2 className="text-xl font-display text-eso-light">{title}</h2>
          </div>
          <button 
            onClick={onCancel}
            className="text-eso-stone hover:text-eso-light transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 text-eso-stone">
          {message}
        </div>

        <div className="p-4 border-t border-eso-charcoal flex justify-end gap-3 bg-eso-charcoal/10 rounded-b-xl">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 font-semibold rounded-lg transition-colors ${
              isDestructive 
                ? 'bg-red-500 hover:bg-red-600 text-eso-light border border-red-600'
                : 'bg-eso-gold hover:bg-yellow-500 text-eso-navy border border-transparent'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
