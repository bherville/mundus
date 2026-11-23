import { create } from "zustand";
import { store } from "../../wailsjs/go/models";
import {
  GetSettings,
  SaveSettings,
  SelectAddonDir,
  SelectSavedVariablesDir,
  SelectBackupDir,
  AuthenticateGDrive,
  GetActiveContext,
  SetActiveContext,
  AutoDetectContexts,
  GetAvailableDrives,
} from "../../wailsjs/go/main/App";

interface SettingsState {
  config: store.Config | null;
  isLoading: boolean;
  error: string | null;

  activeContextName: string | null;

  // Actions
  fetchConfig: () => Promise<void>;
  updateConfig: (updates: Partial<store.Config>) => Promise<void>;
  switchContext: (name: string) => Promise<void>;
  addContext: (
    name: string,
    addonPath: string,
    svPath?: string,
  ) => Promise<void>;
  removeContext: (name: string) => Promise<void>;
  selectDirectory: () => Promise<string | null>;
  selectSavedVariablesDirectory: () => Promise<string | null>;
  selectBackupDirectory: () => Promise<void>;
  authenticateGoogleDrive: () => Promise<void>;
  autoDetectContexts: (drives: string[]) => Promise<Record<string, string>>;
  getAvailableDrives: () => Promise<string[]>;

  // Prompt suppression & version helpers
  sessionSuppressedPrompts: Record<string, boolean>;
  isPromptSuppressed: (key: string) => boolean;
  isSessionPromptSuppressed: (key: string) => boolean;
  setPromptSuppressed: (key: string, suppressed: boolean) => Promise<void>;
  setSessionPromptSuppressed: (key: string, suppressed: boolean) => void;
  resetAllSuppressedPrompts: () => Promise<void>;
  setLastSeenAppVersion: (version: string) => Promise<void>;
}

let saveQueue: Promise<void> = Promise.resolve();
let inFlightSaves = 0;
let saveSeq = 0;

