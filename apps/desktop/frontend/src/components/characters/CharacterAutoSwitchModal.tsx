import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { SlidersHorizontal, X, ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCharacterStore } from "../../stores/characterStore";
import { useProfileStore } from "../../stores/profileStore";
import { HelpButton } from "../help/HelpButton";
import {
  AUTO_SWITCH_COMBO_KEYS,
  AUTO_SWITCH_ENV_KEYS,
  AUTO_SWITCH_ROLE_KEYS,
} from "./characterTags";

interface CharacterAutoSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CharacterAutoSwitchModal: React.FC<CharacterAutoSwitchModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();
  const { autoSwitchConfig, saveAutoSwitchConfig } = useCharacterStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const [enabled, setEnabled] = useState(false);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEnabled(Boolean(autoSwitchConfig?.enabled));
      setMappings({ ...(autoSwitchConfig?.mappings || {}) });
      setSaveError(null);
      fetchProfiles();
    }
  }, [isOpen, autoSwitchConfig, fetchProfiles]);

  const handleMappingChange = (mappingKey: string, profileId: string) => {
    setMappings((prev) => {
      const next = { ...prev };
      if (!profileId) {
        delete next[mappingKey];
      } else {
        next[mappingKey] = profileId;
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await saveAutoSwitchConfig({
        enabled,
        mappings,
      });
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

  const renderMappingRow = (mappingKey: string, label: string) => (
    <div
      key={mappingKey}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal"
    >
      <label
        htmlFor={`autoswitch-map-${mappingKey}`}
        className="text-xs font-semibold text-eso-light"
      >
        {label}
      </label>
      <select
        id={`autoswitch-map-${mappingKey}`}
        aria-label={label}
        value={mappings[mappingKey] || ""}
        onChange={(e) => handleMappingChange(mappingKey, e.target.value)}
        className="sm:w-60 px-2.5 py-1.5 rounded-lg bg-eso-navy border border-eso-charcoal text-xs text-eso-light focus:outline-none focus:border-eso-gold"
      >
        <option value="">
          {t("characters.autoSwitch.noProfileOption", {
            defaultValue: "None (Do not auto-switch)",
          })}
        </option>
        {profiles.map((prof) => (
          <option key={prof.id} value={prof.id}>
            {prof.name}
          </option>
        ))}
      </select>
    </div>
  );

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
                      "Optionally apply saved addon profiles when a character's Role or Environment changes.",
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
                        "Off by default. When enabled, changing a character's Role or Environment applies the mapped saved profile strictly to that character's scope, leaving all other characters and unmapped selections untouched.",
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
                    "Precedence order: Role + Environment match > Role match > Environment match. Selecting None never modifies addons.",
                })}
              </p>

              {profiles.length === 0 && (
                <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/35 text-xs text-amber-200">
                  {t("characters.autoSwitch.noProfilesHint", {
                    defaultValue:
                      "No saved addon profiles found yet. Create profiles in Addon Profiles first to map them here.",
                  })}
                </div>
              )}

              {/* Role + Environment Combinations */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                  {t("characters.autoSwitch.comboSectionTitle", {
                    defaultValue:
                      "Role + Environment Combinations (Highest Priority)",
                  })}
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {AUTO_SWITCH_COMBO_KEYS.map((item) =>
                    renderMappingRow(
                      item.key,
                      `${t(item.roleKey, { defaultValue: item.roleFallback })} + ${t(item.envKey, { defaultValue: item.envFallback })}`,
                    ),
                  )}
                </div>
              </div>

              {/* Role Fallbacks */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                  {t("characters.autoSwitch.roleSectionTitle", {
                    defaultValue: "Role Fallbacks",
                  })}
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {AUTO_SWITCH_ROLE_KEYS.map((item) =>
                    renderMappingRow(
                      item.key,
                      t(item.labelKey, { defaultValue: item.fallback }),
                    ),
                  )}
                </div>
              </div>

              {/* Environment Fallbacks */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                  {t("characters.autoSwitch.envSectionTitle", {
                    defaultValue: "Environment Fallbacks",
                  })}
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {AUTO_SWITCH_ENV_KEYS.map((item) =>
                    renderMappingRow(
                      item.key,
                      t(item.labelKey, { defaultValue: item.fallback }),
                    ),
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-eso-charcoal flex justify-end gap-2 bg-eso-navy shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs text-eso-light bg-eso-charcoal hover:bg-eso-charcoal/80 rounded-lg transition-colors border border-eso-charcoal cursor-pointer"
              >
                {t("common.cancel", { defaultValue: "Cancel" })}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {saving
                    ? t("characters.autoSwitch.saving", {
                        defaultValue: "Saving...",
                      })
                    : t("characters.autoSwitch.save", {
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
