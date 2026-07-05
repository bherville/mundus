import { create } from "zustand";
import { backup } from "../../wailsjs/go/models";
import {
  GetBackups,
  QueueCreateBackup,
  QueueRestoreBackup,
  QueueDeleteBackup,
  OpenBackupFolder,
} from "../../wailsjs/go/main/App";
import { EventsOn } from "../../wailsjs/runtime/runtime";
import { toast } from "react-hot-toast";

interface BackupState {
  backups: backup.BackupMeta[];
  isLoading: boolean;
  isOperating: boolean;
  error: string | null;

  fetchBackups: () => Promise<void>;
  createBackup: (name?: string) => Promise<void>;
  restoreBackup: (filename: string) => Promise<void>;
  deleteBackup: (filename: string) => Promise<void>;
  openBackupFolder: () => Promise<void>;
  initBackupListener: () => void;
}

export const useBackupStore = create<BackupState>((set, get) => ({
  backups: [],
  isLoading: false,
  isOperating: false,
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

  createBackup: async (name?: string) => {
    set({ isOperating: true, error: null });
    try {
      await QueueCreateBackup(name || "");
      toast.success("Backup task queued successfully!");
    } catch (err: any) {
      set({ error: err.message || String(err), isOperating: false });
      toast.error("Failed to queue backup: " + (err.message || String(err)));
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

  initBackupListener: () => {
    EventsOn("queue-task-finished", () => {
      set({ isOperating: false });
      get().fetchBackups();
    });
  },
}));
