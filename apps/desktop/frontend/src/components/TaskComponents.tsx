import React from 'react';
import { QueueTask, useQueueStore } from '../stores/queueStore';

export function TaskStatusBadge({ status, className = '' }: { status: string, className?: string }) {
  return (
    <span className={`px-2 py-0.5 rounded uppercase font-bold ${className}
      ${status === 'Running' ? 'bg-blue-500/20 text-blue-400' :
        status === 'Completed' ? 'bg-green-500/20 text-green-400' :
        status === 'Failed' ? 'bg-red-500/20 text-red-400' :
        status === 'Cancelled' ? 'bg-orange-500/20 text-orange-400' :
        'bg-eso-stone/20 text-eso-stone'}`}>
      {status}
    </span>
  );
}

export function TaskCancelButton({ task, className = '' }: { task: QueueTask, className?: string }) {
  const { cancelTask } = useQueueStore();

  if (task.status !== 'Queued' && task.status !== 'Running') {
    return null;
  }

  return (
    <button
      onClick={async (e) => {
        e.stopPropagation();
        await cancelTask(task.id);
      }}
      className={`bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded border border-red-500/20 transition-colors ${className}`}
    >
      Cancel
    </button>
  );
}

export function TaskLogs({ task }: { task: QueueTask | null }) {
  const logsEndRef = React.useRef<HTMLDivElement>(null);
  const autoScrollRef = React.useRef<boolean>(true);

  React.useEffect(() => {
    // Auto-scroll logs to bottom if autoScroll is enabled
    if (autoScrollRef.current && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [task?.logs]);

  if (!task) {
    return (
      <div className="flex h-full items-center justify-center text-eso-stone/50 italic">
        Select a task to view its logs.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div 
        className="flex-1 overflow-y-auto font-mono"
        onScroll={(e) => {
          const target = e.target as HTMLDivElement;
          const isAtBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 10;
          autoScrollRef.current = isAtBottom;
        }}
      >
        {task.logs && task.logs.length > 0 ? (
          <div className="space-y-1">
            {task.logs.map((log, i) => (
              <div key={i} className="text-eso-stone/80 hover:text-eso-stone transition-colors">
                {log}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        ) : (
          <div className="text-eso-stone/50 italic">No logs available...</div>
        )}
      </div>
      
      {task.error && (
        <div className="mt-4 p-3 shrink-0 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm font-medium break-words">
          Error: {task.error}
        </div>
      )}
    </div>
  );
}
