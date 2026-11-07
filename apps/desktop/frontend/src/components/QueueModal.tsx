import React, { useEffect, useRef } from "react";
import { useQueueStore, QueueTask } from "../stores/queueStore";
import { X, Terminal } from "lucide-react";
import { TaskStatusBadge, TaskCancelButton, TaskLogs } from "./TaskComponents";
import { HelpButton } from "./help/HelpButton";

interface QueueModalProps {
  taskId: string | null;
  onClose: () => void;
}

export function QueueModal({ taskId, onClose }: QueueModalProps) {
  const { tasks } = useQueueStore();
  const task = tasks.find((t) => t.id === taskId) || null;

  if (!task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[80vh]">
        <div className="flex justify-between items-center p-6 border-b border-eso-charcoal/50">
          <div>
            <h2 className="text-xl font-display text-eso-light mb-1 flex items-center gap-2">
              <Terminal className="w-5 h-5 text-eso-gold" />
              <span>Task Details</span>
              <HelpButton topicId="troubleshooting-and-performance#task-queue" />
            </h2>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-eso-light font-medium">{task.name}</span>
              <TaskStatusBadge status={task.status} className="text-xs" />
              <TaskCancelButton
                task={task}
                className="px-3 py-1 text-xs ml-2"
              />
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-eso-stone hover:text-eso-light transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 overflow-hidden flex flex-col flex-1">
          <div className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg p-4 font-mono text-xs overflow-hidden shadow-inner">
            <TaskLogs task={task} />
          </div>
        </div>
      </div>
    </div>
  );
}
