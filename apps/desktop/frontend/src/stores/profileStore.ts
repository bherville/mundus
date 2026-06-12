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

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  loading: false,
  error: null,

  fetchProfiles: async () => {
    set({ loading: true, error: null });
    try {
      const p = await ListProfiles();
      set({ profiles: p || [], loading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), loading: false });
    }
  },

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
