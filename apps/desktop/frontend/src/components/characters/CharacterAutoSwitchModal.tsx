import React, { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import {
  SlidersHorizontal,
  X,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Layers,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCharacterStore } from "../../stores/characterStore";
import { useProfileStore } from "../../stores/profileStore";
import { HelpButton } from "../help/HelpButton";
import { TagInput } from "../tags/TagInput";
import { CHARACTER_TAG_PRESETS, sortTags } from "../tags/tagUtils";

interface CharacterAutoSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ProfileRuleDraft {
  tags: string[];
  matchMode: "all" | "any";
}

export const CharacterAutoSwitchModal: React.FC<CharacterAutoSwitchModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();
  const { characters, autoSwitchConfig, saveAutoSwitchConfig } =
    useCharacterStore();
  const { profiles, fetchProfiles, setProfileAutoLinkTags } = useProfileStore();

  const [enabled, setEnabled] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, ProfileRuleDraft>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const rosterTags = useMemo(() => {
    const set = new Set<string>();
    characters.forEach((c) => (c.tags || []).forEach((tag) => set.add(tag)));
    return sortTags(Array.from(set));
  }, [characters]);

  useEffect(() => {
    if (isOpen) {
      setEnabled(Boolean(autoSwitchConfig?.enabled));
      setSaveError(null);
      fetchProfiles();
    }
  }, [isOpen, autoSwitchConfig, fetchProfiles]);

  useEffect(() => {
    if (!isOpen) return;
    const next: Record<string, ProfileRuleDraft> = {};
    profiles.forEach((p) => {
      next[p.id] = {
        tags: [...(p.auto_link_tags || [])],
        matchMode: p.auto_link_match_mode === "any" ? "any" : "all",
      };
    });
    setDrafts(next);
  }, [isOpen, profiles]);

  const handleDraftChange = (
    profileId: string,
    patch: Partial<ProfileRuleDraft>,
  ) => {
    setDrafts((prev) => {
      const current = prev[profileId] || { tags: [], matchMode: "all" };
      return {
        ...prev,
        [profileId]: { ...current, ...patch },
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await saveAutoSwitchConfig({
        enabled,
        mappings: {},
        migrated_to_profile_tags: true,
      });

      for (const p of profiles) {
        const draft = drafts[p.id];
        if (!draft) continue;
        const origTags = (p.auto_link_tags || []).join(",");
        const nextTags = draft.tags.join(",");
        const origMode = p.auto_link_match_mode === "any" ? "any" : "all";
        if (origTags !== nextTags || origMode !== draft.matchMode) {
          await setProfileAutoLinkTags(
            p.id,
            draft.tags,
            draft.matchMode,
            false,
          );
        }
      }

      onClose();
    } catch (err: any) {
      setSaveError(
        err?.message ||
          String(err) ||
          t("characters.autoSwitch.saveError", {
            defaultValue: "Failed to save auto-switch settings",
          }),
      );
    } finally {
      setSaving(false);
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
          className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          <div className="p-5 border-b border-eso-charcoal flex justify-between items-start gap-3 bg-eso-charcoal/20 shrink-0">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-eso-gold/10 border border-eso-gold/30 rounded-xl text-eso-gold">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-lg font-bold text-eso-light font-display">
                    {t("characters.autoSwitch.title", {
                      defaultValue: "Automatic Profile Switching",
                    })}
                  </DialogTitle>
                  <HelpButton topicId="characters#roles-environments-and-auto-switch" />
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  {t("characters.autoSwitch.subtitle", {
                    defaultValue:
                      "Automatically apply a character's tag-linked addon profile whenever their tags change.",
                  })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal transition-colors outline-none cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="p-5 space-y-5 overflow-y-auto flex-1 min-h-0">
              {saveError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}

              {/* Off-by-default toggle */}
              <div className="p-4 rounded-xl bg-eso-charcoal/50 border border-eso-charcoal flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="autoswitch-enabled-toggle"
                    className="text-sm font-semibold text-eso-light flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-eso-gold" />
                    <span>
                      {t("characters.autoSwitch.enableLabel", {
                        defaultValue: "Enable Automatic Profile Switching",
                      })}
                    </span>
                  </label>
                  <p className="text-xs text-eso-stone">
                    {t("characters.autoSwitch.enableDesc", {
                      defaultValue:
                        "Off by default. When enabled, updating a character's tags applies their highest-priority tag-linked profile strictly to that character's scope, without modifying manually pinned characters.",
                    })}
                  </p>
                </div>
                <input
                  id="autoswitch-enabled-toggle"
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-eso-charcoal bg-eso-navy text-eso-gold focus:ring-eso-gold cursor-pointer"
                />
              </div>

              <p className="text-xs text-eso-stone bg-eso-charcoal/30 border border-eso-charcoal/80 rounded-lg px-3 py-2">
                {t("characters.autoSwitch.precedenceNote", {
                  defaultValue:
                    "Precedence: Manual profile link > Most matched tags > Match ALL over Match ANY. Removing all tags never alters AddOnSettings.txt.",
                })}
              </p>

              {profiles.length === 0 ? (
                <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/35 text-xs text-amber-200">
                  {t("characters.autoSwitch.noProfilesHint", {
                    defaultValue:
                      "No saved addon profiles found yet. Create profiles in Addon Profiles first to assign character auto-link tags.",
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                    {t("characters.autoSwitch.profileRulesTitle", {
                      defaultValue: "Profile Tag Auto-Link Rules",
                    })}
                  </h3>
                  <div className="space-y-2.5">
                    {profiles.map((prof) => {
                      const draft = drafts[prof.id] || {
                        tags: prof.auto_link_tags || [],
                        matchMode:
                          prof.auto_link_match_mode === "any" ? "any" : "all",
                      };
                      return (
                        <div
                          key={prof.id}
                          className="p-3 rounded-xl bg-eso-charcoal/40 border border-eso-charcoal space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-eso-light">
                              <Layers className="w-3.5 h-3.5 text-eso-gold" />
                              {prof.name}
                            </span>
                            <div className="inline-flex rounded-lg bg-eso-navy border border-eso-charcoal p-0.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() =>
                                  handleDraftChange(prof.id, {
                                    matchMode: "all",
                                  })
                                }
                                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                                  draft.matchMode === "all"
                                    ? "bg-eso-gold text-eso-navy"
                                    : "text-eso-stone hover:text-eso-light"
                                }`}
                              >
                                Match ALL
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDraftChange(prof.id, {
                                    matchMode: "any",
                                  })
                                }
                                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                                  draft.matchMode === "any"
                                    ? "bg-eso-gold text-eso-navy"
                                    : "text-eso-stone hover:text-eso-light"
                                }`}
                              >
                                Match ANY
                              </button>
                            </div>
                          </div>
                          <TagInput
                            tags={draft.tags}
                            onChange={(nextTags) =>
                              handleDraftChange(prof.id, { tags: nextTags })
                            }
                            presets={CHARACTER_TAG_PRESETS}
                            existingTags={rosterTags}
                            compact
                            ariaLabel={`Auto-link tags for ${prof.name}`}
                            placeholder={t(
                              "characters.autoSwitch.rulePlaceholder",
                              {
                                defaultValue:
                                  "Assign character tags to auto-link (e.g. role:tank, environment:pve)...",
                              },
                            )}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-eso-charcoal bg-eso-charcoal/20 flex justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light text-xs font-semibold transition-colors cursor-pointer"
              >
                {t("common.cancel", { defaultValue: "Cancel" })}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-eso-gold hover:bg-yellow-500 text-eso-navy text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {saving
                    ? t("common.saving", { defaultValue: "Saving..." })
                    : t("characters.autoSwitch.saveButton", {
                        defaultValue: "Save Settings",
                      })}
                </span>
              </button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
