import React, { useEffect, useRef } from 'react';
import { useQueueStore, QueueTask } from '../stores/queueStore';
import { X, Terminal } from 'lucide-react';

interface QueueModalProps {
  taskId: string | null;
  onClose: () => void;
}

export function QueueModal({ taskId, onClose }: QueueModalProps) {
  const { tasks } = useQueueStore();
  const task = tasks.find(t => t.id === taskId) || null;
  const logsEndRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef<boolean>(true);

  useEffect(() => {
    // Auto-scroll logs to bottom if autoScroll is enabled
    if (autoScrollRef.current && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [task?.logs]);

  if (!task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[80vh]">
        <div className="flex justify-between items-center p-6 border-b border-eso-charcoal/50">
          <div>
            <h2 className="text-xl font-display text-white mb-1 flex items-center gap-2">
              <Terminal className="w-5 h-5 text-eso-gold" />
              Task Details
            </h2>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-eso-light font-medium">{task.name}</span>
              <span className={`px-2 py-0.5 rounded text-xs uppercase font-bold
                  ${task.status === 'Running' ? 'bg-blue-500/20 text-blue-400' :
                    task.status === 'Completed' ? 'bg-green-500/20 text-green-400' :
                    task.status === 'Failed' ? 'bg-red-500/20 text-red-400' :
                    'bg-eso-stone/20 text-eso-stone'}`}>
                {task.status}
              </span>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-eso-stone hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 overflow-hidden flex flex-col flex-1">
          <div 
            className="flex-1 bg-black/50 border border-eso-charcoal-light rounded-lg p-4 font-mono text-xs overflow-y-auto"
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
            <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm font-medium">
              Error: {task.error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
