import { create } from "zustand";
import { domain, manager, esoui } from "../../wailsjs/go/models";
import { EventsOn, EventsOff, LogError } from "../../wailsjs/runtime/runtime";
import { toast } from "react-hot-toast";
import { useSettingsStore } from "./settingsStore";
import { useProfileStore } from "./profileStore";
import { isPrivacyServiceEnabled } from "../privacy/registry";
import {
  ListInstalledAddons,
  SearchAddons,
  OpenLocalFolder,
  LinkUnmanagedAddon,
  UnlinkAddon,
  RelinkAllAddons,
  ExportAddons,
  GetAddonsExport,
  SearchDependency,
  GetDependencyGraph,
  GetOrphanCandidates,
  IgnoreUpdate,
  UpdateAllAddons,
  QueueUpdateCheck,
  QueueAnalyzeUnmanaged,
  GetAddonDetails,
  QueueDownload,
  QueueRemove,
  QueueReinstall,
  QueueImportAddons,
  PreviewImportAddons,
  QueueImportSelected,
  QueueAutoLink,
  QueueResolveDependencies,
  QueueUpdateMetadata,
  ExportWizardTasks,
  SetAddonEnabled,
  SetAddonEnabledForScope,
  ListInstalledAddonsForScope,
  GetAddonScopes,
  SaveAccountScopes,
  SetScopeHidden,
  CopyScopeSettings,
  GetCategories,
  BrowseAddons,
  GetProviders,
  FollowAuthor,
  UnfollowAuthor,
  GetFollowedAuthors,
  GetAuthorAddons,
  LinkAuthors,
  ParseShareLink,
  PreviewSharedAddons,
  SetAddonTags,
  SetAddonsEnabledByTagForScope,
} from "../../wailsjs/go/main/App";
import { BrowserOpenURL } from "../../wailsjs/runtime/runtime";
import {
  buildInstalledDependencyKeys,
  isDependencySatisfied,
} from "../utils/dependencies";

export type AddonExportFormat = "json" | "csv" | "markdown";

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
  browsedAddons: domain.AddonMetadata[];
  updates: domain.AddonMetadata[];
  categories: domain.Category[];
  providers: domain.ProviderInfo[];
  selectedProvider: string;
  dependencyGraph?: domain.DependencyGraph;
  isLoading: boolean;
  isScanningUpdates: boolean;
  isInstalling: Record<string, boolean>; // id -> true
  upgradingAddons: Record<string, boolean>; // id -> true
  error: string | null;
  unmanagedTasks: UnmanagedMatchTask[];
  isWizardOpen: boolean;
  isAnalyzingUnmanaged: boolean;
  activeAddonDetails: domain.Addon | domain.AddonMetadata | null;
  searchQuery: string;
  depModal: {
    isOpen: boolean;
    addonName: string;
    dependencies: {
      metadata: domain.AddonMetadata;
      status: "installed" | "available";
      requestedName?: string;
    }[];
    isUrlInstall: boolean;
    urlOrId: string;
    hasParentAddon: boolean;
  };

  // Actions
  setSearchQuery: (query: string) => void;
  setActiveAddonDetails: (
    addon: domain.Addon | domain.AddonMetadata | null,
  ) => void;
  resolveSingleConflict: (addon: domain.Addon) => void;
  queueAnalyzeUnmanaged: () => Promise<void>;
  setWizardOpen: (open: boolean) => void;
  fetchInstalled: () => Promise<void>;
  fetchCatalog: (query?: string) => Promise<void>;
  browseCatalog: (category?: string) => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchProviders: () => Promise<void>;
  setSelectedProvider: (id: string) => void;
  fetchDependencyGraph: () => Promise<void>;
  checkUpdates: (force?: boolean) => Promise<void>;
  installAddon: (id: string) => Promise<void>;
  installFromURL: (url: string) => Promise<void>;
  linkUnmanagedAddon: (folderName: string, url: string) => Promise<void>;
  unlinkAddon: (folderOrId: string) => Promise<void>;
  autoLinkUnmanaged: () => Promise<number>;
  relinkAllAddons: () => Promise<void>;
  exportAddons: (format: AddonExportFormat) => Promise<string>;
  getAddonsExport: (format: AddonExportFormat) => Promise<string>;
  exportWizardTasks: (format: string) => Promise<string>;
  importAddons: () => Promise<number>;
  previewImportAddons: () => Promise<domain.Addon[] | null>;
  queueImportSelected: (ids: string[]) => Promise<void>;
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
  setAddonTags: (
    addonKey: string,
    tags: string[],
    syncAffectedProfiles?: boolean,
  ) => Promise<manager.AddonTagUpdateResult>;
  setAddonsEnabledByTag: (tag: string, enabled: boolean) => Promise<string[]>;
  updateAllMetadata: () => Promise<void>;
  scopes: domain.AddonScopes | null;
  activeScope: string;
  syncCharacters: boolean;
  fetchScopes: () => Promise<void>;
  setActiveScope: (scope: string) => Promise<void>;
  setSyncCharacters: (sync: boolean) => void;
  saveAccountScopes: (
    customAccounts: domain.AccountScope[],
    hiddenScopes: string[],
  ) => Promise<void>;
  setScopeHidden: (scopeKey: string, hidden: boolean) => Promise<void>;
  copyScopeSettings: (
    sourceScope: string,
    targetScope: string,
    syncCharacters?: boolean,
  ) => Promise<void>;
  openDependencyModal: (
    urlOrId: string,
    searchAddon?: domain.AddonMetadata,
  ) => Promise<void>;
  openSingleDependencyModal: (depName: string) => Promise<void>;
  openMissingDependenciesModal: (deps: string[]) => Promise<void>;
  closeDependencyModal: () => void;
  setDependencyModalMetadata: (
    index: number,
    metadata: domain.AddonMetadata,
  ) => void;
  installWithDependencies: () => Promise<void>;
  installOnly: () => Promise<void>;
  initAddonListener: () => void;

  followedAuthors: domain.FollowedAuthor[];
  fetchFollowedAuthors: () => Promise<void>;
  followAuthor: (providerName: string, authorName: string) => Promise<void>;
  unfollowAuthor: (providerName: string, authorName: string) => Promise<void>;
  getAuthorAddons: (
    providerName: string,
    authorName: string,
  ) => Promise<domain.AddonMetadata[]>;
  isFollowingAuthor: (providerName: string, authorName: string) => boolean;

  authorModal: {
    isOpen: boolean;
    name: string;
    provider: string;
  };
  openAuthorModal: (name: string, provider: string) => void;
  closeAuthorModal: () => void;

  uninstallModal: {
    isOpen: boolean;
    addon: domain.Addon | domain.AddonMetadata | null;
    folderName?: string;
    orphanCandidates: domain.Addon[];
    isLoadingCandidates: boolean;
  };
  openUninstallModal: (
    addon: domain.Addon | domain.AddonMetadata,
    folderName?: string,
  ) => Promise<void>;
  closeUninstallModal: () => void;

  importWizardAddons: domain.Addon[] | null;
  importWizardOptions: {
    title?: string;
    subtitle?: string;
    confirmText?: string;
  } | null;
  setImportWizardAddons: (
    addons: domain.Addon[] | null,
    options?: {
      title?: string;
      subtitle?: string;
      confirmText?: string;
    } | null,
  ) => void;
  openShareLink: (rawLink: string) => Promise<void>;
}

