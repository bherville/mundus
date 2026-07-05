import React, { useEffect, useState } from "react";
import { useProfileStore } from "../stores/profileStore";
import {
  Layers,
  Plus,
  Save,
  Play,
  Trash2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { ConfirmModal } from "../components/ConfirmModal";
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
  const [newProfileName, setNewProfileName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [profileToDelete, setProfileToDelete] = useState<string | null>(null);
  const [profileToApply, setProfileToApply] = useState<string | null>(null);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;

    setIsSaving(true);
    try {
      await saveProfile(newProfileName.trim());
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
      await applyProfile(profileToApply);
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

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      <div className="p-8 border-b border-eso-charcoal bg-eso-navy/95 backdrop-blur-sm z-10 flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold text-eso-light mb-2 flex items-center gap-3">
            <Layers className="w-8 h-8 text-eso-gold" />
            Addon Profiles
          </h1>
          <p className="text-eso-stone">
            Save your currently active addons as a loadout and easily switch
            between them.
          </p>
        </div>

        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-eso-light">
            <strong>Important:</strong> ESO writes to its settings file when you
            log out or `/reloadui`. Make sure to save your profile{" "}
            <em>after</em> doing so, and <strong>close the game</strong> before
            applying a new profile.
          </p>
        </div>

        <form onSubmit={handleSave} className="flex gap-4 items-end mt-2">
          <div className="flex-1">
            <label className="block text-sm font-medium text-eso-stone mb-2">
              Save Current Addons as New Profile
            </label>
            <div className="relative">
              <input
                type="text"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="e.g. PvP Loadout, Trial Setup..."
                className="w-full bg-eso-charcoal border border-eso-charcoal rounded-lg pl-4 pr-10 py-3 text-eso-light focus:outline-none focus:ring-2 focus:ring-eso-gold focus:border-transparent transition-all placeholder:text-eso-stone/50"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={!newProfileName.trim() || isSaving}
            className="h-[50px] px-6 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                className="bg-eso-charcoal/50 border border-eso-charcoal rounded-xl overflow-hidden hover:border-eso-gold/30 transition-colors"
              >
                <div className="p-5 border-b border-eso-charcoal/50 bg-eso-navy/30">
                  <h3 className="font-semibold text-eso-light text-lg mb-1 truncate">
                    {p.name}
                  </h3>
                  <p className="text-xs text-eso-stone">
                    Created{" "}
                    {format(
                      new Date(p.created_at as string),
                      "MMM d, yyyy h:mm a",
                    )}
                  </p>
                </div>

                <div className="p-4 bg-eso-charcoal/20 flex gap-3">
                  <button
                    onClick={() => setProfileToApply(p.id)}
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
        message="This will overwrite your current AddOnSettings.txt file. Make sure ESO is completely closed before proceeding!"
        confirmText="Apply Profile"
        isDestructive={false}
      />
    </div>
  );
};