export const useSettingsStore = create<SettingsState>((set, get) => ({
  config: null,
  activeContextName: null,
  isLoading: false,
  error: null,
  sessionSuppressedPrompts: {},

  fetchConfig: async () => {
    const startSaveSeq = saveSeq;
    set({ isLoading: true, error: null });
    try {
      const config = await GetSettings();
      const activeCtx = await GetActiveContext();
      if (inFlightSaves > 0 || saveSeq !== startSaveSeq) {
        set({ activeContextName: activeCtx, isLoading: false });
        return;
      }
      set({ config, activeContextName: activeCtx, isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  updateConfig: async (updates: Partial<store.Config>) => {
    const run = saveQueue.then(async () => {
      let currentConfig = get().config;
      if (!currentConfig) {
        await get().fetchConfig();
        currentConfig = get().config;
      }
      if (!currentConfig) {
        const message = "Settings could not be loaded.";
        set({ error: message, isLoading: false });
        throw new Error(message);
      }

      // Merge updates into a new config object
      const newConfig = new store.Config({
        ...currentConfig,
        ...updates,
        // Ensure api_keys is properly merged
        api_keys: {
          ...currentConfig.api_keys,
          ...(updates.api_keys || {}),
        },
        suppressed_prompts:
          updates.suppressed_prompts !== undefined
            ? updates.suppressed_prompts
            : { ...(currentConfig.suppressed_prompts || {}) },
        acknowledged_privacy_services:
          updates.acknowledged_privacy_services !== undefined
            ? updates.acknowledged_privacy_services
            : { ...(currentConfig.acknowledged_privacy_services || {}) },
        hidden_scopes:
          updates.hidden_scopes !== undefined
            ? updates.hidden_scopes
            : [...(currentConfig.hidden_scopes || [])],
        hidden_mount_pet_characters:
          updates.hidden_mount_pet_characters !== undefined
            ? updates.hidden_mount_pet_characters
            : [...(currentConfig.hidden_mount_pet_characters || [])],
        custom_accounts:
          updates.custom_accounts !== undefined
            ? updates.custom_accounts
            : [...(currentConfig.custom_accounts || [])],
        profile_links:
          updates.profile_links !== undefined
            ? updates.profile_links
            : { ...(currentConfig.profile_links || {}) },
      });

      inFlightSaves += 1;
      saveSeq += 1;
      set({ isLoading: true, error: null });
      try {
        await SaveSettings(newConfig);
        set({ config: newConfig, isLoading: false });
      } catch (err: any) {
        const message = err?.message || String(err);
        set({ error: message, isLoading: false });
        throw err instanceof Error ? err : new Error(message);
      } finally {
        inFlightSaves = Math.max(0, inFlightSaves - 1);
      }
    });

    saveQueue = run.catch(() => {});
    return run;
  },

  switchContext: async (name: string) => {
    try {
      await SetActiveContext(name);
      set({ activeContextName: name });
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  addContext: async (name: string, addonPath: string, svPath?: string) => {
    const config = get().config;
    if (!config) return;

    const newContexts = { ...config.contexts };
    newContexts[name] = new store.Context({
      name,
      addon_path: addonPath,
      saved_variables_path: svPath || "",
    });

    const newConfig = new store.Config({
      ...config,
      contexts: newContexts,
      default_context: config.default_context || name,
    });

    await get().updateConfig(newConfig);
  },

  removeContext: async (name: string) => {
    const config = get().config;
    if (!config || !config.contexts) return;

    const newContexts = { ...config.contexts };
    delete newContexts[name];

    let newDefault = config.default_context;
    if (newDefault === name) {
      newDefault = Object.keys(newContexts)[0] || "";
    }

    const newConfig = new store.Config({
      ...config,
      contexts: newContexts,
      default_context: newDefault,
    });

    await get().updateConfig(newConfig);
  },

  selectDirectory: async () => {
    try {
      const path = await SelectAddonDir();
      return path || null;
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return null;
    }
  },

  selectSavedVariablesDirectory: async () => {
    try {
      const path = await SelectSavedVariablesDir();
      return path || null;
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return null;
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
  },

  autoDetectContexts: async (drives: string[]) => {
    try {
      const contexts = await AutoDetectContexts(drives);
      return contexts || {};
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return {};
    }
  },

  getAvailableDrives: async () => {
    try {
      const drives = await GetAvailableDrives();
      return drives || [];
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return [];
    }
  },

  isPromptSuppressed: (key: string) => {
    const config = get().config;
    return !!(config?.suppressed_prompts && config.suppressed_prompts[key]);
  },

  isSessionPromptSuppressed: (key: string) => {
    return !!get().sessionSuppressedPrompts[key];
  },

  setPromptSuppressed: async (key: string, suppressed: boolean) => {
    const currentConfig = get().config;
    if (!currentConfig) return;
    const suppressedPrompts = { ...(currentConfig.suppressed_prompts || {}) };
    if (suppressed) {
      suppressedPrompts[key] = true;
    } else {
      delete suppressedPrompts[key];
    }
    await get().updateConfig({
      suppressed_prompts: suppressedPrompts,
    });
  },

  setSessionPromptSuppressed: (key: string, suppressed: boolean) => {
    const sessionSuppressedPrompts = { ...get().sessionSuppressedPrompts };
    if (suppressed) {
      sessionSuppressedPrompts[key] = true;
    } else {
      delete sessionSuppressedPrompts[key];
    }
    set({ sessionSuppressedPrompts });
  },

  resetAllSuppressedPrompts: async () => {
    set({ sessionSuppressedPrompts: {} });
    await get().updateConfig({
      suppressed_prompts: {},
      ignored_app_version: "",
    });
  },

  setLastSeenAppVersion: async (version: string) => {
    await get().updateConfig({ last_seen_app_version: version });
  },
}));
