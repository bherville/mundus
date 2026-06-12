import React from 'react';
import { Package, Search, DownloadCloud, Settings, Activity } from 'lucide-react';
import { useQueueStore, QueueTask } from '../stores/queueStore';
import { QueueModal } from './QueueModal';

interface SidebarProps {
  currentView: string;
  onChangeView: (view: string) => void;
  updateCount: number;
}

export function Sidebar({ currentView, onChangeView, updateCount }: SidebarProps) {
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);

  const navItems = [
    { id: 'installed', label: 'My Addons', icon: Package },
    { id: 'downloads', label: 'Downloads', icon: DownloadCloud },
    { id: 'updates', label: 'Updates', icon: DownloadCloud, badge: updateCount },
    { id: 'queue', label: 'Task Queue', icon: Activity },
  ];

  return (
    <>
    <aside className="w-64 bg-eso-navy border-r border-eso-charcoal flex flex-col h-screen select-none">
      <div className="p-6">
        <h1 className="text-2xl font-display text-eso-gold tracking-wider uppercase">Mundus</h1>
        <p className="text-xs text-eso-stone mt-1">ESO Addon Manager</p>
      </div>

      <nav className="flex-1 px-4 space-y-2 mt-4">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onChangeView(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group
              ${currentView === item.id 
                ? 'bg-eso-charcoal text-eso-gold shadow-sm' 
                : 'text-eso-light hover:bg-eso-charcoal/50 hover:text-eso-gold-dim'
              }`}
          >
            <item.icon className="w-5 h-5 opacity-80 group-hover:scale-110 transition-transform" />
            <span className="font-medium">{item.label}</span>
            {item.badge ? (
              <span className="ml-auto bg-eso-gold text-eso-navy text-xs font-bold px-2 py-0.5 rounded-full">
                {item.badge}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="px-4 mb-4">
        <QueueWidget onTaskClick={(task) => setSelectedTaskId(task.id)} />
      </div>

      <div className="p-4 mb-4 border-t border-eso-charcoal">
        <button
          onClick={() => onChangeView('settings')}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors
            ${currentView === 'settings' 
              ? 'bg-eso-charcoal text-eso-gold' 
              : 'text-eso-stone hover:bg-eso-charcoal/50 hover:text-eso-light'
            }`}
        >
          <Settings className="w-5 h-5" />
          <span className="font-medium">Settings</span>
        </button>
      </div>
    </aside>
    <QueueModal taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </>
  );
}

function QueueWidget({ onTaskClick }: { onTaskClick: (task: QueueTask) => void }) {
  const { tasks } = useQueueStore();
  const [expanded, setExpanded] = React.useState(false);

  const activeTasks = tasks.filter((t: QueueTask) => t.status === 'Queued' || t.status === 'Running');
  const hasTasks = tasks.length > 0;

  if (!hasTasks) return null;

  return (
    <div className="bg-eso-charcoal/30 rounded-lg border border-eso-charcoal overflow-hidden">
      <button 
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {activeTasks.length > 0 ? (
            <div className="w-2 h-2 rounded-full bg-eso-gold animate-pulse" />
          ) : (
            <div className="w-2 h-2 rounded-full bg-green-500" />
          )}
          <span className="font-medium">Tasks ({activeTasks.length})</span>
        </div>
        <span className="text-xs">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && (
        <div className="max-h-48 overflow-y-auto bg-eso-navy/50 p-2 space-y-2">
          {tasks.slice().reverse().map((t: QueueTask) => (
            <div 
              key={t.id} 
              onClick={() => onTaskClick(t)}
              className="bg-eso-charcoal rounded p-2 text-xs cursor-pointer hover:bg-eso-charcoal-light transition-colors"
            >
              <div className="flex justify-between items-start mb-1">
                <span className="font-semibold text-white truncate max-w-[120px]" title={t.name}>{t.name}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold
                  ${t.status === 'Running' ? 'bg-blue-500/20 text-blue-400' :
                    t.status === 'Completed' ? 'bg-green-500/20 text-green-400' :
                    t.status === 'Failed' ? 'bg-red-500/20 text-red-400' :
                    'bg-eso-stone/20 text-eso-stone'}`}>
                  {t.status}
                </span>
              </div>
              <div className="text-eso-stone truncate" title={t.progress}>{t.progress}</div>
              {t.error && <div className="text-red-400 mt-1 break-words line-clamp-1">{t.error}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
