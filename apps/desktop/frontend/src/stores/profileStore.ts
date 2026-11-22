import { create } from "zustand";
import { profile } from "../../wailsjs/go/models";
import {
  ListProfiles,
  QueueSaveProfile,
  QueueSaveProfileWithScope,
  QueueApplyProfile,
  QueueApplyProfileWithScope,
  QueueDeleteProfile,
  GetProfileLinks,
  GetEffectiveProfileLinks,
  LinkCharacterToProfile,
  UnlinkCharacter,
  SetProfileLinkedCharacters,
  SetProfileAutoLinkTags,
  SetProfileAddonTagRules,
  SyncProfileToLinkedCharacters,
  DuplicateProfile,
  RenameProfile,
  CreateSubProfile,
  GetProfileAddonDetails,
  ResetProfileAddonOverride,
} from "../../wailsjs/go/main/App";
import { EventsOn } from "../../wailsjs/runtime/runtime";

interface ProfileState {
  profiles: profile.Profile[];
  profileLinks: Record<string, string>;
  effectiveLinks: Record<string, profile.EffectiveCharacterLink>;
  loading: boolean;
  error: string | null;
  fetchProfiles: () => Promise<void>;
  fetchProfileLinks: () => Promise<void>;
  linkCharacter: (charKey: string, profileId: string) => Promise<void>;
  unlinkCharacter: (charKey: string) => Promise<void>;
  setProfileLinkedCharacters: (
    profileId: string,
    charKeys: string[],
  ) => Promise<void>;
  setProfileAutoLinkTags: (
    profileId: string,
    tags: string[],
    matchMode: string,
    applyNow?: boolean,
  ) => Promise<profile.Profile>;
  setProfileAddonTagRules: (
    profileId: string,
    rules: profile.AddonTagRule[],
    syncLinked?: boolean,
  ) => Promise<profile.Profile>;
  syncProfileToLinkedCharacters: (profileId: string) => Promise<void>;
  saveProfile: (name: string, scope?: string) => Promise<void>;
  applyProfile: (
    id: string,
    targetScope?: string,
    syncCharacters?: boolean,
  ) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  duplicateProfile: (id: string, newName: string) => Promise<void>;
  renameProfile: (id: string, newName: string) => Promise<void>;
  createSubProfile: (parentID: string, name: string) => Promise<profile.Profile>;
  getProfileAddonDetails: (
    id: string,
  ) => Promise<profile.ProfileAddonDetail[]>;
  resetProfileAddonOverride: (
    id: string,
    addonDir: string,
  ) => Promise<void>;
  initProfileListener: () => void;
}

// useProfileStore manages the Zustand state for ESO addon profiles.
// It integrates directly with the Wails Go bindings (main/App) to persist,
// retrieve, apply, and delete profiles on the host filesystem.
export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  profileLinks: {},
  effectiveLinks: {},
  loading: false,
  error: null,

  // fetchProfiles queries the Go backend for the list of available profiles
  // and updates the local store state.
  fetchProfiles: async () => {
    set({ loading: true, error: null });
    try {
      const [p, links, effLinks] = await Promise.all([
        ListProfiles(),
        GetProfileLinks().catch(() => ({})),
        GetEffectiveProfileLinks().catch(() => ({})),
      ]);
      set({
        profiles: p || [],
        profileLinks: links || {},
        effectiveLinks: effLinks || {},
        loading: false,
      });
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
    }
  },

  fetchProfileLinks: async () => {
    try {
      const [links, effLinks] = await Promise.all([
        GetProfileLinks(),
        GetEffectiveProfileLinks().catch(() => ({})),
      ]);
      set({ profileLinks: links || {}, effectiveLinks: effLinks || {} });
    } catch (err: any) {
      console.error("Failed to fetch profile links:", err);
    }
  },

  linkCharacter: async (charKey: string, profileId: string) => {
    set({ loading: true });
    try {
      await LinkCharacterToProfile(charKey, profileId);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  unlinkCharacter: async (charKey: string) => {
    set({ loading: true });
    try {
      await UnlinkCharacter(charKey);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  setProfileLinkedCharacters: async (profileId: string, charKeys: string[]) => {
    set({ loading: true });
    try {
      await SetProfileLinkedCharacters(profileId, charKeys);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  setProfileAutoLinkTags: async (
    profileId: string,
    tags: string[],
    matchMode: string,
    applyNow: boolean = false,
  ) => {
    set({ loading: true, error: null });
    try {
      const updated = await SetProfileAutoLinkTags(
        profileId,
        tags,
        matchMode,
        applyNow,
      );
      await get().fetchProfiles();
      return updated;
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  setProfileAddonTagRules: async (
    profileId: string,
    rules: profile.AddonTagRule[],
    syncLinked: boolean = false,
  ) => {
    set({ loading: true, error: null });
    try {
      const updated = await SetProfileAddonTagRules(
        profileId,
        rules,
        syncLinked,
      );
      await get().fetchProfiles();
      return updated;
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  syncProfileToLinkedCharacters: async (profileId: string) => {
    set({ loading: true, error: null });
    try {
      await SyncProfileToLinkedCharacters(profileId);
      set({ loading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  // saveProfile instructs the Go backend to capture the current state of addon settings
  // into a profile file, then re-fetches the updated list of profiles.
  saveProfile: async (name: string, scope?: string) => {
    set({ loading: true, error: null });
    try {
      if (scope) {
        await QueueSaveProfileWithScope(name, scope);
      } else {
        await QueueSaveProfile(name);
      }
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  // applyProfile restores the addon enabled/disabled states defined in the selected profile
  // back into the active ESO configuration.
  applyProfile: async (
    id: string,
    targetScope?: string,
    syncCharacters: boolean = true,
  ) => {
    set({ loading: true, error: null });
    try {
      if (targetScope !== undefined) {
        await QueueApplyProfileWithScope(id, targetScope, syncCharacters);
      } else {
        await QueueApplyProfile(id);
      }
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  // deleteProfile deletes the selected profile file and metadata from the filesystem,
  // then updates the profile list.
  deleteProfile: async (id: string) => {
    set({ loading: true, error: null });
    try {
      await QueueDeleteProfile(id);
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  duplicateProfile: async (id: string, newName: string) => {
    set({ loading: true, error: null });
    try {
      await DuplicateProfile(id, newName);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  renameProfile: async (id: string, newName: string) => {
    set({ loading: true, error: null });
    try {
      await RenameProfile(id, newName);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  createSubProfile: async (parentID: string, name: string) => {
    set({ loading: true, error: null });
    try {
      const sub = await CreateSubProfile(parentID, name);
      await get().fetchProfiles();
      return sub;
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  getProfileAddonDetails: async (id: string) => {
    try {
      const details = await GetProfileAddonDetails(id);
      return details || [];
    } catch (err: any) {
      console.error("Failed to get profile addon details:", err);
      return [];
    }
  },

  resetProfileAddonOverride: async (id: string, addonDir: string) => {
    set({ loading: true, error: null });
    try {
      await ResetProfileAddonOverride(id, addonDir);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  initProfileListener: () => {
    EventsOn("queue-task-finished", () => {
      set({ loading: false });
      get().fetchProfiles();
    });
  },
}));
