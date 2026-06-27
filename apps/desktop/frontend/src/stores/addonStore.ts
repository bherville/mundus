import { create } from 'zustand';
import { domain, manager, esoui } from '../../wailsjs/go/models';
import { EventsOn } from '../../wailsjs/runtime/runtime';
import { 
  ListInstalledAddons, 
  SearchAddons, 
  OpenLocalFolder, 
  LinkUnmanagedAddon, 
  RelinkAllAddons, 
  ExportAddons, 
  SearchDependency, 
  GetDependencyGraph, 
  IgnoreUpdate, 
  UpdateAllAddons, 
  QueueUpdateCheck, 
  QueueAnalyzeUnmanaged, 
  GetAddonDetails,
  QueueDownload,
  QueueRemove,
  QueueReinstall,
  QueueImportAddons,
  QueueAutoLink,
  QueueResolveDependencies,
  QueueUpdateMetadata,
  ExportWizardTasks,
  SetAddonEnabled
} from '../../wailsjs/go/main/App';
import { BrowserOpenURL } from '../../wailsjs/runtime/runtime';

export interface MatchScore {
  addon: esoui.APIAddon;
  ratio: number;
}

export interface UnmanagedMatchTask {
  folderName: string;
  title?: string;
  author?: string;
  version?: string;
  description?: string;
  matches: MatchScore[];
  isMissingDependency?: boolean;
}

interface AddonState {
  installed: domain.Addon[];
  catalog: domain.AddonMetadata[];
  updates: domain.AddonMetadata[];
  dependencyGraph?: domain.DependencyGraph;
  isLoading: boolean;
  isScanningUpdates: boolean;
  isInstalling: Record<string, boolean>; // id -> true
  error: string | null;
  unmanagedTasks: UnmanagedMatchTask[];
  isWizardOpen: boolean;
  isAnalyzingUnmanaged: boolean;
  activeAddonDetails: domain.Addon | domain.AddonMetadata | null;
  searchQuery: string;

  // Actions
  setSearchQuery: (query: string) => void;
  setActiveAddonDetails: (addon: domain.Addon | domain.AddonMetadata | null) => void;
  resolveSingleConflict: (addon: domain.Addon) => void;
  queueAnalyzeUnmanaged: () => Promise<void>;
  setWizardOpen: (open: boolean) => void;
  fetchInstalled: () => Promise<void>;
  fetchCatalog: (query?: string) => Promise<void>;
  fetchDependencyGraph: () => Promise<void>;
  checkUpdates: (force?: boolean) => Promise<void>;
  installAddon: (id: string) => Promise<void>;
  installFromURL: (url: string) => Promise<void>;
  linkUnmanagedAddon: (folderName: string, url: string) => Promise<void>;
  autoLinkUnmanaged: () => Promise<number>;
  relinkAllAddons: () => Promise<void>;
  exportAddons: (format: string) => Promise<string>;
  exportWizardTasks: (format: string) => Promise<string>;
  importAddons: () => Promise<number>;
  removeAddon: (id: string, removeVars?: boolean) => Promise<void>;
  removeAddons: (ids: string[], removeVars?: boolean) => Promise<void>;
  reinstallAddon: (id: string, removeVars?: boolean) => Promise<void>;
  openLocalFolder: (folderName: string) => Promise<void>;
  openBrowserURL: (url: string) => void;
  searchDependency: (depName: string) => Promise<manager.DependencyResolution>;
  getAddonDetails: (urlOrID: string) => Promise<domain.AddonMetadata>;
  queueResolveDependencies: (deps: string[]) => Promise<void>;
  updateAll: () => Promise<void>;
  ignoreUpdate: (id: string, ignore: boolean) => Promise<void>;
  setAddonEnabled: (folderName: string, enabled: boolean) => Promise<void>;
  updateAllMetadata: () => Promise<void>;
  initAddonListener: () => void;
}

