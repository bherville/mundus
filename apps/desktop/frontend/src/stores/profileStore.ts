import { create } from "zustand";
import { profile } from "../../wailsjs/go/models";
import {
  ListProfiles,
  QueueSaveProfile,
  QueueSaveProfileWithScope,
  QueueApplyProfile,
  QueueApplyProfileWithScope,
  QueueDeleteProfile,
} from "../../wailsjs/go/main/App";
import { EventsOn } from "../../wailsjs/runtime/runtime";

interface ProfileState {
  profiles: profile.Profile[];
  loading: boolean;
  error: string | null;
  fetchProfiles: () => Promise<void>;
  saveProfile: (name: string, scope?: string) => Promise<void>;
  applyProfile: (
    id: string,
    targetScope?: string,
    syncCharacters?: boolean,
  ) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  initProfileListener: () => void;
}

// useProfileStore manages the Zustand state for ESO addon profiles.
// It integrates directly with the Wails Go bindings (main/App) to persist,
// retrieve, apply, and delete profiles on the host filesystem.
export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  loading: false,
  error: null,

  // fetchProfiles queries the Go backend for the list of available profiles
  // and updates the local store state.
  fetchProfiles: async () => {
    set({ loading: true, error: null });
    try {
      const p = await ListProfiles();
      set({ profiles: p || [], loading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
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

  initProfileListener: () => {
    EventsOn("queue-task-finished", () => {
      set({ loading: false });
      get().fetchProfiles();
    });
  },
}));
