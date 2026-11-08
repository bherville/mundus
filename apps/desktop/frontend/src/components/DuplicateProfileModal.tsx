import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { Copy, X, Loader2 } from "lucide-react";
import { useProfileStore } from "../stores/profileStore";
import { profile } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";

interface DuplicateProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceProfile: profile.Profile | null;
}

export const DuplicateProfileModal: React.FC<DuplicateProfileModalProps> = ({
  isOpen,
  onClose,
  sourceProfile,
}) => {
  const { duplicateProfile } = useProfileStore();
  const [name, setName] = useState("");
  const [isDuplicating, setIsDuplicating] = useState(false);

  useEffect(() => {
    if (isOpen && sourceProfile) {
      setName(`${sourceProfile.name} (Copy)`);
    }
  }, [isOpen, sourceProfile]);

  if (!sourceProfile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setIsDuplicating(true);
    try {
      await duplicateProfile(sourceProfile.id, trimmed);
      toast.success(`Duplicated profile as "${trimmed}"`);
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to duplicate profile");
    } finally {
      setIsDuplicating(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-md w-full overflow-hidden transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <div className="p-5 border-b border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-gold/10 border border-eso-gold/30 rounded-xl text-eso-gold">
                <Copy className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-eso-light font-display">
                  Duplicate Profile
                </DialogTitle>
                <p className="text-xs text-eso-stone mt-0.5">
                  Create a copy of "{sourceProfile.name}"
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

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-eso-stone uppercase tracking-wider mb-2">
                New Profile Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                placeholder="e.g. Healer Trial Setup..."
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-eso-light focus:outline-none focus:ring-2 focus:ring-eso-gold text-sm placeholder:text-eso-stone/50"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-eso-charcoal">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim() || isDuplicating}
                className="px-5 py-2 text-xs font-semibold bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDuplicating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                Duplicate Profile
              </button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
