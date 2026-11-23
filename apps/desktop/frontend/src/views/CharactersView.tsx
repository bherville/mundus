import React, { useEffect, useMemo, useState } from "react";
import {
  UserRound,
  Search,
  RefreshCw,
  Download,
  Camera,
  Sparkles,
  Shield,
  BarChart3,
  Palette,
  LayoutGrid,
  Info,
  Clock,
  MapPin,
  Users,
  SlidersHorizontal,
  Link2,
  Tag,
  Pencil,
  Plus,
  Check,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useCharacterStore } from "../stores/characterStore";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { useSettingsStore } from "../stores/settingsStore";
import { CharacterCard } from "../components/characters/CharacterCard";
import { CharacterPortrait } from "../components/characters/CharacterPortrait";
import { ActiveMountPetStrip } from "../components/characters/ActiveMountPetStrip";
import { PaperDoll } from "../components/characters/PaperDoll";
import { StatsPanel } from "../components/characters/StatsPanel";
import { AppearancePanel } from "../components/characters/AppearancePanel";
import { CompanionsPanel } from "../components/characters/CompanionsPanel";
import { PortraitPickerModal } from "../components/characters/PortraitPickerModal";
import { CharacterAutoSwitchModal } from "../components/characters/CharacterAutoSwitchModal";
import { TagInput } from "../components/tags/TagInput";
import { TagPill } from "../components/tags/TagPill";
import {
  CHARACTER_TAG_PRESETS,
  normalizeTagsList,
  sortTags,
} from "../components/tags/tagUtils";
import { HelpButton } from "../components/help/HelpButton";
import { EmptyState, ErrorBox, LoadingView } from "../components/UIComponents";
import { EventsOn, EventsOff } from "../../wailsjs/runtime/runtime";

type DetailTab = "overview" | "gear" | "stats" | "appearance" | "companions";

