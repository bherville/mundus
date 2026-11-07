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
} from "lucide-react";
import { format } from "date-fns";
import { ConfirmModal } from "../components/ConfirmModal";
import { AccountManagerModal } from "../components/AccountManagerModal";
import { HelpButton } from "../components/help/HelpButton";
import { LinkCharactersModal } from "../components/LinkCharactersModal";
import { toast } from "react-hot-toast";
import { ErrorBox, EmptyState, LoadingView } from "../components/UIComponents";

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

  const visibleAccounts = (scopes?.accounts || []).filter((acc) => !acc.is_hidden);
  const visibleCharacters = (scopes?.characters || []).filter((char) => !char.is_hidden);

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

  const renderScopeLabel = (scopeStr?: string) => {
    if (!scopeStr || scopeStr === "all") return "All Addons (Full File)";
    if (scopeStr === "default") return "Global (#Default)";
    if (scopeStr.startsWith("@")) return `Account (${scopeStr})`;
    return `Character (${scopeStr})`;
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="p-8 border-b border-eso-charcoal bg-eso-navy/95 backdrop-blur-sm z-10 flex flex-col gap-4">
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
                Capture From Scope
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="bg-eso-charcoal/50 border border-eso-charcoal rounded-xl overflow-hidden hover:border-eso-gold/30 transition-colors flex flex-col justify-between"
              >
                <div className="p-5 border-b border-eso-charcoal/50 bg-eso-navy/30">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3
                      className="font-semibold text-eso-light text-lg truncate flex-1"
                      title={p.name}
                    >
                      {p.name}
                    </h3>
                    {p.source_scope && (
                      <span
                        title={renderScopeLabel(p.source_scope)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-eso-charcoal text-eso-gold border border-eso-charcoal-light flex-shrink-0"
                      >
                        <Tag className="w-3 h-3" />
                        {p.source_scope === "all"
                          ? "Full"
                          : p.source_scope === "default"
                            ? "Global"
                            : p.source_scope}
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

                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    {p.linked_characters && p.linked_characters.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        <Link2 className="w-3.5 h-3.5" />
                        {p.linked_characters.length} Linked Character
                        {p.linked_characters.length > 1 ? "s" : ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-eso-charcoal text-eso-stone border border-eso-charcoal-light">
                        No characters linked
                      </span>
                    )}
                  </div>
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

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleOpenApply(p.id)}
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg transition-colors text-sm"
                    >
                      <Play className="w-4 h-4" />
                      Apply Loadout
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
            ))}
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
                Apply Target Scope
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

      <AccountManagerModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />
    </div>
  );
};
