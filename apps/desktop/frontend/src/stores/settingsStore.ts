import { create } from 'zustand';
import { store } from '../../wailsjs/go/models';
import { GetSettings, SaveSettings, SelectAddonDir, SelectSavedVariablesDir, SelectBackupDir, AuthenticateGDrive } from '../../wailsjs/go/main/App';

interface SettingsState {
  config: store.Config | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchConfig: () => Promise<void>;
  updateConfig: (updates: Partial<store.Config>) => Promise<void>;
  selectDirectory: () => Promise<void>;
  selectSavedVariablesDirectory: () => Promise<void>;
  selectBackupDirectory: () => Promise<void>;
  authenticateGoogleDrive: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  config: null,
  isLoading: false,
  error: null,

  fetchConfig: async () => {
    set({ isLoading: true, error: null });
    try {
      const config = await GetSettings();
      set({ config, isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  updateConfig: async (updates: Partial<store.Config>) => {
    const currentConfig = get().config;
    if (!currentConfig) return;

    // Merge updates into a new config object
    const newConfig = new store.Config({
      ...currentConfig,
      ...updates,
      // Ensure api_keys is properly merged
      api_keys: {
        ...currentConfig.api_keys,
        ...(updates.api_keys || {})
      }
    });

    set({ isLoading: true, error: null });
    try {
      await SaveSettings(newConfig);
      set({ config: newConfig, isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  selectDirectory: async () => {
    try {
      const path = await SelectAddonDir();
      if (path) {
        await get().updateConfig({ addon_path: path });
      }
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  selectSavedVariablesDirectory: async () => {
    try {
      const path = await SelectSavedVariablesDir();
      if (path) {
        await get().updateConfig({ saved_variables_path: path });
      }
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  selectBackupDirectory: async () => {
    try {
      const path = await SelectBackupDir();
      if (path) {
        await get().updateConfig({ backup_path: path });
      }
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  authenticateGoogleDrive: async () => {
    try {
      await AuthenticateGDrive();
      await get().fetchConfig();
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  }
}));
