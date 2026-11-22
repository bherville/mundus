import React, { useEffect, useState } from "react";
import { useProfileStore } from "../stores/profileStore";
import { useAddonStore } from "../stores/addonStore";
import { profile } from "../../wailsjs/go/models";
import {
  Layers,
  Save,
  Play,
  Trash2,
  AlertTriangle,
  Loader2,
  Tag,
  UserCog,
  Link2,
  Copy,
  Edit2,
  Search,
  GitBranch,
  Sparkles,
} from "lucide-react";
import { format } from "date-fns";
import { ConfirmModal } from "../components/ConfirmModal";
import { AccountManagerModal } from "../components/AccountManagerModal";
import { HelpButton } from "../components/help/HelpButton";
import { AppContextMenu } from "../components/ContextMenu";
import { LinkCharactersModal } from "../components/LinkCharactersModal";
import { ProfileAddonRulesModal } from "../components/ProfileAddonRulesModal";
import { DuplicateProfileModal } from "../components/DuplicateProfileModal";
import { RenameProfileModal } from "../components/RenameProfileModal";
import { CreateSubProfileModal } from "../components/CreateSubProfileModal";
import { TagPill } from "../components/tags/TagPill";
import { toast } from "react-hot-toast";
import { ErrorBox, EmptyState, LoadingView } from "../components/UIComponents";
import {
  getCharacterCounts,
  getHiddenCharacterKeySet,
} from "../utils/scopeUtils";

