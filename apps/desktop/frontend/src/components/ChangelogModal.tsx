import React from "react";
import { X, FileText } from "lucide-react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export interface ChangelogModalProps {
  isOpen: boolean;
  version: string;
  releaseNotes: string;
  onClose: () => void;
}

export function ChangelogModal({
  isOpen,
  version,
  releaseNotes,
  onClose,
}: ChangelogModalProps) {
  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-center shrink-0">
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6 text-eso-gold" />
              <DialogTitle className="text-xl font-display text-eso-light">
                Changelog - {version}
              </DialogTitle>
            </div>
            <button
              onClick={onClose}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6 text-eso-stone overflow-y-auto">
            <div className="prose prose-invert prose-eso max-w-none">
              {releaseNotes ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {releaseNotes}
                </ReactMarkdown>
              ) : (
                <p>No release notes available for this update.</p>
              )}
            </div>
          </div>

          <div className="p-4 border-t border-eso-charcoal flex justify-end gap-3 bg-eso-charcoal/10 rounded-b-xl shrink-0">
            <button
              onClick={onClose}
              className="px-6 py-2 text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal outline-none focus:ring-2 focus:ring-eso-gold"
            >
              Close
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
