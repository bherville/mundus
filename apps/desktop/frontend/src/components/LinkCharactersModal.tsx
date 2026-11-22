import React, { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import {
  Link,
  X,
  Check,
  Loader2,
  User,
  Users,
  Info,
  Eye,
  EyeOff,
  UserCog,
} from "lucide-react";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useCharacterStore } from "../stores/characterStore";
import { domain, profile } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";
import { AccountManagerModal } from "./AccountManagerModal";
import { TagInput } from "./tags/TagInput";
import { CHARACTER_TAG_PRESETS, matchesTagRule } from "./tags/tagUtils";
import {
  getCharacterCounts,
  getHiddenCharacterKeySet,
  getUnassignedCharacters,
} from "../utils/scopeUtils";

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
  const { scopes, setScopeHidden } = useAddonStore();
  const {
    profiles,
    profileLinks,
    effectiveLinks,
    setProfileLinkedCharacters,
    setProfileAutoLinkTags,
    fetchProfileLinks,
  } = useProfileStore();
  const characters = useCharacterStore((s) => s.characters);
  const fetchCharacters = useCharacterStore((s) => s.fetchCharacters);

  const parentProfile = targetProfile?.parent_id
    ? profiles.find((p) => p.id === targetProfile.parent_id)
    : null;

  const [selectedChars, setSelectedChars] = useState<Set<string>>(new Set());
  const [autoLinkTags, setAutoLinkTags] = useState<string[]>([]);
  const [autoLinkMatchMode, setAutoLinkMatchMode] = useState<"all" | "any">(
    "all",
  );
  const [applyAutoLinkedNow, setApplyAutoLinkedNow] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showHidden, setShowHidden] = useState<boolean>(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [isAccountManagerOpen, setIsAccountManagerOpen] =
    useState<boolean>(false);

  const charCounts = useMemo(() => getCharacterCounts(scopes), [scopes]);
  const hiddenCharKeys = useMemo(
    () => getHiddenCharacterKeySet(scopes),
    [scopes],
  );
  const unassignedChars = useMemo(
    () => getUnassignedCharacters(scopes),
    [scopes],
  );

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
      const currentHidden = getHiddenCharacterKeySet(scopes);

      // Collect all available character keys from scopes to match canonical casing
      const allKnownChars: string[] = [];
      (scopes?.accounts || []).forEach((a) => {
        (a.characters || []).forEach((c) => allKnownChars.push(c.key));
      });
      (scopes?.characters || []).forEach((c) => allKnownChars.push(c.key));

      const addIfActive = (charKey: string) => {
        const canonical =
          allKnownChars.find(
            (k) => k.toLowerCase() === charKey.toLowerCase(),
          ) || charKey;
        if (!currentHidden.has(canonical.toLowerCase())) {
          initial.add(canonical);
        }
      };

      // Match from profileLinks
      Object.entries(profileLinks).forEach(([charKey, pId]) => {
        if (pId === targetProfile.id) {
          addIfActive(charKey);
        }
      });

      // Also check targetProfile.linked_characters if present
      (targetProfile.linked_characters || []).forEach((charKey) => {
        addIfActive(charKey);
      });

      setSelectedChars(initial);
      setAutoLinkTags([...(targetProfile.auto_link_tags || [])]);
      setAutoLinkMatchMode(
        targetProfile.auto_link_match_mode === "any" ? "any" : "all",
      );
      setApplyAutoLinkedNow(false);
      if (characters.length === 0 && typeof fetchCharacters === "function") {
        void fetchCharacters();
      }
      if (typeof fetchProfileLinks === "function") {
        void fetchProfileLinks();
      }
    } else if (!isOpen) {
      setShowHidden(false);
    }
    // Intentionally re-seed when modal opens or target profile / links change,
    // while handling live scope hiding in the cleanup effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, targetProfile?.id, profileLinks]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedChars((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const k of prev) {
        if (hiddenCharKeys.has(k.toLowerCase())) {
          changed = true;
        } else {
          next.add(k);
        }
      }
      return changed ? next : prev;
    });
  }, [isOpen, hiddenCharKeys]);

  const existingRosterTags = useMemo(() => {
    const all = new Set<string>();
    for (const c of characters) {
      for (const t of c.tags || []) all.add(t);
    }
    return Array.from(all).sort();
  }, [characters]);

  const autoLinkPreviewChars = useMemo(() => {
    if (autoLinkTags.length === 0) return [];
    return characters.filter((c) => {
      if (!c.key || hiddenCharKeys.has(c.key.toLowerCase())) return false;
      return matchesTagRule(c.tags || [], autoLinkTags, autoLinkMatchMode);
    });
  }, [characters, hiddenCharKeys, autoLinkTags, autoLinkMatchMode]);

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

  const toggleAllInAccount = (
    chars: domain.CharacterScope[],
    shouldSelect: boolean,
  ) => {
    setSelectedChars((prev) => {
      const next = new Set<string>(prev);
      chars.forEach((c) => {
        const lower = c.key.toLowerCase();
        for (const k of Array.from(next)) {
          if (k.toLowerCase() === lower) {
            next.delete(k);
          }
        }
        if (shouldSelect && !hiddenCharKeys.has(lower)) {
          next.add(c.key);
        }
      });
      return next;
    });
  };

  const handleToggleCharVisibility = async (
    e: React.MouseEvent,
    char: domain.CharacterScope,
    isCurrentlyHidden: boolean,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!setScopeHidden) return;

    setTogglingKey(char.key);
    try {
      const nextHidden = !isCurrentlyHidden;
      await setScopeHidden(char.key, nextHidden);
      if (nextHidden) {
        setSelectedChars((prev) => {
          const next = new Set<string>();
          const lower = char.key.toLowerCase();
          for (const k of prev) {
            if (k.toLowerCase() !== lower) next.add(k);
          }
          return next;
        });
        toast.success(`Hidden inactive character "${char.name}"`);
      } else {
        toast.success(`Restored character "${char.name}"`);
      }
    } catch (err: any) {
      toast.error(`Failed to update character scope: ${err.message || err}`);
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const activeSelected = Array.from(selectedChars).filter(
        (k) => !hiddenCharKeys.has(k.toLowerCase()),
      );
      await setProfileLinkedCharacters(targetProfile.id, activeSelected);

      const prevTags = [...(targetProfile.auto_link_tags || [])].sort();
      const nextTags = [...autoLinkTags].sort();
      const prevMode =
        targetProfile.auto_link_match_mode === "any" ? "any" : "all";
      const tagsChanged =
        prevTags.join(",") !== nextTags.join(",") ||
        (autoLinkTags.length > 0 && prevMode !== autoLinkMatchMode);

      if (
        (tagsChanged || applyAutoLinkedNow) &&
        typeof setProfileAutoLinkTags === "function"
      ) {
        await setProfileAutoLinkTags(
          targetProfile.id,
          autoLinkTags,
          autoLinkMatchMode,
          applyAutoLinkedNow,
        );
      }

      toast.success(
        `Updated character links for "${targetProfile.name}"`,
      );
      onClose();
    } catch (err: any) {
      toast.error(`Failed to update links: ${err.message || err}`);
    } finally {
      setIsSaving(false);
    }
  };

  const characterGroups: Array<{
    id: string;
    label: string;
    isAccountHidden?: boolean;
    chars: domain.CharacterScope[];
  }> = [];

  (scopes?.accounts || []).forEach((acc) => {
    if (!showHidden && acc.is_hidden) return;
    const chars = (acc.characters || []).filter(
      (c) => showHidden || !c.is_hidden,
    );
    if (chars.length > 0) {
      characterGroups.push({
        id: acc.key,
        label: acc.name,
        isAccountHidden: acc.is_hidden,
        chars,
      });
    }
  });

  const filteredUnassigned = unassignedChars.filter(
    (c) => showHidden || !c.is_hidden,
  );
  if (filteredUnassigned.length > 0) {
    characterGroups.push({
      id: "unassigned",
      label: "Unassigned Characters (AddOnSettings.txt)",
      chars: filteredUnassigned,
    });
  }

  return (
    <>
      <Dialog open={isOpen} onClose={onClose} className="relative z-50">
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-black/70 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
        />

        <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
          <DialogPanel
            transition
            className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-lg w-full flex flex-col max-h-[85vh] overflow-hidden transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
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

            {/* Info Banner & Scope Controls */}
            <div className="px-5 py-2.5 bg-sky-500/10 border-b border-sky-500/20 text-sky-300 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-sky-400" />
                <span>
                  Click the eye icon to hide deleted or inactive character scopes.
                </span>
              </div>
              <div className="flex items-center gap-2">
                {charCounts.hidden > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHidden(!showHidden)}
                    className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors flex items-center gap-1 ${
                      showHidden
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-eso-charcoal/70 text-eso-stone hover:text-eso-light border-eso-charcoal-light"
                    }`}
                  >
                    {showHidden ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    {showHidden
                      ? `Hide Hidden (${charCounts.hidden})`
                      : `Show Hidden (${charCounts.hidden})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsAccountManagerOpen(true)}
                  className="px-2 py-1 rounded text-[11px] font-medium bg-eso-charcoal/70 text-eso-gold hover:bg-eso-charcoal border border-eso-charcoal-light transition-colors flex items-center gap-1"
                  title="Manage ESO Accounts & Character Scopes"
                >
                  <UserCog className="w-3 h-3" />
                  Manage Scopes
                </button>
              </div>
            </div>

            {/* Checklist & Auto-Link */}
            <div className="flex-1 overflow-y-auto min-h-0 p-5 space-y-4">
              {/* Auto-Link by Character Tags */}
              <div className="bg-eso-charcoal/40 border border-eso-charcoal-light rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-eso-gold">
                      Auto-Link by Character Tags
                    </h4>
                    <p className="text-[11px] text-eso-stone mt-0.5">
                      Characters matching these tags automatically resolve to this
                      profile unless overridden by a manual link.
                    </p>
                  </div>
                  <select
                    aria-label="Auto-link match mode"
                    value={autoLinkMatchMode}
                    onChange={(e) =>
                      setAutoLinkMatchMode(e.target.value as "all" | "any")
                    }
                    className="bg-eso-navy border border-eso-charcoal-light text-eso-light text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-eso-gold"
                  >
                    <option value="all">Match ALL tags</option>
                    <option value="any">Match ANY tag</option>
                  </select>
                </div>

                <TagInput
                  tags={autoLinkTags}
                  onChange={setAutoLinkTags}
                  presets={[...CHARACTER_TAG_PRESETS]}
                  existingTags={existingRosterTags}
                  placeholder="Add character tags (e.g. role:tank, environment:pve)..."
                />

                {autoLinkTags.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <div className="text-[11px] text-eso-stone flex items-center justify-between">
                      <span>
                        Matching active characters ({autoLinkPreviewChars.length}
                        ):
                      </span>
                    </div>
                    {autoLinkPreviewChars.length === 0 ? (
                      <p className="text-[11px] text-eso-stone/70 italic">
                        No active characters match these tags yet.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {autoLinkPreviewChars.map((ch) => {
                          const manualTarget = getLinkedProfileId(ch.key);
                          const manualOther =
                            manualTarget && manualTarget !== targetProfile.id
                              ? profiles.find((p) => p.id === manualTarget)
                              : null;
                          const eff = effectiveLinks?.[ch.key];
                          const effOther =
                            eff &&
                            eff.profile_id &&
                            eff.profile_id !== targetProfile.id
                              ? profiles.find((p) => p.id === eff.profile_id)
                              : null;
                          return (
                            <span
                              key={ch.key}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-eso-navy border border-eso-charcoal-light text-[11px] text-eso-light"
                            >
                              <span>{ch.name}</span>
                              {manualOther ? (
                                <span
                                  className="text-[10px] text-amber-300"
                                  title={`Manually linked to ${manualOther.name} (manual overrides auto-link)`}
                                >
                                  (Manual: {manualOther.name})
                                </span>
                              ) : isCharChecked(ch.key) ? (
                                <span className="text-[10px] text-purple-300">
                                  (Manual)
                                </span>
                              ) : effOther ? (
                                <span className="text-[10px] text-amber-300">
                                  (Tie → {effOther.name})
                                </span>
                              ) : (
                                <span className="text-[10px] text-emerald-300">
                                  (Auto-linked)
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {characterGroups.length === 0 ? (
                <div className="text-center py-8 text-xs text-eso-stone space-y-2">
                  <p>
                    {charCounts.hidden > 0
                      ? `All ${charCounts.hidden} discovered character(s) are currently hidden.`
                      : "No characters found. Log into ESO or add custom characters in the Account Manager."}
                  </p>
                  {charCounts.hidden > 0 && !showHidden && (
                    <button
                      type="button"
                      onClick={() => setShowHidden(true)}
                      className="text-eso-gold hover:underline font-medium"
                    >
                      Show hidden characters
                    </button>
                  )}
                </div>
              ) : (
                characterGroups.map((group) => {
                  const activeGroupChars = group.chars.filter(
                    (c) => !hiddenCharKeys.has(c.key.toLowerCase()),
                  );
                  const allAccountCharsChecked =
                    activeGroupChars.length > 0 &&
                    activeGroupChars.every((c) => isCharChecked(c.key));

                  return (
                    <div
                      key={group.id}
                      className="border border-eso-charcoal rounded-xl overflow-hidden bg-eso-charcoal/30"
                    >
                      <div className="px-3.5 py-2 bg-eso-navy/60 border-b border-eso-charcoal/50 flex items-center justify-between text-xs font-semibold text-eso-light">
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          <span>{group.label}</span>
                          <span className="text-[10px] font-normal text-eso-stone">
                            ({activeGroupChars.length} active)
                          </span>
                        </div>
                        {activeGroupChars.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              toggleAllInAccount(
                                activeGroupChars,
                                !allAccountCharsChecked,
                              )
                            }
                            className="text-[11px] font-normal text-eso-gold hover:text-eso-gold-dim transition-colors px-1.5 py-0.5 rounded hover:bg-eso-gold/10"
                          >
                            {allAccountCharsChecked
                              ? "Deselect All"
                              : "Select All"}
                          </button>
                        )}
                      </div>

                      <div className="p-2 space-y-1">
                        {group.chars.map((char) => {
                          const isCharHidden = hiddenCharKeys.has(
                            char.key.toLowerCase(),
                          );
                          const isChecked =
                            !isCharHidden && isCharChecked(char.key);
                          const otherProfileId = getLinkedProfileId(char.key);
                          const otherProfile =
                            otherProfileId &&
                            otherProfileId !== targetProfile.id
                              ? profiles.find((p) => p.id === otherProfileId)
                              : null;
                          const isToggling = togglingKey === char.key;

                          return (
                            <label
                              key={char.key}
                              className={`flex items-center justify-between p-2 rounded-lg text-xs transition-colors ${
                                isCharHidden
                                  ? "bg-eso-charcoal/20 text-eso-stone/60 border border-transparent opacity-70"
                                  : isChecked
                                    ? "bg-eso-gold/15 text-eso-light border border-eso-gold/30 cursor-pointer"
                                    : "hover:bg-eso-charcoal/50 text-eso-stone border border-transparent cursor-pointer"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={isCharHidden}
                                  onChange={() => toggleCharacter(char.key)}
                                  className="w-4 h-4 rounded border-eso-charcoal bg-eso-navy text-eso-gold focus:ring-eso-gold accent-eso-gold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                />
                                <div className="flex items-center gap-2 truncate">
                                  <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  <span className="font-medium text-eso-light truncate">
                                    {char.name}
                                  </span>
                                  <span className="text-[10px] text-eso-stone px-1.5 py-0.5 rounded bg-eso-navy border border-eso-charcoal">
                                    {char.server}
                                  </span>
                                  {isCharHidden && (
                                    <span className="text-[10px] text-amber-400 font-medium">
                                      Hidden
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                {otherProfile && !isChecked && !isCharHidden && (
                                  <span className="text-[10px] text-amber-400/90 font-medium">
                                    (Linked to {otherProfile.name})
                                  </span>
                                )}
                                {!group.isAccountHidden && (
                                  <button
                                    type="button"
                                    disabled={isToggling}
                                    onClick={(e) =>
                                      handleToggleCharVisibility(
                                        e,
                                        char,
                                        isCharHidden,
                                      )
                                    }
                                    className={`p-1 rounded transition-colors ${
                                      isCharHidden
                                        ? "text-amber-400 hover:bg-amber-500/20"
                                        : "text-eso-stone hover:text-amber-300 hover:bg-eso-charcoal"
                                    }`}
                                    title={
                                      isCharHidden
                                        ? "Unhide / Enable character scope"
                                        : "Hide / Disable inactive character scope"
                                    }
                                    aria-label={
                                      isCharHidden
                                        ? `Unhide ${char.name}`
                                        : `Hide ${char.name}`
                                    }
                                  >
                                    {isToggling ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : isCharHidden ? (
                                      <Eye className="w-3.5 h-3.5" />
                                    ) : (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}

              {autoLinkTags.length > 0 && (
                <label className="flex items-start gap-2.5 text-xs text-eso-stone cursor-pointer select-none bg-eso-charcoal/30 p-3 rounded-lg border border-eso-charcoal-light/60">
                  <input
                    type="checkbox"
                    checked={applyAutoLinkedNow}
                    onChange={(e) => setApplyAutoLinkedNow(e.target.checked)}
                    className="mt-0.5 rounded border-eso-charcoal-light bg-eso-navy text-eso-gold focus:ring-eso-gold"
                  />
                  <span>
                    <strong className="text-eso-light block">
                      Apply profile to newly auto-linked characters on save
                    </strong>
                    Immediately syncs this profile&apos;s addons to newly
                    matched characters&apos; AddOnSettings.txt entries.
                  </span>
                </label>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
              <div className="text-xs text-eso-stone">
                <span>{selectedChars.size} character(s) selected</span>
                {charCounts.hidden > 0 && (
                  <span className="ml-1.5 text-eso-stone/70">
                    • {charCounts.active} active ({charCounts.hidden} hidden)
                  </span>
                )}
              </div>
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

      <AccountManagerModal
        isOpen={isAccountManagerOpen}
        onClose={() => setIsAccountManagerOpen(false)}
      />
    </>
  );
};
