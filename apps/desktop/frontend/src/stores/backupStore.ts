import { create } from "zustand";
import { backup, store } from "../../wailsjs/go/models";
import {
  GetBackups,
  GetSyncStatus,
  GetCloudDestinations,
  UpsertCloudDestination,
  RemoveCloudDestination,
  TestCloudDestination,
  AuthenticateCloudDestination,
  DisconnectCloudDestination,
  OpenDestinationLocation,
  QueueCreateBackup,
  QueueCreateBackupToDestinations,
  QueueUploadBackupToDestinations,
  QueueRestoreBackup,
  QueueDeleteBackup,
  QueueDeleteBackupFromDestinations,
  QueueSyncNow,
  QueueSyncDestination,
  OpenBackupFolder,
  DisconnectGDrive,
  SetupBackupEncryption,
  DisableBackupEncryption,
  UnlockBackupEncryption,
} from "../../wailsjs/go/main/App";
import { EventsOn } from "../../wailsjs/runtime/runtime";
import { toast } from "react-hot-toast";

interface BackupState {
  backups: backup.BackupMeta[];
  syncStatus: backup.SyncStatus | null;
  destinations: store.CloudDestination[];
  isLoading: boolean;
  isOperating: boolean;
  isSyncing: boolean;
  error: string | null;
  isCreateModalOpen: boolean;
  createModalDefaultName: string;

  openCreateBackupModal: (defaultName?: string) => void;
  closeCreateBackupModal: () => void;
  fetchBackups: () => Promise<void>;
  fetchSyncStatus: () => Promise<backup.SyncStatus | null>;
  fetchDestinations: () => Promise<store.CloudDestination[]>;
  upsertDestination: (
    dest: store.CloudDestination,
  ) => Promise<store.CloudDestination[]>;
  removeDestination: (destID: string) => Promise<store.CloudDestination[]>;
  testDestination: (dest: store.CloudDestination) => Promise<void>;
  authenticateDestination: (destID: string) => Promise<void>;
  disconnectDestination: (destID: string) => Promise<void>;
  openDestinationLocation: (destID: string) => Promise<void>;
  syncNow: (resolution?: "auto" | "push" | "pull") => Promise<void>;
  syncDestination: (
    destID: string,
    resolution?: "auto" | "push" | "pull",
  ) => Promise<void>;
  createBackup: (name?: string) => Promise<void>;
  createBackupToDestinations: (
    name: string,
    destinationIDs: string[],
  ) => Promise<void>;
  uploadBackupToDestinations: (
    filename: string,
    destinationIDs: string[],
  ) => Promise<void>;
  restoreBackup: (filename: string) => Promise<void>;
  deleteBackup: (filename: string) => Promise<void>;
  deleteBackupFromDestinations: (
    filename: string,
    destinationIDs: string[],
  ) => Promise<void>;
  openBackupFolder: () => Promise<void>;
  disconnectGDrive: () => Promise<void>;
  setupEncryption: (passphrase: string) => Promise<string>;
  disableEncryption: () => Promise<void>;
  unlockEncryption: (passphraseOrKey: string) => Promise<void>;
  initBackupListener: () => void;
}

