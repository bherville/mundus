import React from "react";
import { useQueueStore, QueueTask } from "../stores/queueStore";
import { useAddonStore } from "../stores/addonStore";
import { Activity, Copy, Terminal, RefreshCw, XCircle } from "lucide-react";
import {
  TaskStatusBadge,
  TaskCancelButton,
  TaskLogs,
} from "../components/TaskComponents";
import { HelpButton } from "../components/help/HelpButton";
import { AppContextMenu } from "../components/ContextMenu";
import { writeClipboardText } from "../utils/clipboard";
import { toast } from "react-hot-toast";

export function QueueView() {
  const { tasks, cancelTask } = useQueueStore();
  const { isScanningUpdates, checkUpdates } = useAddonStore();
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null,
  );
  const selectedTask = tasks.find((t) => t.id === selectedTaskId) || null;

  const activeTasks = tasks
    .filter((t) => t.status === "Running" || t.status === "Queued")
    .slice()
    .reverse();
  const historyTasks = tasks
    .filter((t) => t.status !== "Running" && t.status !== "Queued")
    .slice()
    .reverse();

  return (
    <div className="space-y-6 w-full max-w-[1600px] mx-auto h-full flex flex-col pt-10">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-display text-eso-light mb-2 flex items-center gap-3">
            <Activity className="w-8 h-8 text-eso-gold" />
            <span>Task Queue</span>
            <HelpButton topicId="troubleshooting-and-performance#task-queue" />
          </h1>
          <p className="text-eso-stone">
            View the complete history of all background operations.
          </p>
        </div>
      </div>

      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden pb-6">
        {/* Left Side: Task List */}
        <div className="w-1/2 flex flex-col bg-eso-navy/50 rounded-xl border border-eso-charcoal overflow-hidden">
          <div className="p-4 border-b border-eso-charcoal bg-eso-navy flex justify-between items-center shrink-0">
            <span className="font-bold text-eso-light">
              All Tasks ({tasks.length})
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {tasks.length === 0 && (
              <div className="p-8 text-center text-eso-stone italic">
                No tasks have been queued yet.
              </div>
            )}

            {activeTasks.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-eso-gold uppercase tracking-wider">
                  Active & Queued
                </h3>
                <div className="space-y-2">
                  {activeTasks.map((task) => (
                    <AppContextMenu
                      key={task.id}
                      sections={[
                        {
                          id: `queue-active-${task.id}`,
                          items: [
                            {
                              id: "queue-view-details",
                              label: "View Task Details",
                              icon: Terminal,
                              onSelect: () => setSelectedTaskId(task.id),
                            },
                            {
                              id: "queue-copy-name",
                              label: "Copy Task Name",
                              icon: Copy,
                              onSelect: async () => {
                                const ok = await writeClipboardText(task.name);
                                if (ok) toast.success("Task name copied");
                              },
                            },
                            {
                              id: "queue-cancel-task",
                              label: "Cancel Task",
                              icon: XCircle,
                              danger: true,
                              onSelect: () => {
                                void cancelTask(task.id);
                              },
                            },
                          ],
                        },
                      ]}
                    >
                    <div
                      onClick={() => setSelectedTaskId(task.id)}
                      className={`p-4 rounded-lg cursor-pointer transition-all border relative overflow-hidden
                        ${
                          selectedTaskId === task.id
                            ? "bg-eso-charcoal border-eso-gold/50"
                            : "bg-eso-charcoal/30 border-transparent hover:bg-eso-charcoal"
                        }
                        ${task.status === "Running" ? "shadow-[0_0_15px_rgba(201,164,104,0.1)] border-eso-gold/20" : ""}`}
                    >
                      {task.status === "Running" && (
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-eso-gold animate-pulse" />
                      )}
                      <div className="flex justify-between items-start mb-2 pl-1">
                        <div>
                          <h3 className="font-bold text-eso-light leading-tight">
                            {task.name}
                          </h3>
                          <div className="text-xs text-eso-stone">
                            {task.type}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <TaskStatusBadge
                            status={task.status}
                            className="text-[10px]"
                          />
                          <TaskCancelButton
                            task={task}
                            className="px-2 py-0.5 text-[10px] uppercase font-bold"
                          />
                        </div>
                      </div>
                      <div className="text-sm text-eso-stone/80 truncate pl-1">
                        {task.progress}
                      </div>
                    </div>
                    </AppContextMenu>
                  ))}
                </div>
              </div>
            )}

            {historyTasks.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-eso-stone uppercase tracking-wider">
                  History
                </h3>
                <div className="space-y-2">
                  {historyTasks.map((task) => (
                    <AppContextMenu
                      key={task.id}
                      sections={[
                        {
                          id: `queue-history-${task.id}`,
                          items: [
                            {
                              id: "queue-view-details",
                              label: "View Task Details",
                              icon: Terminal,
                              onSelect: () => setSelectedTaskId(task.id),
                            },
                            {
                              id: "queue-copy-name",
                              label: "Copy Task Name",
                              icon: Copy,
                              onSelect: async () => {
                                const ok = await writeClipboardText(task.name);
                                if (ok) toast.success("Task name copied");
                              },
                            },
                            ...(task.error
                              ? [
                                  {
                                    id: "queue-copy-error",
                                    label: "Copy Error Details",
                                    icon: Copy,
                                    onSelect: async () => {
                                      const ok = await writeClipboardText(
                                        task.error || "",
                                      );
                                      if (ok) {
                                        toast.success("Error details copied");
                                      }
                                    },
                                  },
                                ]
                              : []),
                          ],
                        },
                      ]}
                    >
                    <div
                      onClick={() => setSelectedTaskId(task.id)}
                      className={`p-4 rounded-lg cursor-pointer transition-colors border opacity-75 hover:opacity-100
                        ${
                          selectedTaskId === task.id
                            ? "bg-eso-charcoal border-eso-gold/50"
                            : "bg-eso-charcoal/20 border-transparent hover:bg-eso-charcoal/40"
                        }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="font-bold text-eso-light leading-tight">
                            {task.name}
                          </h3>
                          <div className="text-xs text-eso-stone">
                            {task.type}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <TaskStatusBadge
                            status={task.status}
                            className="text-[10px]"
                          />
                        </div>
                      </div>
                      <div className="text-sm text-eso-stone/80 truncate">
                        {task.progress}
                      </div>
                    </div>
                    </AppContextMenu>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Log Details */}
        <div className="w-1/2 flex flex-col bg-eso-charcoal rounded-xl border border-eso-charcoal shadow-sm overflow-hidden">
          <div className="p-4 border-b border-eso-charcoal bg-eso-navy flex items-center gap-2">
            <Terminal className="w-5 h-5 text-eso-gold" />
            <span className="font-bold text-eso-light">Execution Logs</span>
          </div>
          <div className="flex-1 p-4 overflow-hidden text-xs">
            <TaskLogs task={selectedTask} />
          </div>
        </div>
      </div>
    </div>
  );
}
