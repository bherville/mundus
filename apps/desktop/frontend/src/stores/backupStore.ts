import { create } from "zustand";
import { backup } from "../../wailsjs/go/models";
import {
  GetBackups,
  GetSyncStatus,
  QueueCreateBackup,
  QueueRestoreBackup,
  QueueDeleteBackup,
  QueueSyncNow,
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
  isLoading: boolean;
  isOperating: boolean;
  isSyncing: boolean;
  error: string | null;

  fetchBackups: () => Promise<void>;
  fetchSyncStatus: () => Promise<backup.SyncStatus | null>;
  syncNow: (resolution?: "auto" | "push" | "pull") => Promise<void>;
  createBackup: (name?: string) => Promise<void>;
  restoreBackup: (filename: string) => Promise<void>;
  deleteBackup: (filename: string) => Promise<void>;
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
  isLoading: false,
  isOperating: false,
  isSyncing: false,
  error: null,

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

  createBackup: async (name?: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueCreateBackup(name || "");
      toast.success("Checkpoint queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue checkpoint: " + (err.message || String(err)),
      );
    }
  },

  restoreBackup: async (filename: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueRestoreBackup(filename);
      toast.success("Restore snapshot task queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error("Failed to queue restore: " + (err.message || String(err)));
    }
  },

  deleteBackup: async (filename: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueDeleteBackup(filename);
      toast.success("Delete snapshot task queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error(
        "Failed to queue delete snapshot: " + (err.message || String(err)),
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
