import { create } from "zustand";
import {
  GetCharacters,
  GetCharacterShowcaseStatus,
  ListCharacterScreenshots,
  PickCharacterPortraitFile,
  SetCharacterPortrait,
  ClearCharacterPortrait,
  SetCharacterEmblemPortrait,
  MatchCharacterAutoCapture,
  SetCharacterTags,
  GetCharacterAutoSwitchConfig,
  SetCharacterAutoSwitchConfig,
} from "../../wailsjs/go/main/App";
import { characters as charModels, domain } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";

interface CharacterState {
  characters: charModels.Character[];
  status: charModels.ShowcaseStatus | null;
  screenshots: charModels.ScreenshotInfo[];
  selectedKey: string | null;
  autoSwitchConfig: domain.CharacterAutoSwitchConfig;
  roleFilter: string;
  environmentFilter: string;
  loading: boolean;
  loadingScreenshots: boolean;
  error: string | null;

  fetchCharacters: () => Promise<void>;
  fetchStatus: () => Promise<void>;
  fetchScreenshots: () => Promise<void>;
  fetchAutoSwitchConfig: () => Promise<void>;
  refreshAll: () => Promise<void>;
  selectCharacter: (key: string | null) => void;
  setRoleFilter: (role: string) => void;
  setEnvironmentFilter: (environment: string) => void;
  setCharacterTags: (
    key: string,
    role: string,
    environment: string,
  ) => Promise<charModels.TagUpdateResult | null>;
  saveAutoSwitchConfig: (
    cfg: domain.CharacterAutoSwitchConfig,
  ) => Promise<domain.CharacterAutoSwitchConfig>;
  setPortrait: (key: string, path: string) => Promise<boolean>;
  pickAndSetPortrait: (key: string) => Promise<boolean>;
  clearPortrait: (key: string) => Promise<boolean>;
  setEmblemPortrait: (key: string) => Promise<boolean>;
  matchAutoCapture: () => Promise<string>;
}

export const useCharacterStore = create<CharacterState>((set, get) => ({
  characters: [],
  status: null,
  screenshots: [],
  selectedKey: null,
  autoSwitchConfig: { enabled: false, mappings: {} },
  roleFilter: "all",
  environmentFilter: "all",
  loading: false,
  loadingScreenshots: false,
  error: null,

  fetchCharacters: async () => {
    set({ loading: true, error: null });
    try {
      const list = (await GetCharacters()) || [];
      set((state) => {
        const stillExists =
          state.selectedKey && list.some((c) => c.key === state.selectedKey);
        return {
          characters: list,
          selectedKey: stillExists
            ? state.selectedKey
            : list.length > 0
              ? list[0].key
              : null,
          loading: false,
        };
      });
    } catch (err: any) {
      set({
        loading: false,
        error: err?.message || String(err) || "Failed to load characters",
      });
    }
  },

  fetchStatus: async () => {
    try {
      const status = await GetCharacterShowcaseStatus();
      set({ status });
    } catch {
      // Non-fatal: status panel will remain minimal
    }
  },

  fetchScreenshots: async () => {
    set({ loadingScreenshots: true });
    try {
      const screenshots = (await ListCharacterScreenshots()) || [];
      set({ screenshots, loadingScreenshots: false });
    } catch {
      set({ screenshots: [], loadingScreenshots: false });
    }
  },

  fetchAutoSwitchConfig: async () => {
    try {
      const cfg = await GetCharacterAutoSwitchConfig();
      set({
        autoSwitchConfig: {
          enabled: Boolean(cfg?.enabled),
          mappings: cfg?.mappings || {},
        },
      });
    } catch {
      // Non-fatal: retain default off state
    }
  },

  refreshAll: async () => {
    await Promise.all([
      get().matchAutoCapture(),
      get().fetchStatus(),
      get().fetchAutoSwitchConfig(),
    ]);
    await get().fetchCharacters();
  },

  selectCharacter: (key) => set({ selectedKey: key }),

  setRoleFilter: (roleFilter) => set({ roleFilter }),

  setEnvironmentFilter: (environmentFilter) => set({ environmentFilter }),

  setCharacterTags: async (key, role, environment) => {
    try {
      const res = await SetCharacterTags(key, role, environment);
      if (res?.character) {
        set((state) => ({
          characters: state.characters.map((c) =>
            c.key === res.character.key
              ? {
                  ...c,
                  role: res.character.role,
                  environment: res.character.environment,
                }
              : c,
          ),
        }));
      }
      const charName = res?.character?.name || key;
      if (res?.auto_switch_error) {
        toast.error(
          `Updated ${charName} tags, but auto-switch skipped: ${res.auto_switch_error}`,
        );
      } else if (res?.switched_profile_name || res?.switched_profile_id) {
        const profLabel =
          res.switched_profile_name || res.switched_profile_id;
        toast.success(
          `Updated ${charName} and applied profile "${profLabel}"`,
        );
      } else {
        toast.success(`Updated ${charName} tags`);
      }
      return res;
    } catch (err: any) {
      toast.error(
        err?.message || String(err) || "Failed to update character tags",
      );
      return null;
    }
  },

  saveAutoSwitchConfig: async (cfg) => {
    try {
      const saved = await SetCharacterAutoSwitchConfig(cfg);
      const normalized: domain.CharacterAutoSwitchConfig = {
        enabled: Boolean(saved?.enabled),
        mappings: saved?.mappings || {},
      };
      set({ autoSwitchConfig: normalized });
      toast.success("Auto-switch settings saved");
      return normalized;
    } catch (err: any) {
      const msg =
        err?.message || String(err) || "Failed to save auto-switch settings";
      toast.error(msg);
      throw new Error(msg);
    }
  },

  setPortrait: async (key, path) => {
    try {
      await SetCharacterPortrait(key, path);
      await get().fetchCharacters();
      toast.success("Character portrait updated");
      return true;
    } catch (err: any) {
      toast.error(err?.message || String(err) || "Failed to set portrait");
      return false;
    }
  },

  pickAndSetPortrait: async (key) => {
    try {
      const picked = await PickCharacterPortraitFile();
      if (!picked) return false;
      return await get().setPortrait(key, picked);
    } catch (err: any) {
      toast.error(err?.message || String(err) || "Failed to pick image");
      return false;
    }
  },

  clearPortrait: async (key) => {
    try {
      await ClearCharacterPortrait(key);
      await get().fetchCharacters();
      toast.success("Restored default character portrait");
      return true;
    } catch (err: any) {
      toast.error(err?.message || String(err) || "Failed to clear portrait");
      return false;
    }
  },

  setEmblemPortrait: async (key) => {
    try {
      await SetCharacterEmblemPortrait(key);
      await get().fetchCharacters();
      toast.success("Switched portrait to class emblem");
      return true;
    } catch (err: any) {
      toast.error(err?.message || String(err) || "Failed to set emblem portrait");
      return false;
    }
  },

  matchAutoCapture: async () => {
    try {
      const matched = (await MatchCharacterAutoCapture()) || "";
      return matched;
    } catch {
      return "";
    }
  },
}));
