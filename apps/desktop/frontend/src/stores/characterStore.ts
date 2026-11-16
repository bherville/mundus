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
} from "../../wailsjs/go/main/App";
import { characters as charModels } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";

interface CharacterState {
  characters: charModels.Character[];
  status: charModels.ShowcaseStatus | null;
  screenshots: charModels.ScreenshotInfo[];
  selectedKey: string | null;
  loading: boolean;
  loadingScreenshots: boolean;
  error: string | null;

  fetchCharacters: () => Promise<void>;
  fetchStatus: () => Promise<void>;
  fetchScreenshots: () => Promise<void>;
  refreshAll: () => Promise<void>;
  selectCharacter: (key: string | null) => void;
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

  refreshAll: async () => {
    await Promise.all([get().matchAutoCapture(), get().fetchStatus()]);
    await get().fetchCharacters();
  },

  selectCharacter: (key) => set({ selectedKey: key }),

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
