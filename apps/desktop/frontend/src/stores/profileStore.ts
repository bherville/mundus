import { create } from 'zustand';
import { profile } from '../../wailsjs/go/models';
import { ListProfiles, SaveProfile, ApplyProfile, DeleteProfile } from '../../wailsjs/go/main/App';

interface ProfileState {
  profiles: profile.Profile[];
  loading: boolean;
  error: string | null;
  fetchProfiles: () => Promise<void>;
  saveProfile: (name: string) => Promise<void>;
  applyProfile: (id: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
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
  saveProfile: async (name: string) => {
    set({ loading: true, error: null });
    try {
      await SaveProfile(name);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  },

  // applyProfile restores the addon enabled/disabled states defined in the selected profile
  // back into the active ESO configuration.
  applyProfile: async (id: string) => {
    set({ loading: true, error: null });
    try {
      await ApplyProfile(id);
      set({ loading: false });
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
      await DeleteProfile(id);
      await get().fetchProfiles();
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
      throw err;
    }
  }
}));
