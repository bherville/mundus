import { create } from 'zustand';
import { backup } from '../../wailsjs/go/models';
import { GetBackups, CreateBackup, RestoreBackup, DeleteBackup, OpenBackupFolder } from '../../wailsjs/go/main/App';
import { toast } from 'react-hot-toast';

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
      await CreateBackup(name || '');
      toast.success('Backup created successfully!');
      await get().fetchBackups();
    } catch (err: any) {
      set({ error: err.message || String(err) });
      toast.error('Failed to create backup: ' + (err.message || String(err)));
    } finally {
      set({ isOperating: false });
    }
  },

  restoreBackup: async (filename: string) => {
    set({ isOperating: true, error: null });
    try {
      await RestoreBackup(filename);
      toast.success('Backup restored successfully!');
    } catch (err: any) {
      set({ error: err.message || String(err) });
      toast.error('Failed to restore backup: ' + (err.message || String(err)));
    } finally {
      set({ isOperating: false });
    }
  },

  deleteBackup: async (filename: string) => {
    set({ isOperating: true, error: null });
    try {
      await DeleteBackup(filename);
      toast.success('Backup deleted.');
      await get().fetchBackups();
    } catch (err: any) {
      set({ error: err.message || String(err) });
      toast.error('Failed to delete backup: ' + (err.message || String(err)));
    } finally {
      set({ isOperating: false });
    }
  },

  openBackupFolder: async () => {
    try {
      await OpenBackupFolder();
    } catch (err: any) {
      set({ error: err.message || String(err) });
      toast.error('Failed to open backup folder: ' + (err.message || String(err)));
    }
  }
}));
