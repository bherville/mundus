import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { Edit2, X, Loader2 } from "lucide-react";
import { useProfileStore } from "../stores/profileStore";
import { profile } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";

interface RenameProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetProfile: profile.Profile | null;
}

export const RenameProfileModal: React.FC<RenameProfileModalProps> = ({
  isOpen,
  onClose,
  targetProfile,
}) => {
  const { renameProfile } = useProfileStore();
  const [name, setName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  useEffect(() => {
    if (isOpen && targetProfile) {
      setName(targetProfile.name);
    }
  }, [isOpen, targetProfile]);

  if (!targetProfile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed === targetProfile.name) {
      onClose();
      return;
    }

    setIsRenaming(true);
    try {
      await renameProfile(targetProfile.id, trimmed);
      toast.success(`Renamed profile to "${trimmed}"`);
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to rename profile");
    } finally {
      setIsRenaming(false);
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
                <Edit2 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-eso-light font-display">
                  Rename Profile
                </DialogTitle>
                <p className="text-xs text-eso-stone mt-0.5">
                  Update the display name of this profile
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
                Profile Name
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
                disabled={!name.trim() || isRenaming}
                className="px-5 py-2 text-xs font-semibold bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isRenaming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Edit2 className="w-4 h-4" />
                )}
                Save Name
              </button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
