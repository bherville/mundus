import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import { Link, X, Check, Loader2, User, Users, Info } from "lucide-react";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { profile } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";

interface LinkCharactersModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetProfile: profile.Profile | null;
}

export const LinkCharactersModal: React.FC<LinkCharactersModalProps> = ({
  isOpen,
  onClose,
  targetProfile,
}) => {
  const { scopes } = useAddonStore();
  const { profiles, profileLinks, setProfileLinkedCharacters } =
    useProfileStore();

  const parentProfile = targetProfile?.parent_id
    ? profiles.find((p) => p.id === targetProfile.parent_id)
    : null;

  const [selectedChars, setSelectedChars] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Helper to find existing link for a character key case-insensitively
  const getLinkedProfileId = (charKey: string): string | undefined => {
    const direct = profileLinks[charKey];
    if (direct) return direct;
    const lower = charKey.toLowerCase();
    for (const [k, pId] of Object.entries(profileLinks)) {
      if (k.toLowerCase() === lower) {
        return pId;
      }
    }
    return undefined;
  };

  const isCharChecked = (charKey: string): boolean => {
    if (selectedChars.has(charKey)) return true;
    const lower = charKey.toLowerCase();
    for (const k of selectedChars) {
      if (k.toLowerCase() === lower) return true;
    }
    return false;
  };

  useEffect(() => {
    if (isOpen && targetProfile) {
      const initial = new Set<string>();

      // Collect all available character keys from scopes to match canonical casing
      const allKnownChars: string[] = [];
      (scopes?.accounts || []).forEach((a) => {
        (a.characters || []).forEach((c) => allKnownChars.push(c.key));
      });
      (scopes?.characters || []).forEach((c) => allKnownChars.push(c.key));

      // Match from profileLinks
      Object.entries(profileLinks).forEach(([charKey, pId]) => {
        if (pId === targetProfile.id) {
          const canonical =
            allKnownChars.find(
              (k) => k.toLowerCase() === charKey.toLowerCase(),
            ) || charKey;
          initial.add(canonical);
        }
      });

      // Also check targetProfile.linked_characters if present
      (targetProfile.linked_characters || []).forEach((charKey) => {
        const canonical =
          allKnownChars.find(
            (k) => k.toLowerCase() === charKey.toLowerCase(),
          ) || charKey;
          initial.add(canonical);
      });

      setSelectedChars(initial);
    }
  }, [isOpen, targetProfile, profileLinks, scopes]);

  if (!targetProfile) return null;

  const toggleCharacter = (charKey: string) => {
    setSelectedChars((prev) => {
      const next = new Set<string>();
      const lower = charKey.toLowerCase();
      let found = false;
      for (const k of prev) {
        if (k.toLowerCase() === lower) {
          found = true;
          // Deselect
        } else {
          next.add(k);
        }
      }
      if (!found) {
        next.add(charKey);
      }
      return next;
    });
  };

  const toggleAllInAccount = (chars: any[], shouldSelect: boolean) => {
    setSelectedChars((prev) => {
      const next = new Set<string>(prev);
      chars.forEach((c) => {
        const lower = c.key.toLowerCase();
        for (const k of Array.from(next)) {
          if (k.toLowerCase() === lower) {
            next.delete(k);
          }
        }
        if (shouldSelect) {
          next.add(c.key);
        }
      });
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await setProfileLinkedCharacters(
        targetProfile.id,
        Array.from(selectedChars),
      );
      toast.success(
        `Linked ${selectedChars.size} character(s) to "${targetProfile.name}"`,
      );
      onClose();
    } catch (err: any) {
      toast.error(`Failed to update links: ${err.message || err}`);
    } finally {
      setIsSaving(false);
    }
  };

  const visibleAccounts = (scopes?.accounts || []).filter((a) => !a.is_hidden);

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-lg w-full flex flex-col max-h-[80vh] overflow-hidden transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          {/* Header */}
          <div className="p-5 border-b border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-gold/10 border border-eso-gold/30 rounded-xl text-eso-gold">
                <Link className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-lg font-bold text-eso-light font-display">
                    Link Characters to "{targetProfile.name}"
                  </DialogTitle>
                  <HelpButton topicId="scopes-and-profiles#character-linking" />
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  {parentProfile
                    ? `Sub-profile of ${parentProfile.name} • Inherits base addons + custom overrides`
                    : "Linked characters will automatically synchronize with this profile"}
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

          {/* Info Banner */}
          <div className="px-5 py-3 bg-sky-500/10 border-b border-sky-500/20 text-sky-300 text-xs flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-sky-400" />
            <span>
              Whenever you toggle addons for <strong>{targetProfile.name}</strong>,
              all linked characters in ESO will stay in lockstep.
            </span>
          </div>

          {/* Checklist */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {visibleAccounts.length === 0 ||
            !visibleAccounts.some((a) => (a.characters || []).length > 0) ? (
              <div className="text-center py-8 text-xs text-eso-stone">
                No characters found. Log into ESO or add custom characters in
                the Account Manager.
              </div>
            ) : (
              visibleAccounts.map((acc) => {
                const chars = (acc.characters || []).filter((c) => !c.is_hidden);
                if (chars.length === 0) return null;

                const allAccountCharsChecked =
                  chars.length > 0 && chars.every((c) => isCharChecked(c.key));

                return (
                  <div
                    key={acc.key}
                    className="border border-eso-charcoal rounded-xl overflow-hidden bg-eso-charcoal/30"
                  >
                    <div className="px-3.5 py-2 bg-eso-navy/60 border-b border-eso-charcoal/50 flex items-center justify-between text-xs font-semibold text-eso-light">
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-sky-400" />
                        <span>{acc.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          toggleAllInAccount(chars, !allAccountCharsChecked)
                        }
                        className="text-[11px] font-normal text-eso-gold hover:text-eso-gold-dim transition-colors px-1.5 py-0.5 rounded hover:bg-eso-gold/10"
                      >
                        {allAccountCharsChecked ? "Deselect All" : "Select All"}
                      </button>
                    </div>

                    <div className="p-2 space-y-1">
                      {chars.map((char) => {
                        const isChecked = isCharChecked(char.key);
                        const otherProfileId = getLinkedProfileId(char.key);
                        const otherProfile =
                          otherProfileId && otherProfileId !== targetProfile.id
                            ? profiles.find((p) => p.id === otherProfileId)
                            : null;

                        return (
                          <label
                            key={char.key}
                            className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? "bg-eso-gold/15 text-eso-light border border-eso-gold/30"
                                : "hover:bg-eso-charcoal/50 text-eso-stone border border-transparent"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleCharacter(char.key)}
                                className="w-4 h-4 rounded border-eso-charcoal bg-eso-navy text-eso-gold focus:ring-eso-gold accent-eso-gold cursor-pointer"
                              />
                              <div className="flex items-center gap-2 truncate">
                                <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span className="font-medium text-eso-light truncate">
                                  {char.name}
                                </span>
                                <span className="text-[10px] text-eso-stone px-1.5 py-0.5 rounded bg-eso-navy border border-eso-charcoal">
                                  {char.server}
                                </span>
                              </div>
                            </div>

                            {otherProfile && !isChecked && (
                              <span className="text-[10px] text-amber-400/90 font-medium shrink-0 ml-2">
                                (Linked to {otherProfile.name})
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
            <span className="text-xs text-eso-stone">
              {selectedChars.size} character(s) selected
            </span>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-5 py-2 text-xs font-semibold bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                Save Links
              </button>
            </div>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