export const useAddonStore = create<AddonState>((set, get) => ({
  installed: [],
  catalog: [],
  updates: [],
  dependencyGraph: undefined,
  isLoading: false,
  isScanningUpdates: false,
  isInstalling: {},
  error: null,
  unmanagedTasks: [],
  isWizardOpen: false,
  isAnalyzingUnmanaged: false,
  activeAddonDetails: null,
  searchQuery: '',

  setSearchQuery: (query: string) => set({ searchQuery: query }),

  setActiveAddonDetails: (addon: domain.Addon | domain.AddonMetadata | null) => set({ activeAddonDetails: addon }),

  setWizardOpen: (open: boolean) => set({ isWizardOpen: open }),

  queueAnalyzeUnmanaged: async () => {
    set({ isAnalyzingUnmanaged: true, isWizardOpen: true, error: null });
    try {
      await QueueAnalyzeUnmanaged();
    } catch (err: any) {
      set({ error: err.message || String(err), isAnalyzingUnmanaged: false });
    }
  },

  queueResolveDependencies: async (deps: string[]) => {
    set({ error: null });
    try {
      await QueueResolveDependencies(deps);
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  resolveSingleConflict: (addon: domain.Addon) => {
    const folderName = addon.installed_path.split(/[\\/]/).pop() || '';
    
    // Convert AddonMetadata conflicts into MatchScore[] 
    const matches: MatchScore[] = (addon.metadata.conflicts || []).map((c) => {
      // Create a dummy esoui.APIAddon from the metadata conflict
      const apiAddon = new esoui.APIAddon({
        id: c.id,
        name: c.name,
        author: c.author,
        category: c.category
      });
      // Set the Wails-generated capitalized fields manually
      apiAddon.UID = c.id;
      apiAddon.UIName = c.name;
      apiAddon.UIAuthorName = c.author;
      apiAddon.UICATID = c.category;
      
      return {
        addon: apiAddon,
        ratio: 0.8 // Arbitrary manual confidence for single conflict items
      };
    });

    const task: UnmanagedMatchTask = {
      folderName,
      title: addon.metadata.name,
      author: addon.metadata.author,
      version: addon.metadata.version,
      description: addon.metadata.description,
      matches
    };

    set({ unmanagedTasks: [task], isWizardOpen: true, isAnalyzingUnmanaged: false });
  },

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

  checkUpdates: async (force: boolean = false) => {
    set({ isScanningUpdates: true, error: null, updates: [] });
    try {
      await QueueUpdateCheck(force);
      // State is now updated via events
    } catch (err: any) {
      set({ error: err.message || String(err), isScanningUpdates: false });
    }
  },

  installAddon: async (id: string) => {
    set((state) => ({ isInstalling: { ...state.isInstalling, [id]: true }, error: null }));
    try {
      await QueueDownload(id);
      // Remove from updates list if it was an update
      set((state) => ({
        updates: state.updates.filter(u => u.id !== id),
      }));
    } catch (err: any) {
      set((state) => ({
        error: err.message || String(err),
        isInstalling: { ...state.isInstalling, [id]: false }
      }));
      throw err;
    }
  },

  installFromURL: async (url: string) => {
    set({ error: null });
    try {
      await QueueDownload(url);
    } catch (err: any) {
      set({ error: err.message || String(err) });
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
    set({ error: null });
    try {
      await QueueAutoLink();
      return 0; // The operation is now queued and returns immediately
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return 0;
    }
  },

  relinkAllAddons: async () => {
    set({ isLoading: true, error: null });
    try {
      await RelinkAllAddons();
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  updateAllMetadata: async () => {
    set({ error: null });
    try {
      await QueueUpdateMetadata();
    } catch (err: any) {
      set({ error: err.message || String(err) });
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

  exportWizardTasks: async (format: string) => {
    try {
      const { unmanagedTasks } = get();
      return await ExportWizardTasks(unmanagedTasks as any, format);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return "";
    }
  },

  importAddons: async () => {
    set({ error: null });
    try {
      await QueueImportAddons();
      return 0; // The operation is now queued and returns immediately
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return 0;
    }
  },

  removeAddon: async (id: string, removeVars: boolean = false) => {
    set((state) => ({ isInstalling: { ...state.isInstalling, [id]: true }, error: null }));
    try {
      await QueueRemove([id], removeVars);
    } catch (err: any) {
      set((state) => ({
        error: err.message || String(err),
        isInstalling: { ...state.isInstalling, [id]: false }
      }));
    }
  },

  removeAddons: async (ids: string[], removeVars: boolean = false) => {
    set((state) => {
      const updates = { ...state.isInstalling };
      for (const id of ids) {
        updates[id] = true;
      }
      return { isInstalling: updates, error: null };
    });
    try {
      await QueueRemove(ids, removeVars);
    } catch (err: any) {
      set((state) => {
        const updates = { ...state.isInstalling };
        for (const id of ids) {
          updates[id] = false;
        }
        return { isInstalling: updates, error: err.message || String(err) };
      });
    }
  },

  reinstallAddon: async (id: string, removeVars: boolean = false) => {
    set((state) => ({ isInstalling: { ...state.isInstalling, [id]: true }, error: null }));
    try {
      await QueueReinstall(id, removeVars);
    } catch (err: any) {
      set((state) => ({
        error: err.message || String(err),
        isInstalling: { ...state.isInstalling, [id]: false }
      }));
    }
  },

  openLocalFolder: async (folderName: string) => {
    set({ error: null });
    try {
      await OpenLocalFolder(folderName);
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  openBrowserURL: (url: string) => {
    BrowserOpenURL(url);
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

  getAddonDetails: async (urlOrID: string) => {
    try {
      return await GetAddonDetails(urlOrID);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  fetchDependencyGraph: async () => {
    set({ error: null });
    try {
      const graph = await GetDependencyGraph();
      set({ dependencyGraph: graph });
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  updateAll: async () => {
    set({ error: null });
    try {
      const { updates } = get();
      const ids = updates.map((u) => u.id);
      await UpdateAllAddons(ids);
      // Remove all updates since they are queued
      set({ updates: [] });
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  ignoreUpdate: async (id: string, ignore: boolean) => {
    set({ error: null });
    try {
      await IgnoreUpdate(id, ignore);
      // Remove from updates list if ignoring
      if (ignore) {
        set((state) => ({ updates: state.updates.filter(u => u.id !== id) }));
      }
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  setAddonEnabled: async (folderName: string, enabled: boolean) => {
    set({ error: null });
    try {
      await SetAddonEnabled(folderName, enabled);
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  initAddonListener: () => {
    EventsOn('analyze-unmanaged-complete', (tasks: UnmanagedMatchTask[]) => {
      set({ unmanagedTasks: tasks || [], isWizardOpen: true, isAnalyzingUnmanaged: false });
    });

    EventsOn('addon-state-changed', (updatedAddon: domain.Addon) => {
      set((state) => {
        if (updatedAddon.status === 'Uninstalled') {
          return { installed: state.installed.filter(a => a.installed_path !== updatedAddon.installed_path && a.metadata.id !== updatedAddon.metadata.id) };
        }
        
        const exists = state.installed.find(a => a.installed_path === updatedAddon.installed_path);
        if (exists) {
          return { installed: state.installed.map(a => a.installed_path === updatedAddon.installed_path ? updatedAddon : a) };
        } else {
          return { installed: [...state.installed, updatedAddon] };
        }
      });
    });
    EventsOn('queue-task-finished', () => {
      set({ isInstalling: {} });
      get().fetchInstalled();
    });
    EventsOn('update-found', (update: domain.AddonMetadata) => {
      set((state) => {
        // Prevent duplicates
        if (!state.updates.find(u => u.id === update.id)) {
          return { updates: [...state.updates, update] };
        }
        return state;
      });
    });
    EventsOn('update-check-finished', () => {
      set({ isScanningUpdates: false });
    });
  }
}));
