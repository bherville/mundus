import { create } from 'zustand';
import { EventsOn, EventsOff } from '../../wailsjs/runtime/runtime';

export interface QueueTask {
  id: string;
  type: string;
  name: string;
  status: string;
  progress: string;
  error?: string;
  logs: string[];
}

interface QueueState {
  tasks: QueueTask[];
  initQueueListener: () => void;
  cancelTask: (id: string) => Promise<void>;
}

export const useQueueStore = create<QueueState>((set) => ({
  tasks: [],

  initQueueListener: () => {
    // Listen for queue updates pushed from Go
    EventsOn('queue-update', (data: any) => {
      // Data might be an array of generic objects, convert if needed or just cast
      if (Array.isArray(data)) {
        set({ tasks: data });
      }
    });
  },

  cancelTask: async (id: string) => {
    try {
      if ((window as any).go?.main?.App?.CancelTask) {
        await (window as any).go.main.App.CancelTask(id);
      }
    } catch (e) {
      console.error("Failed to cancel task:", e);
    }
  }
}));
