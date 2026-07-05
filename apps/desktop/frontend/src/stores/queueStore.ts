import { create } from "zustand";
import { EventsOn, EventsOff, LogError } from "../../wailsjs/runtime/runtime";
import { CancelTask } from "../../wailsjs/go/main/App";

export interface QueueTask {
  id: string;
  type: string;
  target_id?: string;
  name: string;
  status: string;
  progress: string;
  error?: string;
  logs: string[];
}

export function getAddonQueueStatus(
  addonId?: string,
  folderName?: string,
  tasks?: QueueTask[],
): "upgrading" | "queued" | undefined {
  if (!tasks) return undefined;

  const activeTask = tasks.find(
    (t) =>
      (t.status === "Running" || t.status === "Queued") &&
      (t.type === "Download" || t.type === "Reinstall") &&
      ((addonId && t.target_id === addonId) ||
        (addonId && t.name.includes(addonId)) ||
        (folderName && t.name.includes(folderName))),
  );

  if (activeTask) {
    return activeTask.status === "Running" ? "upgrading" : "queued";
  }
  return undefined;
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
    EventsOn("queue-update", (data: any) => {
      // Data might be an array of generic objects, convert if needed or just cast
      if (Array.isArray(data)) {
        set({ tasks: data });
      }
    });
  },

  cancelTask: async (id: string) => {
    try {
      await CancelTask(id);
    } catch (e) {
      LogError(`Failed to cancel task: ${e}`);
    }
  },
}));
