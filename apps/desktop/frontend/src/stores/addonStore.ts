import { create } from 'zustand';
import { domain, main } from '../../wailsjs/go/models';
import { EventsOn } from '../../wailsjs/runtime/runtime';
import { 
  ListInstalledAddons, 
  SearchAddons, 
  InstallAddon, 
  RemoveAddon, 
  CheckForUpdates,
  InstallFromURL,
  LinkUnmanagedAddon,
  AutoLinkUnmanaged,
  ExportAddons,
  ImportAddons,
  SearchDependency
} from '../../wailsjs/go/main/App';

interface AddonState {
  installed: domain.Addon[];
  catalog: domain.AddonMetadata[];
  updates: domain.AddonMetadata[];
  isLoading: boolean;
  isInstalling: Record<string, boolean>; // id -> true
  error: string | null;

  // Actions
  fetchInstalled: () => Promise<void>;
  fetchCatalog: (query?: string) => Promise<void>;
  checkUpdates: () => Promise<void>;
  installAddon: (id: string) => Promise<void>;
  installFromURL: (url: string) => Promise<void>;
  linkUnmanagedAddon: (folderName: string, url: string) => Promise<void>;
  autoLinkUnmanaged: () => Promise<number>;
  exportAddons: (format: string) => Promise<string>;
  importAddons: () => Promise<number>;
  removeAddon: (id: string) => Promise<void>;
  searchDependency: (depName: string) => Promise<main.DependencyResolution>;
  initAddonListener: () => void;
}

export const useAddonStore = create<AddonState>((set, get) => ({
  installed: [],
  catalog: [],
  updates: [],
  isLoading: false,
  isInstalling: {},
  error: null,

  fetchInstalled: async () => {
    set({ isLoading: true, error: null });
    try {
      const installed = await ListInstalledAddons();
      set({ installed: installed || [], isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  fetchCatalog: async (query = '') => {
    set({ isLoading: true, error: null });
    try {
      const catalog = await SearchAddons(query);
      set({ catalog: catalog || [], isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  checkUpdates: async () => {
    set({ isLoading: true, error: null });
    try {
      const updates = await CheckForUpdates();
      set({ updates: updates || [], isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  installAddon: async (id: string) => {
    set((state) => ({ isInstalling: { ...state.isInstalling, [id]: true }, error: null }));
    try {
      await InstallAddon(id);
      await get().fetchInstalled(); // Refresh installed list
      // Remove from updates list if it was an update
      set((state) => ({
        updates: state.updates.filter(u => u.id !== id),
        isInstalling: { ...state.isInstalling, [id]: false }
      }));
    } catch (err: any) {
      set((state) => ({ 
        error: err.message || String(err), 
        isInstalling: { ...state.isInstalling, [id]: false } 
      }));
    }
  },

  installFromURL: async (url: string) => {
    set({ isLoading: true, error: null });
    try {
      await InstallFromURL(url);
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  linkUnmanagedAddon: async (folderName: string, url: string) => {
    set({ isLoading: true, error: null });
    try {
      await LinkUnmanagedAddon(folderName, url);
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  autoLinkUnmanaged: async () => {
    set({ isLoading: true, error: null });
    try {
      const count = await AutoLinkUnmanaged();
      await get().fetchInstalled();
      return count;
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
      return 0;
    }
  },

  exportAddons: async (format: string) => {
    try {
      return await ExportAddons(format);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return "";
    }
  },

  importAddons: async () => {
    set({ isLoading: true, error: null });
    try {
      const count = await ImportAddons();
      if (count > 0) {
        await get().fetchInstalled();
      }
      return count;
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
      return 0;
    }
  },

  removeAddon: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await RemoveAddon(id);
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  searchDependency: async (depName: string) => {
    set({ error: null });
    try {
      return await SearchDependency(depName);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  initAddonListener: () => {
    EventsOn('queue-task-finished', () => {
      get().fetchInstalled();
    });
  }
}));
