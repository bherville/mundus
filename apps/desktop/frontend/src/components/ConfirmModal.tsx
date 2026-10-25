import React, { useState, useEffect } from "react";
import { X, AlertTriangle, HelpCircle } from "lucide-react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { useSettingsStore } from "../stores/settingsStore";

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
  suppressKey?: string;
  suppressLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  isDestructive = false,
  suppressKey,
  suppressLabel,
  onConfirm,
  onCancel,
  children,
}: ConfirmModalProps) {
  const [neverShowAgain, setNeverShowAgain] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNeverShowAgain(false);
    }
  }, [isOpen]);

  const handleConfirm = () => {
    if (suppressKey && neverShowAgain) {
      useSettingsStore.getState().setPromptSuppressed(suppressKey, true);
    }
    onConfirm();
  };

  return (
    <Dialog open={isOpen} onClose={onCancel} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-lg w-full flex flex-col transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-start">
            <div className="flex items-center gap-3">
              {isDestructive ? (
                <AlertTriangle className="w-6 h-6 text-red-500" />
              ) : (
                <HelpCircle className="w-6 h-6 text-eso-gold" />
              )}
              <DialogTitle className="text-xl font-display text-eso-light">
                {title}
              </DialogTitle>
            </div>
            <button
              onClick={onCancel}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6 text-eso-stone flex flex-col gap-4">
            <div>{message}</div>
            {children && <div>{children}</div>}
          </div>

          <div className="p-4 border-t border-eso-charcoal flex items-center justify-between gap-3 bg-eso-charcoal/10 rounded-b-xl">
            {suppressKey ? (
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-eso-stone hover:text-eso-light transition-colors">
                <input
                  type="checkbox"
                  checked={neverShowAgain}
                  onChange={(e) => setNeverShowAgain(e.target.checked)}
                  className="w-4 h-4 rounded bg-eso-charcoal/50 border-eso-charcoal text-eso-gold focus:ring-eso-gold focus:ring-offset-0 cursor-pointer accent-eso-gold"
                />
                <span>{suppressLabel || "Don't ask again"}</span>
              </label>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={onCancel}
                className="px-4 py-2 text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal outline-none focus:ring-2 focus:ring-eso-gold"
              >
                {cancelText}
              </button>
              <button
                onClick={handleConfirm}
                className={`px-4 py-2 font-semibold rounded-lg transition-colors outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-eso-navy ${
                  isDestructive
                    ? "bg-red-500 hover:bg-red-600 text-eso-light border border-red-600 focus:ring-red-500"
                    : "bg-eso-gold hover:bg-yellow-500 text-eso-navy border border-transparent focus:ring-eso-gold"
                }`}
              >
                {confirmText}
              </button>
            </div>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
