import React from 'react';
import { useQueueStore, QueueTask } from '../stores/queueStore';
import { Activity, Terminal } from 'lucide-react';
import { TaskStatusBadge, TaskCancelButton, TaskLogs } from '../components/TaskComponents';

export function QueueView() {
  const { tasks, cancelTask } = useQueueStore();
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const selectedTask = tasks.find(t => t.id === selectedTaskId) || null;

  return (
    <div className="space-y-6 max-w-5xl mx-auto h-full flex flex-col pt-10">
      <div>
        <h1 className="text-3xl font-display text-eso-light mb-2 flex items-center gap-3">
          <Activity className="w-8 h-8 text-eso-gold" />
          Task Queue
        </h1>
        <p className="text-eso-stone">
          View the complete history of all background operations.
        </p>
      </div>

      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden pb-6">
        {/* Left Side: Task List */}
        <div className="w-1/2 flex flex-col bg-eso-navy/50 rounded-xl border border-eso-charcoal overflow-hidden">
          <div className="p-4 border-b border-eso-charcoal bg-eso-navy flex justify-between items-center">
            <span className="font-bold text-eso-light">All Tasks ({tasks.length})</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {tasks.length === 0 && (
              <div className="p-8 text-center text-eso-stone italic">No tasks have been queued yet.</div>
            )}
            {tasks.slice().reverse().map((task) => (
              <div 
                key={task.id}
                onClick={() => setSelectedTaskId(task.id)}
                className={`p-4 rounded-lg cursor-pointer transition-colors border
                  ${selectedTaskId === task.id 
                    ? 'bg-eso-charcoal border-eso-gold/50' 
                    : 'bg-eso-charcoal/30 border-transparent hover:bg-eso-charcoal'}`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-bold text-eso-light leading-tight">{task.name}</h3>
                    <div className="text-xs text-eso-stone">{task.type}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TaskStatusBadge status={task.status} className="text-[10px]" />
                    <TaskCancelButton task={task} className="px-2 py-0.5 text-[10px] uppercase font-bold" />
                  </div>
                </div>
                <div className="text-sm text-eso-stone/80 truncate">
                  {task.progress}
                </div>
              </div>
            ))}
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
