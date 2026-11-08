import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { GitBranch, X, Check, Loader2, Info } from "lucide-react";
import { profile } from "../../wailsjs/go/models";
import { useProfileStore } from "../stores/profileStore";
import { toast } from "react-hot-toast";

interface CreateSubProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentProfile: profile.Profile | null;
}

export const CreateSubProfileModal: React.FC<CreateSubProfileModalProps> = ({
  isOpen,
  onClose,
  parentProfile,
}) => {
  const { createSubProfile } = useProfileStore();
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName("");
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentProfile) return;
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Sub-profile name cannot be empty");
      return;
    }

    setIsSubmitting(true);
    try {
      await createSubProfile(parentProfile.id, trimmed);
      toast.success(`Created sub-profile '${trimmed}' extending '${parentProfile.name}'`);
      onClose();
    } catch (err: any) {
      toast.error(`Failed to create sub-profile: ${err.message || err}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!parentProfile) return null;

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-md w-full flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          {/* Header */}
          <div className="p-5 border-b border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-400">
                <GitBranch className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-eso-light font-display">
                  Create Sub-Profile
                </DialogTitle>
                <p className="text-xs text-purple-300/80 mt-0.5">
                  Extending <strong className="text-purple-200">{parentProfile.name}</strong>
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal transition-colors outline-none"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit}>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-eso-stone mb-1.5">
                  Sub-Profile Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Arcanist, Warden, PvP Variant"
                  autoFocus
                  className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-eso-light text-sm focus:outline-none focus:ring-1 focus:ring-purple-400 placeholder:text-eso-stone/50"
                />
              </div>

              {/* Explanatory Banner */}
              <div className="p-3 rounded-lg bg-purple-950/30 border border-purple-500/20 text-xs text-purple-200/90 flex items-start gap-2.5 leading-relaxed">
                <Info className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <div>
                  Inherits all addon states from{" "}
                  <strong>{parentProfile.name}</strong>. Any addons you toggle in this sub-profile act as overrides (e.g. enabling class trackers). Future updates to the parent profile cascade here automatically.
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-eso-charcoal flex justify-end gap-2 bg-eso-charcoal/20">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !name.trim()}
                className="px-5 py-2 text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Create Sub-Profile
              </button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