export const CharactersView: React.FC = () => {
  const { t } = useTranslation();
  const {
    characters,
    status,
    selectedKey,
    autoSwitchConfig,
    tagFilter,
    loading,
    error,
    refreshAll,
    selectCharacter,
    setTagFilter,
    setCharacterTags,
  } = useCharacterStore();
  const { installAddon } = useAddonStore();
  const { effectiveLinks, fetchProfileLinks } = useProfileStore();
  const { config, updateConfig } = useSettingsStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [autoSwitchOpen, setAutoSwitchOpen] = useState(false);
  const [installingAdvisor, setInstallingAdvisor] = useState(false);
  const [savingMountPetPref, setSavingMountPetPref] = useState(false);
  const [isEditingTags, setIsEditingTags] = useState(false);

  useEffect(() => {
    refreshAll();
    fetchProfileLinks();
    try {
      EventsOn("character-portrait-updated", () => {
        useCharacterStore.getState().fetchCharacters();
      });
      EventsOn("characters-data-updated", () => {
        useCharacterStore.getState().refreshAll();
      });
    } catch {
      // Running outside Wails runtime (e.g. unit tests)
    }
    return () => {
      try {
        EventsOff("character-portrait-updated");
        EventsOff("characters-data-updated");
      } catch {
        // Ignore in non-Wails environment
      }
    };
  }, [refreshAll, fetchProfileLinks]);

  const accounts = useMemo(() => {
    const set = new Set<string>();
    characters.forEach((c) => {
      if (c.account_name) set.add(c.account_name);
    });
    return Array.from(set).sort();
  }, [characters]);

  const allRosterTags = useMemo(() => {
    const set = new Set<string>();
    characters.forEach((c) => {
      (c.tags || []).forEach((tag) => set.add(tag));
    });
    return sortTags(Array.from(set));
  }, [characters]);

  const filteredCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return characters.filter((c) => {
      if (accountFilter !== "all" && c.account_name !== accountFilter) {
        return false;
      }
      const charTags = c.tags || [];
      if (tagFilter === "untagged") {
        if (charTags.length > 0) return false;
      } else if (tagFilter !== "all" && !charTags.includes(tagFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.class?.name || "").toLowerCase().includes(q) ||
        (c.race?.name || "").toLowerCase().includes(q) ||
        (c.account_name || "").toLowerCase().includes(q) ||
        (c.server || "").toLowerCase().includes(q) ||
        charTags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [characters, searchQuery, accountFilter, tagFilter]);

  const selectedCharacter = useMemo(() => {
    if (filteredCharacters.length === 0) return null;
    return (
      filteredCharacters.find((c) => c.key === selectedKey) ||
      filteredCharacters[0]
    );
  }, [filteredCharacters, selectedKey]);

  useEffect(() => {
    setIsEditingTags(false);
  }, [selectedCharacter?.key]);

  const selectedCharacterTags = useMemo(
    () => normalizeTagsList(selectedCharacter?.tags || []),
    [selectedCharacter?.tags],
  );

  const selectedEffectiveLink = useMemo(() => {
    if (!selectedCharacter) return null;
    if (effectiveLinks[selectedCharacter.key]) {
      return effectiveLinks[selectedCharacter.key];
    }
    const lower = selectedCharacter.key.toLowerCase();
    for (const [k, v] of Object.entries(effectiveLinks)) {
      if (k.toLowerCase() === lower) return v;
    }
    return null;
  }, [effectiveLinks, selectedCharacter]);

  const selectedCompanionOwnedCount = useMemo(() => {
    const comps = selectedCharacter?.companions;
    if (!comps) return 0;
    if (comps.roster && comps.roster.length > 0) {
      return comps.roster.filter((c) => c.unlocked).length;
    }
    return comps.unlocked_count || 0;
  }, [selectedCharacter]);

  const selectedCompanionTotalCount =
    selectedCharacter?.companions?.total_count ??
    selectedCharacter?.companions?.roster?.length ??
    0;

  const selectedCompanionsScanned = Boolean(
    selectedCharacter?.companions?.scanned || selectedCompanionOwnedCount > 0,
  );

  const isMountPetHidden = useMemo(() => {
    if (!selectedCharacter) return false;
    const keyLower = selectedCharacter.key.toLowerCase();
    return (config?.hidden_mount_pet_characters || []).some(
      (k) => k.toLowerCase() === keyLower,
    );
  }, [config?.hidden_mount_pet_characters, selectedCharacter]);

  const handleToggleMountPetVisibility = async () => {
    if (!selectedCharacter || savingMountPetPref) return;
    setSavingMountPetPref(true);
    try {
      const keyLower = selectedCharacter.key.toLowerCase();
      const current = config?.hidden_mount_pet_characters || [];
      const exists = current.some((k) => k.toLowerCase() === keyLower);
      const nextKeys = exists
        ? current.filter((k) => k.toLowerCase() !== keyLower)
        : [...current, selectedCharacter.key];
      await updateConfig({ hidden_mount_pet_characters: nextKeys });
    } catch (err: any) {
      toast.error(
        `${t("characters.mountPet.saveError", {
          defaultValue: "Failed to update mount and pet visibility",
        })}: ${err?.message || String(err)}`,
      );
    } finally {
      setSavingMountPetPref(false);
    }
  };

  const handleInstallAdvisor = async () => {
    setInstallingAdvisor(true);
    try {
      await installAddon("mundus:mundus-advisor");
      toast.success(
        "Mundus Advisor installed! Log into ESO and reload UI to scan your characters.",
      );
      await refreshAll();
    } catch (err: any) {
      toast.error(
        `Failed to install Mundus Advisor: ${err?.message || String(err)}`,
      );
    } finally {
      setInstallingAdvisor(false);
    }
  };

  if (loading && characters.length === 0) {
    return <LoadingView message="Loading character showcase..." />;
  }

  const captureModeLabel =
    status?.capture?.addon_capture_mode &&
    status.capture.addon_capture_mode !== "unknown"
      ? status.capture.addon_capture_mode
      : "hotkey";

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <UserRound className="w-7 h-7 text-eso-gold" />
            <h1 className="text-3xl font-display text-eso-gold tracking-wide">
              Characters
            </h1>
            <HelpButton topicId="characters#overview" />
          </div>
          <p className="text-sm text-eso-stone mt-1">
            Inspect your Elder Scrolls Online roster, combat stats, equipped
            gear, cosmetics, and portraits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {status?.characters_module_detected && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal/70 border border-eso-charcoal text-xs text-eso-stone">
              <Camera className="w-3.5 h-3.5 text-eso-gold" />
              <span>Capture:</span>
              <strong className="text-eso-light uppercase">
                {captureModeLabel}
              </strong>
            </span>
          )}
          <button
            type="button"
            onClick={() => setAutoSwitchOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light text-sm font-medium border border-eso-charcoal transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-eso-gold" />
            <span>
              {t("characters.autoSwitch.button", {
                defaultValue: "Auto-Switch",
              })}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                autoSwitchConfig?.enabled
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                  : "bg-eso-navy text-eso-stone border border-eso-charcoal"
              }`}
            >
              {autoSwitchConfig?.enabled
                ? t("characters.autoSwitch.statusOn", { defaultValue: "On" })
                : t("characters.autoSwitch.statusOff", { defaultValue: "Off" })}
            </span>
          </button>
          <button
            type="button"
            onClick={() => refreshAll()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-eso-charcoal hover:bg-eso-charcoal/80 text-eso-light text-sm font-medium border border-eso-charcoal transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && <ErrorBox error={error} />}

      {status && !status.advisor_installed && (
        <div className="p-5 rounded-xl bg-eso-navy/80 border border-eso-gold/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-eso-gold shrink-0 mt-0.5" />
            <div>
              <h2 className="font-semibold text-eso-light">
                Install Mundus Advisor for full character showcase data
              </h2>
              <p className="text-xs text-eso-stone mt-1">
                ESO does not write stats, gear, or cosmetics to disk without an
                addon. Install Mundus Advisor and enable its Characters module
                to populate full character sheets and portrait captures.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstallAdvisor}
            disabled={installingAdvisor}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-eso-gold text-eso-navy font-bold text-sm hover:bg-yellow-500 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {installingAdvisor ? "Installing..." : "Install Mundus Advisor"}
            </span>
          </button>
        </div>
      )}

      {status &&
        status.advisor_installed &&
        !status.characters_module_detected && (
          <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-500/35 flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-100/90 space-y-1">
              <p className="font-semibold text-amber-200">
                Waiting for Characters module scan
              </p>
              <p>
                Mundus Advisor is installed, but no Characters module snapshot
                was found in <code className="text-amber-200">MundusAdvisor.lua</code>{" "}
                yet. Update Mundus Advisor if needed, then log into a character
                to record their stats, equipped gear, and appearance.
              </p>
            </div>
          </div>
        )}

      {characters.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title="No characters discovered yet"
          message="Verify your ESO Live/PTS AddOns directory in Settings -> Directories, or log into ESO with Mundus Advisor installed."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left roster rail */}
          <div className="xl:col-span-4 space-y-3">
            <div className="flex flex-col sm:flex-row xl:flex-col gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-eso-stone absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search characters, class, race, tags..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-eso-navy border border-eso-charcoal text-sm text-eso-light placeholder:text-eso-stone focus:outline-none focus:border-eso-gold"
                />
              </div>

              {accounts.length > 1 && (
                <select
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  aria-label="Filter by ESO account"
                  className="px-3 py-2 rounded-lg bg-eso-navy border border-eso-charcoal text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                >
                  <option value="all">All Accounts ({characters.length})</option>
                  {accounts.map((acc) => (
                    <option key={acc} value={acc}>
                      {acc}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label={t("characters.filters.tagAria", {
                  defaultValue: "Filter by character tag",
                })}
                className="px-2.5 py-2 rounded-lg bg-eso-navy border border-eso-charcoal text-xs text-eso-light focus:outline-none focus:border-eso-gold"
              >
                <option value="all">
                  {t("characters.filters.allTags", {
                    defaultValue: "All Tags",
                  })}
                </option>
                <option value="untagged">
                  {t("characters.filters.untagged", {
                    defaultValue: "Untagged",
                  })}
                </option>
                {allRosterTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
              {filteredCharacters.length === 0 ? (
                <div className="p-4 rounded-xl border border-eso-charcoal text-center text-xs text-eso-stone space-y-2">
                  <p>
                    {searchQuery.trim()
                      ? `No characters match "${searchQuery}".`
                      : t("characters.filters.noMatches", {
                          defaultValue:
                            "No characters match the active filters.",
                        })}
                  </p>
                  {(tagFilter !== "all" ||
                    accountFilter !== "all" ||
                    searchQuery.trim() !== "") && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setAccountFilter("all");
                        setTagFilter("all");
                      }}
                      className="text-eso-gold hover:underline font-medium cursor-pointer"
                    >
                      {t("characters.filters.clearFilters", {
                        defaultValue: "Clear filters",
                      })}
                    </button>
                  )}
                </div>
              ) : (
                filteredCharacters.map((char) => (
                  <CharacterCard
                    key={char.key}
                    character={char}
                    selected={selectedCharacter?.key === char.key}
                    onSelect={() => selectCharacter(char.key)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right detail showcase */}
          <div className="xl:col-span-8">
            {selectedCharacter && (
              <div className="rounded-2xl bg-eso-navy/75 border border-eso-charcoal overflow-hidden shadow-xl">
                {/* Hero banner */}
                <div className="p-6 bg-gradient-to-br from-eso-navy via-eso-navy to-eso-charcoal/70 border-b border-eso-charcoal flex flex-col md:flex-row items-center md:items-start gap-6">
                  <CharacterPortrait
                    character={selectedCharacter}
                    size="hero"
                    showSourceBadge
                    onEditClick={() => setPickerOpen(true)}
                  />

                  <div className="flex-1 min-w-0 text-center md:text-left space-y-3">
                    <div>
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                        <h2 className="text-2xl sm:text-3xl font-display text-eso-gold">
                          {selectedCharacter.name}
                        </h2>
                        {selectedCharacter.level > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-eso-gold/15 text-eso-gold border border-eso-gold/30">
                            {selectedCharacter.level >= 50 &&
                            selectedCharacter.champion_points > 0
                              ? `Lv ${selectedCharacter.level} · CP ${selectedCharacter.champion_points}`
                              : `Level ${selectedCharacter.level}`}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-eso-light/90 mt-1">
                        {[
                          selectedCharacter.race?.name,
                          selectedCharacter.gender
                            ? selectedCharacter.gender[0].toUpperCase() +
                              selectedCharacter.gender.slice(1)
                            : "",
                          selectedCharacter.class?.name,
                          selectedCharacter.alliance?.name,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Character details pending in-game scan"}
                      </p>
                    </div>

                    <ActiveMountPetStrip
                      character={selectedCharacter}
                      hidden={isMountPetHidden}
                      onToggleHidden={handleToggleMountPetVisibility}
                      saving={savingMountPetPref}
                    />

                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-xs text-eso-stone">
                      {selectedCharacter.account_name && (
                        <span>
                          Account:{" "}
                          <strong className="text-eso-light">
                            {selectedCharacter.account_name}
                          </strong>
                        </span>
                      )}
                      {selectedCharacter.server && (
                        <span>
                          Server:{" "}
                          <strong className="text-eso-light">
                            {selectedCharacter.server}
                          </strong>
                        </span>
                      )}
                      {selectedCharacter.zone &&
                        !/^\d+$/.test(selectedCharacter.zone) && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-eso-gold-dim" />
                            <span>{selectedCharacter.zone}</span>
                          </span>
                        )}
                      {selectedCharacter.scanned_at && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-eso-gold-dim" />
                          <span>
                            Scanned{" "}
                            {formatDistanceToNow(
                              new Date(selectedCharacter.scanned_at),
                              { addSuffix: true },
                            )}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Tags directly inside the Character Details metadata header alongside CP/level, race, and class */}
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-0.5">
                      {isEditingTags ? (
                        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px] max-w-xl">
                          <TagInput
                            tags={selectedCharacterTags}
                            onChange={async (nextTags) => {
                              await setCharacterTags(
                                selectedCharacter.key,
                                nextTags,
                              );
                            }}
                            presets={CHARACTER_TAG_PRESETS}
                            existingTags={allRosterTags}
                            compact
                            autoFocus
                            ariaLabel={t("characters.tags.ariaLabel", {
                              defaultValue: "Character Tags",
                            })}
                            placeholder={t("characters.tags.placeholder", {
                              defaultValue:
                                "Add tag (role:tank, environment:pve)...",
                            })}
                            className="flex-1 min-w-[220px] text-left"
                          />
                          <button
                            type="button"
                            onClick={() => setIsEditingTags(false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-eso-charcoal hover:bg-eso-gold hover:text-eso-navy text-eso-light text-xs font-semibold border border-eso-charcoal transition-colors cursor-pointer shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {t("characters.tags.done", {
                                defaultValue: "Done",
                              })}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div
                          data-testid="character-tag-cloud"
                          className="flex flex-wrap items-center justify-center md:justify-start gap-1.5"
                        >
                          <Tag className="w-3.5 h-3.5 text-eso-gold-dim shrink-0" />
                          {selectedCharacterTags.map((tag) => (
                            <TagPill key={tag} tag={tag} size="sm" />
                          ))}
                          <button
                            type="button"
                            onClick={() => setIsEditingTags(true)}
                            aria-label={
                              selectedCharacterTags.length > 0
                                ? t("characters.tags.editAriaLabel", {
                                    defaultValue: "Edit character tags",
                                  })
                                : t("characters.tags.addAriaLabel", {
                                    defaultValue: "Add character tags",
                                  })
                            }
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium text-eso-gold/90 hover:text-eso-gold hover:underline transition-colors cursor-pointer"
                          >
                            {selectedCharacterTags.length > 0 ? (
                              <>
                                <Pencil className="w-3 h-3" />
                                <span>
                                  {t("characters.tags.edit", {
                                    defaultValue: "Edit",
                                  })}
                                </span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>
                                  {t("characters.tags.addTags", {
                                    defaultValue: "Add tags",
                                  })}
                                </span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                      <HelpButton topicId="characters#roles-environments-and-auto-switch" />
                      {selectedEffectiveLink && (
                        <span
                          title={
                            selectedEffectiveLink.source === "tag"
                              ? t("characters.tags.autoLinkedTooltip", {
                                  defaultValue:
                                    "Automatically linked via tags: {{tags}}",
                                  tags: (
                                    selectedEffectiveLink.matched_tags || []
                                  ).join(", "),
                                })
                              : t("characters.tags.manualLinkedTooltip", {
                                  defaultValue: "Manually linked to this profile",
                                })
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                            selectedEffectiveLink.source === "tag"
                              ? "bg-sky-500/10 text-sky-300 border-sky-500/30"
                              : "bg-eso-gold/10 text-eso-gold border-eso-gold/30"
                          }`}
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {selectedEffectiveLink.profile_name ||
                              selectedEffectiveLink.profile_id}
                          </span>
                          <span className="text-[10px] opacity-80">
                            (
                            {selectedEffectiveLink.source === "tag"
                              ? t("characters.tags.autoLinkedLabel", {
                                  defaultValue: "Auto-linked via tags",
                                })
                              : t("characters.tags.manualLinkedLabel", {
                                  defaultValue: "Manually linked",
                                })}
                            )
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setPickerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-charcoal hover:bg-eso-gold hover:text-eso-navy text-eso-light text-xs font-semibold border border-eso-charcoal transition-colors cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Change Portrait</span>
                      </button>

                      {selectedCharacter.companions?.active_name && (
                        <button
                          type="button"
                          onClick={() => setActiveTab("companions")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-eso-gold/15 hover:bg-eso-gold/25 text-eso-gold text-xs font-semibold border border-eso-gold/35 transition-colors cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>
                            Active Companion:{" "}
                            {selectedCharacter.companions.active_name}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sub-tabs */}
                <div className="px-6 pt-3 border-b border-eso-charcoal flex flex-wrap gap-1 bg-eso-navy/40">
                  {(
                    [
                      { id: "overview", label: "Overview", Icon: LayoutGrid },
                      {
                        id: "gear",
                        label: `Gear (${selectedCharacter.equipment?.length || 0})`,
                        Icon: Shield,
                      },
                      { id: "stats", label: "Stats & Attributes", Icon: BarChart3 },
                      { id: "appearance", label: "Appearance", Icon: Palette },
                      {
                        id: "companions",
                        label:
                          selectedCompanionsScanned &&
                          selectedCompanionTotalCount > 0
                            ? `Companions (${selectedCompanionOwnedCount}/${selectedCompanionTotalCount})`
                            : "Companions",
                        Icon: Users,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                        activeTab === tab.id
                          ? "border-eso-gold text-eso-gold"
                          : "border-transparent text-eso-stone hover:text-eso-light"
                      }`}
                    >
                      <tab.Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* Tab body */}
                <div className="p-6">
                  {activeTab === "overview" && (
                    <div className="space-y-6">
                      <StatsPanel character={selectedCharacter} />
                      {(selectedCharacter.companions?.active_name ||
                        selectedCompanionsScanned) && (
                        <div className="p-4 rounded-xl bg-eso-charcoal/40 border border-eso-charcoal flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-eso-gold/15 text-eso-gold">
                              <Users className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-eso-stone">
                                Companion Status
                              </div>
                              <div className="text-sm font-semibold text-eso-light">
                                {selectedCharacter.companions?.active_name ? (
                                  <>
                                    Active:{" "}
                                    <span className="text-eso-gold">
                                      {selectedCharacter.companions.active_name}
                                    </span>
                                  </>
                                ) : (
                                  "No companion active at last scan"
                                )}
                                {selectedCompanionsScanned &&
                                selectedCompanionTotalCount > 0 ? (
                                  <span className="text-xs font-normal text-eso-stone ml-2">
                                    ({selectedCompanionOwnedCount} /{" "}
                                    {selectedCompanionTotalCount} owned)
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab("companions")}
                            className="text-xs text-eso-gold hover:underline cursor-pointer"
                          >
                            View companions &amp; gear &rarr;
                          </button>
                        </div>
                      )}
                      {selectedCharacter.equipment &&
                        selectedCharacter.equipment.length > 0 && (
                          <div className="space-y-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
                              Equipped Highlights
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {selectedCharacter.equipment
                                .slice(0, 6)
                                .map((item) => (
                                  <div
                                    key={`${item.slot}-${item.name}`}
                                    className="p-2.5 rounded-lg bg-eso-charcoal/40 border border-eso-charcoal flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[10px] uppercase tracking-wider text-eso-stone">
                                        {item.slot_name}
                                      </div>
                                      <div className="text-xs font-semibold text-eso-light truncate">
                                        {item.name}
                                      </div>
                                    </div>
                                    {item.set_name && (
                                      <span className="text-[11px] text-eso-gold shrink-0">
                                        {item.set_name}
                                      </span>
                                    )}
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {activeTab === "gear" && (
                    <PaperDoll character={selectedCharacter} />
                  )}

                  {activeTab === "stats" && (
                    <StatsPanel character={selectedCharacter} />
                  )}

                  {activeTab === "appearance" && (
                    <AppearancePanel character={selectedCharacter} />
                  )}

                  {activeTab === "companions" && (
                    <CompanionsPanel character={selectedCharacter} />
                  )}
                </div>

                {selectedCharacter.data_level !== "full" && (
                  <div className="px-6 py-3 bg-eso-charcoal/35 border-t border-eso-charcoal text-xs text-eso-stone flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-eso-gold shrink-0" />
                    <span>
                      Showing{" "}
                      <strong>
                        {selectedCharacter.data_level === "basic"
                          ? "basic inventory"
                          : "scope-only"}
                      </strong>{" "}
                      data. Log into{" "}
                      <strong className="text-eso-light">
                        {selectedCharacter.name}
                      </strong>{" "}
                      in ESO with Mundus Advisor&apos;s Characters module to
                      unlock full stats, gear, and cosmetics.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedCharacter && (
        <PortraitPickerModal
          character={selectedCharacter}
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
        />
      )}

      <CharacterAutoSwitchModal
        isOpen={autoSwitchOpen}
        onClose={() => setAutoSwitchOpen(false)}
      />
    </div>
  );
};