export const ProfilesView: React.FC = () => {
  const {
    profiles,
    loading,
    error,
    fetchProfiles,
    saveProfile,
    applyProfile,
    deleteProfile,
  } = useProfileStore();
  const { scopes, fetchScopes } = useAddonStore();

  const [newProfileName, setNewProfileName] = useState("");
  const [saveScope, setSaveScope] = useState<string>("all");
  const [isSaving, setIsSaving] = useState(false);

  const [profileToDelete, setProfileToDelete] = useState<string | null>(null);
  const [profileToApply, setProfileToApply] = useState<string | null>(null);
  const [applyTargetScope, setApplyTargetScope] = useState<string>("all");
  const [applySyncCharacters, setApplySyncCharacters] = useState<boolean>(true);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [managingLinksProfile, setManagingLinksProfile] =
    useState<profile.Profile | null>(null);
  const [managingRulesProfile, setManagingRulesProfile] =
    useState<profile.Profile | null>(null);
  const [duplicatingProfile, setDuplicatingProfile] =
    useState<profile.Profile | null>(null);
  const [renamingProfile, setRenamingProfile] =
    useState<profile.Profile | null>(null);
  const [subProfileParent, setSubProfileParent] =
    useState<profile.Profile | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const sortedProfiles = React.useMemo(() => {
    const baseList = profiles.filter((p) => !p.parent_id);
    const result: profile.Profile[] = [];
    baseList.forEach((base) => {
      result.push(base);
      const subs = profiles.filter((sub) => sub.parent_id === base.id);
      result.push(...subs);
    });
    profiles.forEach((p) => {
      if (p.parent_id && !profiles.some((b) => b.id === p.parent_id)) {
        result.push(p);
      }
    });
    return result;
  }, [profiles]);

  const filteredProfiles = sortedProfiles.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    if (p.name.toLowerCase().includes(q)) return true;
    const parent = profiles.find((parent) => parent.id === p.parent_id);
    if (parent && parent.name.toLowerCase().includes(q)) return true;
    if ((p.linked_characters || []).some((k) => k.toLowerCase().includes(q)))
      return true;
    if (
      (p.auto_linked_characters || []).some((k) => k.toLowerCase().includes(q))
    )
      return true;
    if ((p.auto_link_tags || []).some((t) => t.toLowerCase().includes(q)))
      return true;
    return (p.addon_tag_rules || []).some((r) =>
      (r.tags || []).some((t) => t.toLowerCase().includes(q)),
    );
  });

  const visibleAccounts = (scopes?.accounts || []).filter((acc) => !acc.is_hidden);
  const visibleCharacters = (scopes?.characters || []).filter((char) => !char.is_hidden);
  const charCounts = React.useMemo(() => getCharacterCounts(scopes), [scopes]);
  const hiddenCharKeys = React.useMemo(
    () => getHiddenCharacterKeySet(scopes),
    [scopes],
  );

  useEffect(() => {
    fetchProfiles();
    fetchScopes();
  }, [fetchProfiles, fetchScopes]);

  const handleOpenApply = (id: string) => {
    const prof = profiles.find((p) => p.id === id);
    if (prof && prof.source_scope && prof.source_scope !== "all") {
      setApplyTargetScope(prof.source_scope);
    } else {
      setApplyTargetScope("all");
    }
    setApplySyncCharacters(true);
    setProfileToApply(id);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;

    setIsSaving(true);
    try {
      await saveProfile(newProfileName.trim(), saveScope);
      setNewProfileName("");
      toast.success("Profile saved successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleApply = async () => {
    if (!profileToApply) return;
    try {
      await applyProfile(profileToApply, applyTargetScope, applySyncCharacters);
      toast.success(
        "Profile applied! Make sure to reload UI or restart the game.",
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to apply profile");
    } finally {
      setProfileToApply(null);
    }
  };

  const handleDelete = async () => {
    if (!profileToDelete) return;
    try {
      await deleteProfile(profileToDelete);
      toast.success("Profile deleted");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete profile");
    } finally {
      setProfileToDelete(null);
    }
  };

  if (error) {
    return (
      <div className="p-8">
        <ErrorBox error={error} prefix="Error Loading Profiles" />
      </div>
    );
  }

  const renderSourceLabel = (scopeStr?: string) => {
    if (!scopeStr || scopeStr === "all") return "All Settings";
    if (scopeStr === "default") return "Global Default";
    if (scopeStr.startsWith("profile:")) {
      const pId = scopeStr.replace("profile:", "");
      const found = profiles.find((p) => p.id === pId);
      return found ? `Profile: ${found.name}` : "Profile";
    }
    if (scopeStr.startsWith("@")) return `Account (${scopeStr})`;
    if (scopeStr.startsWith("account:")) return `Account: ${scopeStr.replace("account:", "")}`;
    if (scopeStr.startsWith("char:")) {
      const raw = scopeStr.replace("char:", "");
      const dash = raw.indexOf("-");
      return dash !== -1 ? `Character: ${raw.slice(dash + 1)}` : `Character: ${raw}`;
    }
    return `Character (${scopeStr})`;
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="p-8 border-b border-eso-charcoal bg-eso-navy/95 backdrop-blur-sm z-10 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-eso-light mb-2 flex items-center gap-3">
              <Layers className="w-8 h-8 text-eso-gold" />
              <span>Addon Profiles</span>
              <HelpButton topicId="scopes-and-profiles#role-profiles" />
            </h1>
            <p className="text-eso-stone">
              Save your currently active addons as a loadout and easily switch
              between them per account, per character, or globally.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAccountModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light hover:border-eso-gold/40 text-eso-light rounded-lg transition-colors text-xs font-medium shrink-0"
            title="Manage ESO accounts, characters, and hide inactive scopes"
          >
            <UserCog className="w-4 h-4 text-eso-gold" />
            <span>Manage Characters & Scopes</span>
            {charCounts.total > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-eso-navy text-[11px] text-eso-stone border border-eso-charcoal">
                {charCounts.active} active
                {charCounts.hidden > 0 ? ` • ${charCounts.hidden} hidden` : ""}
              </span>
            )}
          </button>
        </div>

        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-eso-light">
            <strong>Important:</strong> ESO writes to its settings file when you
            log out or <code>/reloadui</code>. Make sure to save your profile{" "}
            <em>after</em> doing so, and <strong>close the game</strong> before
            applying a new profile.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="flex flex-wrap gap-4 items-end mt-2"
        >
          <div className="flex-1 min-w-[240px]">
            <label className="block text-sm font-medium text-eso-stone mb-2">
              Profile Name
            </label>
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="e.g. PvP Loadout, Trial Setup..."
              className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-3 text-eso-light focus:outline-none focus:ring-2 focus:ring-eso-gold focus:border-transparent transition-all placeholder:text-eso-stone/50 text-sm"
            />
          </div>

          <div className="w-64">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-eso-stone">
                Capture From
              </label>
              <button
                type="button"
                onClick={() => setIsAccountModalOpen(true)}
                className="text-xs text-eso-gold hover:text-eso-gold-dim flex items-center gap-1 transition-colors"
                title="Manage ESO Accounts & Characters"
              >
                <UserCog className="w-3.5 h-3.5" />
                Manage
              </button>
            </div>
            <select
              value={saveScope}
              onChange={(e) => setSaveScope(e.target.value)}
              className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg px-4 py-3 text-eso-light focus:outline-none focus:ring-2 focus:ring-eso-gold focus:border-transparent transition-all text-sm cursor-pointer"
            >
              <option value="all">All (Full Settings File)</option>
              <option value="default">Global Default (#Default)</option>
              {profiles.length > 0 && (
                <optgroup label="Existing Profiles">
                  {profiles.map((p) => (
                    <option key={p.id} value={`profile:${p.id}`}>
                      Profile: {p.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {visibleAccounts.length > 0 && (
                <optgroup label="Accounts">
                  {visibleAccounts.map((acc) => (
                    <option key={acc.key} value={acc.key}>
                      Account: {acc.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {visibleCharacters.length > 0 && (
                <optgroup label="Characters">
                  {visibleCharacters.map((char) => (
                    <option key={char.key} value={char.key}>
                      {char.name} {char.server ? `(${char.server})` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <button
            type="submit"
            disabled={!newProfileName.trim() || isSaving}
            className="h-[46px] px-6 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
          >
            {isSaving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            Save Profile
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        {loading && profiles.length === 0 ? (
          <div className="py-12">
            <LoadingView />
          </div>
        ) : profiles.length === 0 ? (
          <div className="py-20">
            <EmptyState
              icon={Layers}
              title="No Profiles Found"
              message="You haven't saved any addon loadouts yet. Configure your addons in-game, then use the form above to save your first profile!"
            />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-eso-stone absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter profiles or linked characters..."
                  className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-eso-light focus:outline-none focus:ring-1 focus:ring-eso-gold text-xs placeholder:text-eso-stone/50"
                />
              </div>
              <span className="text-xs text-eso-stone">
                {filteredProfiles.length} of {profiles.length} profile{profiles.length === 1 ? "" : "s"}
              </span>
            </div>

            {filteredProfiles.length === 0 ? (
              <div className="py-12 text-center text-sm text-eso-stone bg-eso-charcoal/30 border border-eso-charcoal rounded-xl">
                No profiles match "{searchQuery}"
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProfiles.map((p) => {
                  const isSub = Boolean(p.parent_id);
                  const parent = p.parent_id
                    ? profiles.find((pr) => pr.id === p.parent_id)
                    : null;
                  return (
                    <AppContextMenu
                      key={p.id}
                      sections={[
                        {
                          id: `profile-primary-${p.id}`,
                          items: [
                            {
                              id: "profile-apply",
                              label: "Apply Loadout",
                              icon: Play,
                              onSelect: () => handleOpenApply(p.id),
                            },
                            {
                              id: "profile-rename",
                              label: "Rename...",
                              icon: Edit2,
                              onSelect: () => setRenamingProfile(p),
                            },
                            {
                              id: "profile-duplicate",
                              label: "Duplicate...",
                              icon: Copy,
                              onSelect: () => setDuplicatingProfile(p),
                            },
                            ...(!isSub
                              ? [
                                  {
                                    id: "profile-create-sub",
                                    label: "Create Sub-Profile...",
                                    icon: GitBranch,
                                    onSelect: () => setSubProfileParent(p),
                                  },
                                ]
                              : []),
                            {
                              id: "profile-link-characters",
                              label: "Link Characters...",
                              icon: Link2,
                              onSelect: () => setManagingLinksProfile(p),
                            },
                            {
                              id: "profile-addon-rules",
                              label: "Addon Tag Rules...",
                              icon: Sparkles,
                              onSelect: () => setManagingRulesProfile(p),
                            },
                          ],
                        },
                        {
                          id: `profile-danger-${p.id}`,
                          items: [
                            {
                              id: "profile-delete",
                              label: "Delete Profile",
                              icon: Trash2,
                              danger: true,
                              onSelect: () => setProfileToDelete(p.id),
                            },
                          ],
                        },
                      ]}
                    >
                    <div
                      className={`border rounded-xl overflow-hidden hover:border-eso-gold/30 transition-colors flex flex-col justify-between ${
                        isSub
                          ? "bg-purple-950/20 border-purple-500/30"
                          : "bg-eso-charcoal/50 border-eso-charcoal"
                      }`}
                    >
                      <div className="p-5 border-b border-eso-charcoal/50 bg-eso-navy/30">
                        {isSub ? (
                          <div className="flex items-center gap-1.5 mb-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                              <GitBranch className="w-3 h-3 text-purple-400" />
                              Sub-Profile of {parent?.name || "Base Profile"}
                            </span>
                          </div>
                        ) : (
                          (() => {
                            const subCount = profiles.filter(
                              (sub) => sub.parent_id === p.id,
                            ).length;
                            return subCount > 0 ? (
                              <div className="flex items-center gap-1.5 mb-2">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-eso-gold/15 text-eso-gold border border-eso-gold/30">
                                  Base Profile ({subCount}{" "}
                                  {subCount === 1 ? "sub-profile" : "sub-profiles"})
                                </span>
                              </div>
                            ) : null;
                          })()
                        )}
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <h3
                              className="font-semibold text-eso-light text-lg truncate"
                              title={p.name}
                            >
                              {p.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => setRenamingProfile(p)}
                              className="p-1 text-eso-stone hover:text-eso-gold transition-colors rounded"
                              title="Rename Profile"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {p.source_scope && (
                            <span
                              title={`Source: ${renderSourceLabel(p.source_scope)}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-eso-charcoal text-eso-gold border border-eso-charcoal-light flex-shrink-0"
                            >
                              <Tag className="w-3 h-3" />
                              <span className="max-w-[120px] truncate">
                                {renderSourceLabel(p.source_scope)}
                              </span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-eso-stone">
                          Created{" "}
                          {format(
                            new Date(p.created_at as string),
                            "MMM d, yyyy h:mm a",
                          )}
                        </p>

                        {(() => {
                          const activeManual = (p.linked_characters || []).filter(
                            (ck) => !hiddenCharKeys.has(ck.toLowerCase()),
                          );
                          const manualLower = new Set(
                            activeManual.map((ck) => ck.toLowerCase()),
                          );
                          const activeAuto = (
                            p.auto_linked_characters || []
                          ).filter(
                            (ck) =>
                              !hiddenCharKeys.has(ck.toLowerCase()) &&
                              !manualLower.has(ck.toLowerCase()),
                          );
                          const combined = [
                            ...activeManual.map((ck) => ({ ck, isAuto: false })),
                            ...activeAuto.map((ck) => ({ ck, isAuto: true })),
                          ];
                          const autoTags = p.auto_link_tags || [];
                          const rules = p.addon_tag_rules || [];

                          return (
                            <div className="space-y-2 mt-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {combined.length > 0 ? (
                                  <>
                                    {combined.slice(0, 3).map(({ ck, isAuto }) => {
                                      const raw = ck.replace(/^char:/, "");
                                      const dash = raw.indexOf("-");
                                      const displayName =
                                        dash !== -1 ? raw.slice(dash + 1) : raw;
                                      return (
                                        <span
                                          key={ck}
                                          title={
                                            isAuto
                                              ? `${ck} (auto-linked via tags)`
                                              : ck
                                          }
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border truncate max-w-[140px] ${
                                            isAuto
                                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                              : "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                          }`}
                                        >
                                          <Link2 className="w-3 h-3 shrink-0" />
                                          <span className="truncate">
                                            {displayName}
                                          </span>
                                          {isAuto && (
                                            <span className="text-[9px] opacity-80">
                                              auto
                                            </span>
                                          )}
                                        </span>
                                      );
                                    })}
                                    {combined.length > 3 && (
                                      <span
                                        className="text-[10px] text-purple-300/80 px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/20"
                                        title={combined
                                          .slice(3)
                                          .map((x) => x.ck)
                                          .join(", ")}
                                      >
                                        +{combined.length - 3} more
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-eso-charcoal text-eso-stone border border-eso-charcoal-light">
                                    No characters linked
                                  </span>
                                )}
                              </div>

                              {autoTags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 text-[11px] text-eso-stone">
                                  <span className="text-[10px] uppercase tracking-wider text-eso-stone/80">
                                    Auto-link ({p.auto_link_match_mode === "any" ? "any" : "all"}):
                                  </span>
                                  {autoTags.map((t) => (
                                    <TagPill key={`al-${t}`} tag={t} size="xs" />
                                  ))}
                                </div>
                              )}

                              {rules.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 text-[11px] text-eso-stone">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-eso-gold/10 text-eso-gold border border-eso-gold/25 text-[10px] font-medium">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    {rules.length} Addon Rule
                                    {rules.length === 1 ? "" : "s"}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="p-4 bg-eso-charcoal/20 flex flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={() => setManagingLinksProfile(p)}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-eso-charcoal/70 hover:bg-eso-charcoal border border-eso-charcoal-light hover:border-purple-500/50 text-eso-light rounded-lg transition-colors text-xs font-medium"
                        >
                          <Link2 className="w-3.5 h-3.5 text-purple-400" />
                          Manage Linked Characters
                        </button>

                        <button
                          type="button"
                          onClick={() => setManagingRulesProfile(p)}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-eso-charcoal/70 hover:bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold/50 text-eso-light rounded-lg transition-colors text-xs font-medium"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-eso-gold" />
                          Addon Tag Rules
                          {(p.addon_tag_rules || []).length > 0 && (
                            <span className="px-1.5 rounded bg-eso-gold/20 text-eso-gold text-[10px] font-bold">
                              {p.addon_tag_rules!.length}
                            </span>
                          )}
                        </button>

                        {!isSub && (
                          <button
                            type="button"
                            onClick={() => setSubProfileParent(p)}
                            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-purple-950/40 hover:bg-purple-900/40 border border-purple-500/30 hover:border-purple-500/60 text-purple-300 rounded-lg transition-colors text-xs font-medium"
                            title="Create Sub-Profile extending this profile"
                          >
                            <GitBranch className="w-3.5 h-3.5 text-purple-400" />
                            Create Sub-Profile
                          </button>
                        )}

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleOpenApply(p.id)}
                            className="flex-1 flex items-center justify-center gap-2 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg transition-colors text-sm"
                          >
                            <Play className="w-4 h-4" />
                            Apply Loadout
                          </button>
                          <button
                            onClick={() => setDuplicatingProfile(p)}
                            className="p-2 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors border border-transparent hover:border-eso-charcoal-light"
                            title="Duplicate Profile"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setProfileToDelete(p.id)}
                            className="p-2 text-eso-stone hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                            title="Delete Profile"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                    </AppContextMenu>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={!!profileToDelete}
        onCancel={() => setProfileToDelete(null)}
        onConfirm={handleDelete}
        title="Delete Profile"
        message="Are you sure you want to delete this profile? This cannot be undone."
        confirmText="Delete"
        isDestructive={true}
      />

      <ConfirmModal
        isOpen={!!profileToApply}
        onCancel={() => setProfileToApply(null)}
        onConfirm={handleApply}
        title="Apply Profile"
        message={
          <div className="space-y-4">
            <p className="text-eso-light text-sm">
              Applying this loadout will update your{" "}
              <code>AddOnSettings.txt</code>. Make sure ESO is completely closed
              before applying!
            </p>

            <div className="flex flex-col gap-1.5 pt-2 border-t border-eso-charcoal">
              <label className="text-xs font-semibold text-eso-stone uppercase tracking-wider">
                Target (Character, Account, or Global)
              </label>
              <select
                value={applyTargetScope}
                onChange={(e) => setApplyTargetScope(e.target.value)}
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-eso-light text-sm focus:outline-none focus:ring-1 focus:ring-eso-gold"
              >
                <option value="all">Entire Settings File (Full Restore)</option>
                <option value="default">Global Default (#Default)</option>
                {visibleAccounts.length > 0 && (
                  <optgroup label="Accounts">
                    {visibleAccounts.map((acc) => (
                      <option key={acc.key} value={acc.key}>
                        Account: {acc.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {visibleCharacters.length > 0 && (
                  <optgroup label="Characters">
                    {visibleCharacters.map((char) => (
                      <option key={char.key} value={char.key}>
                        {char.name} {char.server ? `(${char.server})` : ""}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {applyTargetScope !== "all" && !applyTargetScope.includes("-") && (
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-eso-stone hover:text-eso-light transition-colors pt-1">
                <input
                  type="checkbox"
                  checked={applySyncCharacters}
                  onChange={(e) => setApplySyncCharacters(e.target.checked)}
                  className="w-4 h-4 rounded bg-eso-charcoal border-eso-charcoal-light text-eso-gold focus:ring-eso-gold focus:ring-offset-0 cursor-pointer accent-eso-gold"
                />
                <span>Sync to all existing character sections in settings</span>
              </label>
            )}
          </div>
        }
        confirmText="Apply Profile"
        isDestructive={false}
      />

      <LinkCharactersModal
        isOpen={!!managingLinksProfile}
        onClose={() => setManagingLinksProfile(null)}
        targetProfile={managingLinksProfile}
      />

      <ProfileAddonRulesModal
        isOpen={!!managingRulesProfile}
        onClose={() => setManagingRulesProfile(null)}
        targetProfile={managingRulesProfile}
      />

      <DuplicateProfileModal
        isOpen={!!duplicatingProfile}
        onClose={() => setDuplicatingProfile(null)}
        sourceProfile={duplicatingProfile}
      />

      <RenameProfileModal
        isOpen={!!renamingProfile}
        onClose={() => setRenamingProfile(null)}
        targetProfile={renamingProfile}
      />

      <CreateSubProfileModal
        isOpen={!!subProfileParent}
        onClose={() => setSubProfileParent(null)}
        parentProfile={subProfileParent}
      />

      <AccountManagerModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />
    </div>
  );
};