export const useAddonStore = create<AddonState>((set, get) => ({
  installed: [],
  catalog: [],
  browsedAddons: [],
  updates: [],
  categories: [],
  providers: [],
  followedAuthors: [],
  authorModal: {
    isOpen: false,
    name: "",
    provider: "",
  },
  uninstallModal: {
    isOpen: false,
    addon: null,
    folderName: undefined,
    orphanCandidates: [],
    isLoadingCandidates: false,
  },
  importWizardAddons: null,
  importWizardOptions: null,
  setImportWizardAddons: (
    addons: domain.Addon[] | null,
    options: {
      title?: string;
      subtitle?: string;
      confirmText?: string;
    } | null = null,
  ) => set({ importWizardAddons: addons, importWizardOptions: options }),
  openShareLink: async (rawLink: string) => {
    const trimmed = (rawLink || "").trim().replace(/^["']|["']$/g, "");
    if (!trimmed) return;

    let decoded = trimmed;
    try {
      decoded = decodeURIComponent(trimmed);
    } catch (e) {
      // Ignore decode error
    }

    try {
      const payload = await ParseShareLink(trimmed).catch(async () => {
        return await ParseShareLink(decoded);
      });

      if (
        payload.kind === "list" &&
        payload.addon_ids &&
        payload.addon_ids.length > 0
      ) {
        toast("Opening shared addon list...", { icon: "📦" });
        const addons = await PreviewSharedAddons(payload.addon_ids);
        if (addons && addons.length > 0) {
          get().setImportWizardAddons(addons, {
            title: "Shared Addon List",
            subtitle:
              "Review and select addons from the shared list to install",
            confirmText: "Install Selected",
          });
        } else {
          toast.error("No valid addons found in the shared link.");
        }
        return;
      }

      if (payload.kind === "addon" && payload.addon_id) {
        const addonId = payload.addon_id;
        let installed = get().installed;
        if (installed.length === 0) {
          try {
            await get().fetchInstalled();
            installed = get().installed;
          } catch (err) {
            LogError(`Failed to fetch installed addons: ${err}`);
          }
        }

        const installedAddon = installed.find(
          (a) =>
            a.metadata?.id === addonId ||
            a.metadata?.id === `mundus:${addonId}` ||
            a.metadata?.id === addonId.replace(/^mundus:/, ""),
        );

        if (installedAddon) {
          toast.success("Addon is already installed. Opening details...");
          get().setActiveAddonDetails(installedAddon);
          window.location.hash = "#/installed";
        } else {
          toast("Installing addon from share link...", { icon: "📦" });
          window.location.hash = "#/browse";
          const details = await GetAddonDetails(addonId);
          get().setActiveAddonDetails(details);
          await get().openDependencyModal(addonId, details);
        }
        return;
      }
    } catch (err: any) {
      LogError(`Failed to open share link: ${err}`);
      toast.error(`Failed to open share link: ${err?.message || String(err)}`);
    }
  },
  selectedProvider: "",
  dependencyGraph: undefined,
  isLoading: false,
  isScanningUpdates: false,
  isInstalling: {},
  upgradingAddons: {},
  error: null,
  unmanagedTasks: [],
  isWizardOpen: false,
  isAnalyzingUnmanaged: false,
  activeAddonDetails: null,
  searchQuery: "",
  depModal: {
    isOpen: false,
    addonName: "",
    dependencies: [],
    isUrlInstall: false,
    urlOrId: "",
    hasParentAddon: false,
  },
  scopes: null,
  activeScope: "",
  syncCharacters: localStorage.getItem("mundus_sync_characters") !== "false",

  setSearchQuery: (query: string) => set({ searchQuery: query }),

  openAuthorModal: (name: string, provider: string) => {
    set({
      activeAddonDetails: null,
      authorModal: {
        isOpen: true,
        name,
        provider,
      },
    });
  },

  closeAuthorModal: () => {
    set({
      authorModal: {
        isOpen: false,
        name: "",
        provider: "",
      },
    });
  },

  openUninstallModal: async (addon, folderName) => {
    set({
      uninstallModal: {
        isOpen: true,
        addon,
        folderName,
        orphanCandidates: [],
        isLoadingCandidates: true,
      },
    });

    const id =
      (addon as domain.AddonMetadata)?.id ||
      (addon as domain.Addon)?.metadata?.id ||
      folderName ||
      "";

    try {
      if (id) {
        const candidates = await GetOrphanCandidates([id]);
        const current = get().uninstallModal;
        if (current.isOpen && current.addon === addon) {
          set({
            uninstallModal: {
              ...current,
              orphanCandidates: candidates || [],
              isLoadingCandidates: false,
            },
          });
        }
      } else {
        set((state) => ({
          uninstallModal: {
            ...state.uninstallModal,
            isLoadingCandidates: false,
          },
        }));
      }
    } catch (err: any) {
      console.error("Failed to fetch orphan candidates:", err);
      set((state) => ({
        uninstallModal: {
          ...state.uninstallModal,
          isLoadingCandidates: false,
        },
      }));
    }
  },

  closeUninstallModal: () => {
    set({
      uninstallModal: {
        isOpen: false,
        addon: null,
        folderName: undefined,
        orphanCandidates: [],
        isLoadingCandidates: false,
      },
    });
  },

  setActiveAddonDetails: (addon: domain.Addon | domain.AddonMetadata | null) =>
    set({ activeAddonDetails: addon }),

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
    const folderName = addon.installed_path.split(/[\\/]/).pop() || "";

    // Convert AddonMetadata conflicts into MatchScore[]
    const matches: MatchScore[] = (addon.metadata.conflicts || []).map((c) => {
      // Create a dummy esoui.APIAddon from the metadata conflict
      const apiAddon = new esoui.APIAddon({
        id: c.id,
        name: c.name,
        author: c.author,
        category: c.category,
      });
      // Set the Wails-generated capitalized fields manually
      apiAddon.UID = c.id;
      apiAddon.UIName = c.name;
      apiAddon.UIAuthorName = c.author;
      apiAddon.UICATID = c.category;

      return {
        addon: apiAddon,
        ratio: 0.8, // Arbitrary manual confidence for single conflict items
      };
    });

    const task: UnmanagedMatchTask = {
      folderName,
      title: addon.metadata.name,
      author: addon.metadata.author,
      version: addon.metadata.version,
      description: addon.metadata.description,
      matches,
    };

    set({
      unmanagedTasks: [task],
      isWizardOpen: true,
      isAnalyzingUnmanaged: false,
    });
  },

  fetchInstalled: async () => {
    set({ isLoading: true, error: null });
    try {
      const scope = get().activeScope;
      const installed = await ListInstalledAddonsForScope(scope);
      set({ installed: installed || [], isLoading: false });
      get().fetchFollowedAuthors();
      get().fetchScopes();
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  fetchScopes: async () => {
    try {
      const scopes = await GetAddonScopes();
      set({ scopes });
    } catch (err: any) {
      console.warn("Failed to fetch addon scopes:", err);
    }
  },

  setActiveScope: async (scope: string) => {
    set({ activeScope: scope });
    await get().fetchInstalled();
  },

  setSyncCharacters: (sync: boolean) => {
    localStorage.setItem("mundus_sync_characters", String(sync));
    set({ syncCharacters: sync });
  },

  saveAccountScopes: async (
    customAccounts: domain.AccountScope[],
    hiddenScopes: string[],
  ) => {
    try {
      await SaveAccountScopes(customAccounts, hiddenScopes);
      await get().fetchScopes();
      const updatedScopes = get().scopes;
      const currentActive = get().activeScope;
      if (currentActive && updatedScopes) {
        const isCurrentHidden =
          (updatedScopes.accounts || []).some(
            (a) => a.key.toLowerCase() === currentActive.toLowerCase() && a.is_hidden,
          ) ||
          (updatedScopes.characters || []).some(
            (c) => c.key.toLowerCase() === currentActive.toLowerCase() && c.is_hidden,
          );
        if (isCurrentHidden) {
          set({ activeScope: "" });
        }
      }
      await Promise.all([
        get().fetchInstalled(),
        useProfileStore.getState().fetchProfiles(),
        useSettingsStore.getState().fetchConfig(),
      ]);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  setScopeHidden: async (scopeKey: string, hidden: boolean) => {
    try {
      await SetScopeHidden(scopeKey, hidden);
      if (
        hidden &&
        get().activeScope.toLowerCase() === scopeKey.toLowerCase()
      ) {
        set({ activeScope: "" });
      }
      await Promise.all([
        get().fetchScopes(),
        get().fetchInstalled(),
        useProfileStore.getState().fetchProfiles(),
        useSettingsStore.getState().fetchConfig(),
      ]);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  copyScopeSettings: async (
    sourceScope: string,
    targetScope: string,
    syncCharacters: boolean = true,
  ) => {
    try {
      await CopyScopeSettings(sourceScope, targetScope, syncCharacters);
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  fetchCategories: async () => {
    const { selectedProvider, providers } = get();
    const providerInfo =
      providers.find((p) => p.id === selectedProvider) ||
      domain.ProviderInfo.createFrom({ id: selectedProvider, name: "" });
    try {
      const categories = await GetCategories(providerInfo);
      set({ categories: categories || [] });
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  fetchProviders: async () => {
    try {
      const providers = await GetProviders();
      const defaultProv =
        providers?.find((p: any) => p.is_default)?.id ||
        providers?.[0]?.id ||
        "";
      set({
        providers: providers || [],
        selectedProvider: defaultProv,
      });
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  setSelectedProvider: (id: string) => {
    set({ selectedProvider: id });
  },

  fetchCatalog: async (query = "") => {
    const { selectedProvider, providers } = get();
    const providerInfo =
      providers.find((p) => p.id === selectedProvider) ||
      domain.ProviderInfo.createFrom({ id: selectedProvider, name: "" });
    set({ isLoading: true, error: null });
    try {
      const catalog = await SearchAddons(query, providerInfo);
      set({ catalog: catalog || [], isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  browseCatalog: async (category = "") => {
    const { selectedProvider, providers } = get();
    const providerInfo =
      providers.find((p) => p.id === selectedProvider) ||
      domain.ProviderInfo.createFrom({ id: selectedProvider, name: "" });
    set({ isLoading: true, error: null });
    try {
      const browsed = await BrowseAddons(category, providerInfo);
      set({ browsedAddons: browsed || [], isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  checkUpdates: async (force: boolean = true) => {
    // Don't clear existing updates — keep showing them while the new scan runs.
    set({ isScanningUpdates: true, error: null });
    try {
      await QueueUpdateCheck(force);
      // State is now updated via events ("update-found" per addon, then "updates-ready" at the end)
    } catch (err: any) {
      set({ error: err.message || String(err), isScanningUpdates: false });
    }
  },

  installAddon: async (id: string) => {
    const isUpdate = get().updates.some((u) => u.id === id);
    set((state) => ({
      isInstalling: { ...state.isInstalling, [id]: true },
      upgradingAddons: isUpdate
        ? { ...state.upgradingAddons, [id]: true }
        : state.upgradingAddons,
      updates: state.updates.filter((u) => u.id !== id),
      error: null,
    }));
    try {
      await QueueDownload(id);
    } catch (err: any) {
      set((state) => {
        const nextUpgrading = { ...state.upgradingAddons };
        delete nextUpgrading[id];
        return {
          error: err.message || String(err),
          isInstalling: { ...state.isInstalling, [id]: false },
          upgradingAddons: nextUpgrading,
        };
      });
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

  unlinkAddon: async (folderOrId: string) => {
    set({ isLoading: true, error: null });
    try {
      await UnlinkAddon(folderOrId);
      await get().fetchInstalled();
      toast.success("Addon unlinked successfully");
    } catch (err: any) {
      const msg = err.message || String(err);
      set({ error: msg, isLoading: false });
      toast.error(`Failed to unlink addon: ${msg}`);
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

  exportAddons: async (format: AddonExportFormat) => {
    try {
      return await ExportAddons(format);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return "";
    }
  },

  getAddonsExport: async (format: AddonExportFormat) => {
    try {
      return await GetAddonsExport(format);
    } catch (err: any) {
      const msg = err?.message || String(err);
      set({ error: msg });
      throw err;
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

  previewImportAddons: async () => {
    set({ error: null });
    try {
      const addons = await PreviewImportAddons();
      return addons || null;
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  queueImportSelected: async (ids: string[]) => {
    set({ error: null });
    try {
      await QueueImportSelected(ids);
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  removeAddon: async (id: string, removeVars: boolean = false) => {
    set((state) => ({
      isInstalling: { ...state.isInstalling, [id]: true },
      error: null,
    }));
    try {
      await QueueRemove([id], removeVars);
    } catch (err: any) {
      set((state) => ({
        error: err.message || String(err),
        isInstalling: { ...state.isInstalling, [id]: false },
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
    set((state) => ({
      isInstalling: { ...state.isInstalling, [id]: true },
      error: null,
    }));
    try {
      await QueueReinstall(id, removeVars);
    } catch (err: any) {
      set((state) => ({
        error: err.message || String(err),
        isInstalling: { ...state.isInstalling, [id]: false },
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
    const { updates } = get();
    const ids = updates.map((u) => u.id).filter(Boolean);
    const newUpgrading = { ...get().upgradingAddons };
    const newInstalling = { ...get().isInstalling };
    ids.forEach((id) => {
      newUpgrading[id] = true;
      newInstalling[id] = true;
    });
    set({
      upgradingAddons: newUpgrading,
      isInstalling: newInstalling,
      updates: [],
    });
    try {
      await UpdateAllAddons(ids);
    } catch (err: any) {
      const rolledBackUpgrading = { ...get().upgradingAddons };
      const rolledBackInstalling = { ...get().isInstalling };
      ids.forEach((id) => {
        delete rolledBackUpgrading[id];
        delete rolledBackInstalling[id];
      });
      set({
        error: err.message || String(err),
        upgradingAddons: rolledBackUpgrading,
        isInstalling: rolledBackInstalling,
      });
    }
  },

  ignoreUpdate: async (id: string, ignore: boolean) => {
    set({ error: null });
    try {
      await IgnoreUpdate(id, ignore);
      // Remove from updates list if ignoring
      if (ignore) {
        set((state) => ({ updates: state.updates.filter((u) => u.id !== id) }));
      }
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  setAddonEnabled: async (folderName: string, enabled: boolean) => {
    set({ error: null });
    // Optimistically update installed state and active details
    set((state) => {
      const updatedInstalled = state.installed.map((a) => {
        const base = a.installed_path
          ? a.installed_path.split(/[\\/]/).pop() || ""
          : "";
        if (
          base === folderName ||
          a.metadata?.id === folderName ||
          a.metadata?.name === folderName
        ) {
          return domain.Addon.createFrom({ ...a, is_enabled: enabled });
        }
        return a;
      });

      let updatedDetails = state.activeAddonDetails;
      if (updatedDetails) {
        const d = updatedDetails as any;
        const dBase = d.installed_path
          ? d.installed_path.split(/[\\/]/).pop() || ""
          : "";
        const dId = d.id || d.metadata?.id;
        const dName = d.name || d.metadata?.name;
        if (
          dBase === folderName ||
          dId === folderName ||
          dName === folderName
        ) {
          updatedDetails = { ...d, is_enabled: enabled } as any;
        }
      }

      return {
        installed: updatedInstalled,
        activeAddonDetails: updatedDetails,
      };
    });

    try {
      const { activeScope, syncCharacters } = get();
      await SetAddonEnabledForScope(
        folderName,
        enabled,
        activeScope,
        syncCharacters,
      );
      await get().fetchInstalled();
    } catch (err: any) {
      set({ error: err.message || String(err) });
      // Re-fetch to rollback optimistic update on error
      await get().fetchInstalled();
      throw err;
    }
  },

  setAddonTags: async (
    addonKey: string,
    tags: string[],
    syncAffectedProfiles: boolean = false,
  ) => {
    set({ error: null });
    try {
      const res = await SetAddonTags(addonKey, tags, syncAffectedProfiles);
      const canonicalFolder = (res.addon_folder || addonKey).toLowerCase();
      set((state) => {
        const updatedInstalled = state.installed.map((a) => {
          const base = a.installed_path
            ? a.installed_path.split(/[\\/]/).pop() || ""
            : "";
          if (
            base.toLowerCase() === canonicalFolder ||
            a.metadata?.id === addonKey ||
            a.metadata?.name === addonKey
          ) {
            return domain.Addon.createFrom({
              ...a,
              tags: res.tags || [],
              source_tags:
                res.source_tags && res.source_tags.length > 0
                  ? res.source_tags
                  : a.source_tags,
            });
          }
          return a;
        });

        let updatedDetails = state.activeAddonDetails;
        if (updatedDetails) {
          const d = updatedDetails as any;
          const dBase = d.installed_path
            ? d.installed_path.split(/[\\/]/).pop() || ""
            : "";
          const dId = d.id || d.metadata?.id;
          const dName = d.name || d.metadata?.name;
          if (
            dBase.toLowerCase() === canonicalFolder ||
            dId === addonKey ||
            dName === addonKey
          ) {
            updatedDetails = {
              ...d,
              tags: res.tags || [],
              source_tags:
                res.source_tags && res.source_tags.length > 0
                  ? res.source_tags
                  : d.source_tags,
            } as any;
          }
        }

        return {
          installed: updatedInstalled,
          activeAddonDetails: updatedDetails,
        };
      });
      await get().fetchInstalled();
      if (
        (res.affected_profiles && res.affected_profiles.length > 0) ||
        (res.synced_profiles && res.synced_profiles.length > 0)
      ) {
        await useProfileStore.getState().fetchProfiles();
      }
      return res;
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  setAddonsEnabledByTag: async (tag: string, enabled: boolean) => {
    set({ error: null });
    try {
      const { activeScope, syncCharacters } = get();
      const updated = await SetAddonsEnabledByTagForScope(
        tag,
        enabled,
        activeScope,
        syncCharacters,
      );
      await get().fetchInstalled();
      toast.success(
        `${enabled ? "Enabled" : "Disabled"} ${updated.length} addon${updated.length === 1 ? "" : "s"} tagged "${tag}"`,
      );
      return updated;
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  openDependencyModal: async (
    urlOrId: string,
    searchAddon?: domain.AddonMetadata,
  ) => {
    set({ error: null });
    const { getAddonDetails, installed, searchDependency } = get();

    try {
      // 1. Get details and dependencies
      const addonDetails = await getAddonDetails(urlOrId);

      if (
        !addonDetails.dependencies ||
        addonDetails.dependencies.length === 0
      ) {
        // No dependencies, install directly
        if (searchAddon) {
          await get().installAddon(addonDetails.id);
        } else {
          await QueueDownload(urlOrId);
        }
        return;
      }

      // 2. Resolve each dependency
      const installedKeys = buildInstalledDependencyKeys(installed);
      const resolvedDeps: {
        metadata: domain.AddonMetadata;
        status: "installed" | "available";
        requestedName?: string;
      }[] = [];

      for (const depName of addonDetails.dependencies) {
        const satisfied = isDependencySatisfied(depName, installedKeys);
        if (satisfied) {
          const matchedInstalled = installed.find((inst) => {
            const folder = inst.installed_path
              ? inst.installed_path.split(/[\\/]/).pop() || ""
              : "";
            return (
              inst.metadata?.name?.toLowerCase() === depName.toLowerCase() ||
              inst.manifest_name?.toLowerCase() === depName.toLowerCase() ||
              folder.toLowerCase() === depName.toLowerCase()
            );
          });
          resolvedDeps.push({
            metadata:
              matchedInstalled?.metadata ||
              domain.AddonMetadata.createFrom({
                id: "",
                name: depName,
                author: "Unknown",
                version: "Installed",
                description: "",
                dependencies: [],
              }),
            status: "installed",
            requestedName: depName,
          });
        } else {
          // Missing: Search catalog
          try {
            const res = await searchDependency(depName);
            if (res.results && res.results.length > 0) {
              const bestMatch =
                res.results.find((r) => r.UID === res.best_match_id) ||
                res.results[0];
              resolvedDeps.push({
                metadata: domain.AddonMetadata.createFrom({
                  id: bestMatch.UID,
                  name: bestMatch.UIName,
                  author: bestMatch.UIAuthorName,
                  version: bestMatch.UIVersion,
                  description: bestMatch.UIDescription,
                  dependencies: [],
                }),
                status: "available",
                requestedName: depName,
              });
            } else {
              // Not found in catalog
              resolvedDeps.push({
                metadata: domain.AddonMetadata.createFrom({
                  id: "",
                  name: depName,
                  author: "Unknown",
                  version: "N/A",
                  description: "Dependency not found in catalog.",
                  dependencies: [],
                }),
                status: "available",
                requestedName: depName,
              });
            }
          } catch {
            resolvedDeps.push({
              metadata: domain.AddonMetadata.createFrom({
                id: "",
                name: depName,
                author: "Unknown",
                version: "N/A",
                description: "Failed to search dependency.",
                dependencies: [],
              }),
              status: "available",
              requestedName: depName,
            });
          }
        }
      }

      // 3. Open confirmation modal if there are missing dependencies
      const allSatisfied = resolvedDeps.every((d) => d.status === "installed");
      if (allSatisfied) {
        if (searchAddon) {
          await get().installAddon(addonDetails.id);
        } else {
          await QueueDownload(urlOrId);
        }
        return;
      }

      set({
        depModal: {
          isOpen: true,
          addonName: addonDetails.name || "",
          dependencies: resolvedDeps,
          isUrlInstall: !searchAddon,
          urlOrId: urlOrId,
          hasParentAddon: true,
        },
      });
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  openSingleDependencyModal: async (depName: string) => {
    set({ error: null });
    const { searchDependency } = get();

    try {
      let resolvedDep: {
        metadata: domain.AddonMetadata;
        status: "installed" | "available";
        requestedName?: string;
      };

      try {
        const res = await searchDependency(depName);
        if (res.results && res.results.length > 0) {
          const bestMatch =
            res.results.find((r) => r.UID === res.best_match_id) ||
            res.results[0];
          resolvedDep = {
            metadata: domain.AddonMetadata.createFrom({
              id: bestMatch.UID,
              name: bestMatch.UIName,
              author: bestMatch.UIAuthorName,
              version: bestMatch.UIVersion,
              description: bestMatch.UIDescription,
              dependencies: [],
            }),
            status: "available",
            requestedName: depName,
          };
        } else {
          resolvedDep = {
            metadata: domain.AddonMetadata.createFrom({
              id: "",
              name: depName,
              author: "Unknown",
              version: "N/A",
              description: "Dependency not found in catalog.",
              dependencies: [],
            }),
            status: "available",
            requestedName: depName,
          };
        }
      } catch {
        resolvedDep = {
          metadata: domain.AddonMetadata.createFrom({
            id: "",
            name: depName,
            author: "Unknown",
            version: "N/A",
            description: "Failed to search dependency.",
            dependencies: [],
          }),
          status: "available",
          requestedName: depName,
        };
      }

      set({
        depModal: {
          isOpen: true,
          addonName: depName,
          dependencies: [resolvedDep],
          isUrlInstall: false,
          urlOrId: resolvedDep.metadata.id,
          hasParentAddon: false,
        },
      });
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  openMissingDependenciesModal: async (deps: string[]) => {
    set({ error: null });
    const { searchDependency, installed } = get();

    try {
      const installedKeys = buildInstalledDependencyKeys(installed);
      const resolvedDeps: {
        metadata: domain.AddonMetadata;
        status: "installed" | "available";
        requestedName?: string;
      }[] = [];

      for (const depName of deps) {
        const satisfied = isDependencySatisfied(depName, installedKeys);
        if (satisfied) {
          const matchedInstalled = installed.find((inst) => {
            const folder = inst.installed_path
              ? inst.installed_path.split(/[\\/]/).pop() || ""
              : "";
            return (
              inst.metadata?.name?.toLowerCase() === depName.toLowerCase() ||
              inst.manifest_name?.toLowerCase() === depName.toLowerCase() ||
              folder.toLowerCase() === depName.toLowerCase()
            );
          });
          resolvedDeps.push({
            metadata:
              matchedInstalled?.metadata ||
              domain.AddonMetadata.createFrom({
                id: "",
                name: depName,
                author: "Unknown",
                version: "Installed",
                description: "",
                dependencies: [],
              }),
            status: "installed",
            requestedName: depName,
          });
        } else {
          // Missing: Search catalog
          try {
            const res = await searchDependency(depName);
            if (res.results && res.results.length > 0) {
              const bestMatch =
                res.results.find((r) => r.UID === res.best_match_id) ||
                res.results[0];
              resolvedDeps.push({
                metadata: domain.AddonMetadata.createFrom({
                  id: bestMatch.UID,
                  name: bestMatch.UIName,
                  author: bestMatch.UIAuthorName,
                  version: bestMatch.UIVersion,
                  description: bestMatch.UIDescription,
                  dependencies: [],
                }),
                status: "available",
                requestedName: depName,
              });
            } else {
              resolvedDeps.push({
                metadata: domain.AddonMetadata.createFrom({
                  id: "",
                  name: depName,
                  author: "Unknown",
                  version: "N/A",
                  description: "Dependency not found in catalog.",
                  dependencies: [],
                }),
                status: "available",
                requestedName: depName,
              });
            }
          } catch {
            resolvedDeps.push({
              metadata: domain.AddonMetadata.createFrom({
                id: "",
                name: depName,
                author: "Unknown",
                version: "N/A",
                description: "Failed to search dependency.",
                dependencies: [],
              }),
              status: "available",
              requestedName: depName,
            });
          }
        }
      }

      set({
        depModal: {
          isOpen: true,
          addonName: "Missing Dependencies",
          dependencies: resolvedDeps,
          isUrlInstall: false,
          urlOrId: "",
          hasParentAddon: false,
        },
      });
    } catch (err: any) {
      set({ error: err.message || String(err) });
      throw err;
    }
  },

  closeDependencyModal: () => {
    set({
      depModal: {
        isOpen: false,
        addonName: "",
        dependencies: [],
        isUrlInstall: false,
        urlOrId: "",
        hasParentAddon: false,
      },
    });
  },

  setDependencyModalMetadata: (
    index: number,
    metadata: domain.AddonMetadata,
  ) => {
    const { depModal, installed } = get();
    if (!depModal) return;
    const updatedDeps = [...depModal.dependencies];

    const isInstalled = installed.some(
      (inst) => inst.metadata?.id === metadata.id,
    );
    updatedDeps[index] = {
      ...updatedDeps[index],
      metadata,
      status: isInstalled ? "installed" : "available",
      requestedName: updatedDeps[index]?.requestedName,
    };

    let newUrlOrId = depModal.urlOrId;
    if (
      !depModal.hasParentAddon &&
      depModal.dependencies.length === 1 &&
      index === 0
    ) {
      newUrlOrId = metadata.id;
    }

    set({
      depModal: {
        ...depModal,
        dependencies: updatedDeps,
        urlOrId: newUrlOrId,
      },
    });
  },

  installWithDependencies: async () => {
    const { depModal, installAddon } = get();
    if (!depModal) return;

    // 1. Install/queue missing dependencies
    const missingDeps = depModal.dependencies.filter(
      (d) => d.status === "available" && d.metadata.id,
    );

    if (depModal.isUrlInstall) {
      for (const dep of missingDeps) {
        await QueueDownload(dep.metadata.id);
      }
      await QueueDownload(depModal.urlOrId);
    } else {
      // Deduplicate: if a missing dep is the main addon itself (e.g. single dep resolve)
      const mainId = depModal.urlOrId;
      for (const dep of missingDeps) {
        if (dep.metadata.id !== mainId) {
          await QueueDownload(dep.metadata.id);
        }
      }
      if (mainId) {
        await installAddon(mainId);
      }
    }

    get().closeDependencyModal();
  },

  installOnly: async () => {
    const { depModal, installAddon } = get();
    if (!depModal) return;

    if (depModal.isUrlInstall) {
      await QueueDownload(depModal.urlOrId);
    } else if (depModal.urlOrId) {
      await installAddon(depModal.urlOrId);
    }

    get().closeDependencyModal();
  },

  fetchFollowedAuthors: async () => {
    try {
      const followed = await GetFollowedAuthors();
      set({ followedAuthors: followed || [] });
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  followAuthor: async (providerName: string, authorName: string) => {
    try {
      await FollowAuthor(providerName, authorName);
      await get().fetchFollowedAuthors();
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  unfollowAuthor: async (providerName: string, authorName: string) => {
    try {
      await UnfollowAuthor(providerName, authorName);
      await get().fetchFollowedAuthors();
    } catch (err: any) {
      set({ error: err.message || String(err) });
    }
  },

  getAuthorAddons: async (providerName: string, authorName: string) => {
    try {
      const addons = await GetAuthorAddons(providerName, authorName);
      return addons || [];
    } catch (err: any) {
      set({ error: err.message || String(err) });
      return [];
    }
  },

  isFollowingAuthor: (providerName: string, authorName: string) => {
    const list = get().followedAuthors;
    if (!list) return false;
    return list.some(
      (fa) =>
        fa.provider?.toLowerCase() === providerName?.toLowerCase() &&
        fa.name?.toLowerCase() === authorName?.toLowerCase(),
    );
  },

  initAddonListener: () => {
    EventsOff(
      "analyze-unmanaged-complete",
      "addon-state-changed",
      "update-found",
      "updates-ready",
      "update-check-finished",
      "context-changed",
    );

    EventsOn("analyze-unmanaged-complete", (tasks: UnmanagedMatchTask[]) => {
      set({
        unmanagedTasks: tasks || [],
        isWizardOpen: true,
        isAnalyzingUnmanaged: false,
      });
    });

    EventsOn("addon-state-changed", (updatedAddon: domain.Addon) => {
      set((state) => {
        if (updatedAddon.status === "Uninstalled") {
          return {
            installed: state.installed.filter(
              (a) =>
                a.installed_path !== updatedAddon.installed_path &&
                a.metadata.id !== updatedAddon.metadata.id,
            ),
          };
        }

        const exists = state.installed.find(
          (a) =>
            (a.installed_path &&
              updatedAddon.installed_path &&
              a.installed_path === updatedAddon.installed_path) ||
            (!a.installed_path &&
              !updatedAddon.installed_path &&
              a.metadata?.id === updatedAddon.metadata?.id),
        );
        if (exists) {
          return {
            installed: state.installed.map((a) => {
              const isMatch =
                (a.installed_path &&
                  updatedAddon.installed_path &&
                  a.installed_path === updatedAddon.installed_path) ||
                (!a.installed_path &&
                  !updatedAddon.installed_path &&
                  a.metadata?.id === updatedAddon.metadata?.id);
              return isMatch ? updatedAddon : a;
            }),
          };
        } else {
          return { installed: [...state.installed, updatedAddon] };
        }
      });
    });
    EventsOn("queue-task-finished", (finishedTask?: any) => {
      if (finishedTask?.type === "UpdateCheck") {
        return;
      }
      if (finishedTask?.target_id) {
        const targetId = finishedTask.target_id;
        set((state) => {
          const nextInstalling = { ...state.isInstalling };
          const nextUpgrading = { ...state.upgradingAddons };
          delete nextInstalling[targetId];
          delete nextUpgrading[targetId];
          return {
            isInstalling: nextInstalling,
            upgradingAddons: nextUpgrading,
          };
        });
      } else {
        set({ isInstalling: {}, upgradingAddons: {} });
      }
      get().fetchInstalled();
    });
    EventsOn("update-found", (update: domain.AddonMetadata) => {
      set((state) => {
        // Prevent duplicates
        if (!state.updates.find((u) => u.id === update.id)) {
          return { updates: [...state.updates, update] };
        }
        return state;
      });
    });
    EventsOn("updates-ready", (updates: domain.AddonMetadata[]) => {
      // Authoritative full list emitted at the end of a scan — replace the
      // accumulated list so we never show stale or duplicate entries.
      set({ updates: Array.isArray(updates) ? updates : [] });
    });
    EventsOn("update-check-finished", () => {
      set({ isScanningUpdates: false });
    });
    EventsOn("context-changed", () => {
      set({ updates: [] });
      get().fetchInstalled();
      get().fetchDependencyGraph();
      if (
        isPrivacyServiceEnabled(
          useSettingsStore.getState().config,
          "addon_updates",
        )
      ) {
        get().checkUpdates(true);
      }
    });
  },
}));
