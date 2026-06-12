import React from 'react';
import { useQueueStore, QueueTask } from '../stores/queueStore';
import { Activity, Terminal } from 'lucide-react';

export function QueueView() {
  const { tasks } = useQueueStore();
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const logsEndRef = React.useRef<HTMLDivElement>(null);
  const autoScrollRef = React.useRef<boolean>(true);

  const selectedTask = tasks.find(t => t.id === selectedTaskId) || null;

  React.useEffect(() => {
    // Auto-scroll logs to bottom if autoScroll is enabled
    if (autoScrollRef.current && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedTask?.logs]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto h-full flex flex-col pt-10">
      <div>
        <h1 className="text-3xl font-display text-white mb-2 flex items-center gap-3">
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
                    <h3 className="font-bold text-white leading-tight">{task.name}</h3>
                    <div className="text-xs text-eso-stone">{task.type}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold
                    ${task.status === 'Running' ? 'bg-blue-500/20 text-blue-400' :
                      task.status === 'Completed' ? 'bg-green-500/20 text-green-400' :
                      task.status === 'Failed' ? 'bg-red-500/20 text-red-400' :
                      'bg-eso-stone/20 text-eso-stone'}`}>
                    {task.status}
                  </span>
                </div>
                <div className="text-sm text-eso-stone/80 truncate">
                  {task.progress}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Log Details */}
        <div className="w-1/2 flex flex-col bg-black/60 rounded-xl border border-eso-charcoal overflow-hidden">
          <div className="p-4 border-b border-eso-charcoal bg-eso-navy flex items-center gap-2">
            <Terminal className="w-5 h-5 text-eso-gold" />
            <span className="font-bold text-eso-light">Execution Logs</span>
          </div>
          <div 
            className="flex-1 p-4 overflow-y-auto font-mono text-xs"
            onScroll={(e) => {
              const target = e.target as HTMLDivElement;
              const isAtBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 10;
              autoScrollRef.current = isAtBottom;
            }}
          >
            {selectedTask ? (
              <div className="space-y-1">
                {selectedTask.logs && selectedTask.logs.length > 0 ? (
                  selectedTask.logs.map((log, i) => (
                    <div key={i} className="text-eso-stone/80 hover:text-eso-stone transition-colors">{log}</div>
                  ))
                ) : (
                  <div className="text-eso-stone/50 italic">No logs available...</div>
                )}
                <div ref={logsEndRef} />
                {selectedTask.error && (
                  <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm font-medium">
                    Error: {selectedTask.error}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-eso-stone/50 italic">
                Select a task to view its logs.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