export const useBackupStore = create<BackupState>((set, get) => ({
  backups: [],
  syncStatus: null,
  destinations: [],
  isLoading: false,
  isOperating: false,
  isSyncing: false,
  error: null,
  isCreateModalOpen: false,
  createModalDefaultName: "",

  openCreateBackupModal: (defaultName = "") =>
    set({
      isCreateModalOpen: true,
      createModalDefaultName: defaultName,
      error: null,
    }),

  closeCreateBackupModal: () =>
    set({
      isCreateModalOpen: false,
      createModalDefaultName: "",
    }),

  fetchBackups: async () => {
    set({ isLoading: true, error: null });
    try {
      const backups = await GetBackups();
      set({ backups: backups || [], isLoading: false });
    } catch (err: any) {
      set({ error: err.message || String(err), isLoading: false });
    }
  },

  fetchSyncStatus: async () => {
    try {
      const syncStatus = await GetSyncStatus();
      set({ syncStatus });
      return syncStatus;
    } catch {
      return null;
    }
  },

  fetchDestinations: async () => {
    try {
      const destinations = await GetCloudDestinations();
      set({ destinations: destinations || [] });
      return destinations || [];
    } catch {
      return [];
    }
  },

  upsertDestination: async (dest: store.CloudDestination) => {
    const next = await UpsertCloudDestination(dest);
    set({ destinations: next || [] });
    await get().fetchSyncStatus();
    return next || [];
  },

  removeDestination: async (destID: string) => {
    const next = await RemoveCloudDestination(destID);
    set({ destinations: next || [] });
    await get().fetchSyncStatus();
    return next || [];
  },

  testDestination: async (dest: store.CloudDestination) => {
    await TestCloudDestination(dest);
  },

  authenticateDestination: async (destID: string) => {
    await AuthenticateCloudDestination(destID);
    await get().fetchDestinations();
    await get().fetchSyncStatus();
  },

  disconnectDestination: async (destID: string) => {
    await DisconnectCloudDestination(destID);
    await get().fetchDestinations();
    await get().fetchSyncStatus();
  },

  openDestinationLocation: async (destID: string) => {
    try {
      await OpenDestinationLocation(destID);
    } catch (err: any) {
      toast.error(
        "Failed to open destination: " + (err?.message || String(err)),
      );
    }
  },

  syncNow: async (resolution = "auto") => {
    set({ isSyncing: true, isOperating: true, error: null });
    try {
      await QueueSyncNow(resolution);
      toast.success("Cloud sync queued!");
    } catch (err: any) {
      set({
        error: err.message || String(err),
        isSyncing: false,
        isOperating: false,
      });
      toast.error("Failed to queue cloud sync: " + (err.message || String(err)));
    }
  },

  syncDestination: async (destID: string, resolution = "auto") => {
    set({ isSyncing: true, isOperating: true, error: null });
    try {
      await QueueSyncDestination(destID, resolution);
      toast.success("Destination sync queued!");
    } catch (err: any) {
      set({
        error: err.message || String(err),
        isSyncing: false,
        isOperating: false,
      });
      toast.error(
        "Failed to queue destination sync: " + (err.message || String(err)),
      );
    }
  },

  createBackup: async (name?: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueCreateBackup(name || "");
      toast.success("Backup queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue backup: " + (err.message || String(err)),
      );
      throw err;
    }
  },

  createBackupToDestinations: async (
    name: string,
    destinationIDs: string[],
  ) => {
    set({ isOperating: true, error: null });
    try {
      await QueueCreateBackupToDestinations(name || "", destinationIDs);
      toast.success("Backup queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue backup: " + (err.message || String(err)),
      );
      throw err;
    }
  },

  uploadBackupToDestinations: async (
    filename: string,
    destinationIDs: string[],
  ) => {
    set({ isOperating: true, error: null });
    try {
      await QueueUploadBackupToDestinations(filename, destinationIDs);
      toast.success("Backup upload queued!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue backup upload: " + (err.message || String(err)),
      );
    }
  },

  restoreBackup: async (filename: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueRestoreBackup(filename);
      toast.success("Restore backup task queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error("Failed to queue restore: " + (err.message || String(err)));
    }
  },

  deleteBackup: async (filename: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueDeleteBackup(filename);
      toast.success("Delete backup task queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue delete backup: " + (err.message || String(err)),
      );
    }
  },

  deleteBackupFromDestinations: async (
    filename: string,
    destinationIDs: string[],
  ) => {
    set({ isOperating: true, error: null });
    try {
      await QueueDeleteBackupFromDestinations(filename, destinationIDs);
      toast.success("Delete backup task queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue delete backup: " + (err.message || String(err)),
      );
    }
  },

  openBackupFolder: async () => {
    try {
      await OpenBackupFolder();
    } catch (err: any) {
      set({ error: err.message || String(err) });
      toast.error(
        "Failed to open backup folder: " + (err.message || String(err)),
      );
    }
  },

  disconnectGDrive: async () => {
    await DisconnectGDrive();
    await get().fetchDestinations();
    await get().fetchSyncStatus();
  },

  setupEncryption: async (passphrase: string) => {
    const recoveryKey = await SetupBackupEncryption(passphrase);
    await get().fetchSyncStatus();
    return recoveryKey || "";
  },

  disableEncryption: async () => {
    await DisableBackupEncryption();
    await get().fetchSyncStatus();
  },

  unlockEncryption: async (passphraseOrKey: string) => {
    await UnlockBackupEncryption(passphraseOrKey);
    await get().fetchSyncStatus();
  },

  initBackupListener: () => {
    EventsOn("queue-task-finished", () => {
      set({ isOperating: false, isSyncing: false });
      get().fetchBackups();
      get().fetchSyncStatus();
    });
    EventsOn("backups-updated", () => {
      get().fetchBackups();
    });
    EventsOn("sync-status-changed", (status: backup.SyncStatus) => {
      set({ syncStatus: status });
    });
    EventsOn("sync-completed", () => {
      set({ isSyncing: false, isOperating: false });
      get().fetchBackups();
      get().fetchSyncStatus();
    });
  },
}));
