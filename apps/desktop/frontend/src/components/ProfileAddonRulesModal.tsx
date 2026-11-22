import React, { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { profile } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { TagInput } from "./tags/TagInput";
import { TagPill } from "./tags/TagPill";
import {
  ADDON_TAG_PRESETS,
  computeAddonSourceTags,
  matchesTagRule,
  mergeEffectiveTags,
} from "./tags/tagUtils";
import { HelpButton } from "./help/HelpButton";

interface EditableRule {
  id: string;
  action: "enable" | "disable";
  match_mode: "all" | "any";
  tags: string[];
}

interface ProfileAddonRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetProfile: profile.Profile | null;
}

function getAddonFolderName(installedPath?: string): string {
  if (!installedPath) return "";
  return installedPath.split(/[\\/]/).pop() || "";
}

export const ProfileAddonRulesModal: React.FC<ProfileAddonRulesModalProps> = ({
  isOpen,
  onClose,
  targetProfile,
}) => {
  const installed = useAddonStore((s) => s.installed);
  const { setProfileAddonTagRules } = useProfileStore();

  const [rules, setRules] = useState<EditableRule[]>([]);
  const [syncNow, setSyncNow] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && targetProfile) {
      const existing = (targetProfile.addon_tag_rules || []).map((r, idx) => ({
        id: r.id || `rule-${idx + 1}`,
        action: (r.action === "disable" ? "disable" : "enable") as
          | "enable"
          | "disable",
        match_mode: (r.match_mode === "any" ? "any" : "all") as "all" | "any",
        tags: [...(r.tags || [])],
      }));
      setRules(existing);
      setSyncNow(false);
    }
  }, [isOpen, targetProfile]);

  const existingAddonTags = useMemo(() => {
    const all = new Set<string>();
    for (const addon of installed) {
      for (const t of addon.tags || []) all.add(t);
      const src =
        addon.source_tags && addon.source_tags.length > 0
          ? addon.source_tags
          : computeAddonSourceTags(
              addon.metadata?.category,
              addon.is_library,
              addon.metadata?.tags,
            );
      for (const t of src) all.add(t);
    }
    return Array.from(all).sort();
  }, [installed]);

  const previewMatches = useMemo(() => {
    const matched: Array<{
      folderName: string;
      name: string;
      action: "enable" | "disable";
      ruleTags: string[];
    }> = [];

    for (const addon of installed) {
      const folderName = getAddonFolderName(addon.installed_path);
      if (!folderName) continue;
      const effTags = mergeEffectiveTags(
        addon.tags,
        addon.source_tags,
        computeAddonSourceTags(
          addon.metadata?.category,
          addon.is_library,
          addon.metadata?.tags,
        ),
      );

      let lastMatch: {
        action: "enable" | "disable";
        tags: string[];
      } | null = null;
      for (const rule of rules) {
        if (rule.tags.length === 0) continue;
        if (matchesTagRule(effTags, rule.tags, rule.match_mode)) {
          lastMatch = { action: rule.action, tags: rule.tags };
        }
      }
      if (lastMatch) {
        matched.push({
          folderName,
          name: addon.metadata?.name || folderName,
          action: lastMatch.action,
          ruleTags: lastMatch.tags,
        });
      }
    }

    return matched;
  }, [installed, rules]);

  if (!targetProfile) return null;

  const handleAddRule = () => {
    setRules((prev) => [
      ...prev,
      {
        id: `rule-${Date.now()}-${prev.length + 1}`,
        action: "enable",
        match_mode: "all",
        tags: [],
      },
    ]);
  };

  const handleUpdateRule = (idx: number, patch: Partial<EditableRule>) => {
    setRules((prev) =>
      prev.map((rule, i) => (i === idx ? { ...rule, ...patch } : rule)),
    );
  };

  const handleRemoveRule = (idx: number) => {
    setRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleMoveRule = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= rules.length) return;
    setRules((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleSave = async () => {
    const nonEmpty = rules.filter((r) => r.tags.length > 0);
    setIsSaving(true);
    try {
      const payload = nonEmpty.map((r, i) =>
        profile.AddonTagRule.createFrom({
          id: r.id || `rule-${i + 1}`,
          action: r.action,
          match_mode: r.match_mode,
          tags: r.tags,
        }),
      );
      await setProfileAddonTagRules(targetProfile.id, payload, syncNow);
      toast.success(
        syncNow
          ? `Saved ${payload.length} rule${payload.length === 1 ? "" : "s"} and synced linked characters`
          : `Saved ${payload.length} addon tag rule${payload.length === 1 ? "" : "s"} for "${targetProfile.name}"`,
      );
      onClose();
    } catch (err: any) {
      toast.error(`Failed to save addon rules: ${err.message || err}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity" />

      <div className="fixed inset-0 z-10 overflow-y-auto p-4 flex items-center justify-center">
        <DialogPanel className="bg-eso-navy border border-eso-charcoal-light rounded-2xl w-full max-w-2xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 border-b border-eso-charcoal-light flex items-center justify-between bg-eso-charcoal/40 shrink-0">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-eso-gold" />
              <DialogTitle className="text-lg font-bold text-eso-light">
                Addon Tag Rules for "{targetProfile.name}"
              </DialogTitle>
              <HelpButton
                topicId="scopes-and-profiles#addon-tag-rules"
                title="Addon Tag Rules Guide"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Addon Tag Rules Modal"
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto min-h-0 p-6 space-y-5">
            <p className="text-sm text-eso-stone leading-relaxed">
              Automatically enable or disable installed addons that match user or
              source metadata tags when this profile is evaluated. Rules run in
              order from top to bottom after explicit addon overrides—later
              matching rules override earlier ones.
            </p>

            {rules.length === 0 ? (
              <div className="bg-eso-charcoal/40 border border-dashed border-eso-charcoal-light rounded-xl p-6 text-center space-y-2">
                <p className="text-sm text-eso-stone">
                  No addon tag rules configured for this profile yet.
                </p>
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-eso-gold/20 hover:bg-eso-gold/30 text-eso-gold border border-eso-gold/35 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add First Rule
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {rules.map((rule, idx) => (
                  <div
                    key={rule.id}
                    className="bg-eso-charcoal/50 border border-eso-charcoal-light rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono text-eso-stone px-1.5 py-0.5 bg-eso-navy rounded">
                          #{idx + 1}
                        </span>
                        <select
                          aria-label={`Rule ${idx + 1} action`}
                          value={rule.action}
                          onChange={(e) =>
                            handleUpdateRule(idx, {
                              action: e.target.value as "enable" | "disable",
                            })
                          }
                          className="bg-eso-navy border border-eso-charcoal-light text-eso-light text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-eso-gold"
                        >
                          <option value="enable">Enable matching addons</option>
                          <option value="disable">Disable matching addons</option>
                        </select>
                        <select
                          aria-label={`Rule ${idx + 1} match mode`}
                          value={rule.match_mode}
                          onChange={(e) =>
                            handleUpdateRule(idx, {
                              match_mode: e.target.value as "all" | "any",
                            })
                          }
                          className="bg-eso-navy border border-eso-charcoal-light text-eso-light text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-eso-gold"
                        >
                          <option value="all">Match ALL tags</option>
                          <option value="any">Match ANY tag</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveRule(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move rule ${idx + 1} up`}
                          className="p-1 text-eso-stone hover:text-eso-light disabled:opacity-30 rounded transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveRule(idx, 1)}
                          disabled={idx === rules.length - 1}
                          aria-label={`Move rule ${idx + 1} down`}
                          className="p-1 text-eso-stone hover:text-eso-light disabled:opacity-30 rounded transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRule(idx)}
                          aria-label={`Remove rule ${idx + 1}`}
                          className="p-1 text-red-400 hover:text-red-300 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <TagInput
                      tags={rule.tags}
                      onChange={(nextTags) =>
                        handleUpdateRule(idx, { tags: nextTags })
                      }
                      presets={[...ADDON_TAG_PRESETS]}
                      existingTags={existingAddonTags}
                      placeholder="Select or type tags (e.g. environment:pvp, essential)..."
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddRule}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light border border-eso-charcoal-light rounded-lg text-xs font-medium transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-eso-gold" />
                  Add Rule
                </button>
              </div>
            )}

            {/* Live Preview */}
            <div className="bg-eso-charcoal/30 border border-eso-charcoal-light rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-eso-light">
                  Live Rule Preview ({previewMatches.length} matched addon
                  {previewMatches.length === 1 ? "" : "s"})
                </span>
                <span className="text-eso-stone">
                  Evaluates user + source metadata tags
                </span>
              </div>
              {previewMatches.length === 0 ? (
                <p className="text-xs text-eso-stone">
                  No installed addons currently match the active rules.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {previewMatches.map((m) => (
                    <div
                      key={m.folderName}
                      className="flex items-center justify-between gap-2 text-xs bg-eso-navy/50 px-2.5 py-1.5 rounded-lg border border-eso-charcoal-light/60"
                    >
                      <span className="text-eso-light truncate" title={m.name}>
                        {m.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.ruleTags.map((t) => (
                          <TagPill key={t} tag={t} size="xs" />
                        ))}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            m.action === "enable"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {m.action}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-xs text-eso-stone cursor-pointer select-none bg-eso-charcoal/30 p-3 rounded-lg border border-eso-charcoal-light/60">
              <input
                type="checkbox"
                checked={syncNow}
                onChange={(e) => setSyncNow(e.target.checked)}
                className="mt-0.5 rounded border-eso-charcoal-light bg-eso-navy text-eso-gold focus:ring-eso-gold"
              />
              <span>
                <strong className="text-eso-light block">
                  Sync updated rules to all linked characters now
                </strong>
                Writes AddOnSettings.txt immediately for all manual and
                auto-linked characters using this profile. Leave unchecked to
                keep character files untouched until you apply or sync manually.
              </span>
            </label>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-eso-charcoal-light bg-eso-charcoal/40 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-sm font-medium text-eso-stone hover:text-eso-light transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2 bg-eso-gold hover:bg-yellow-500 text-eso-navy font-bold rounded-lg transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save Rules</span>
                </>
              )}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
