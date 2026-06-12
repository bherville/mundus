import React from 'react';
import { Download, Trash2, Loader2, ArrowUpCircle, EyeOff, AlertTriangle } from 'lucide-react';
import { domain } from '../../wailsjs/go/models';
import { StatusBadge } from './StatusBadge';
import { UnmanagedResolver } from './UnmanagedResolver';

interface AddonCardProps {
  addon: domain.AddonMetadata;
  status: string; // 'installed', 'available', 'update_ready', 'Unmanaged', 'Conflict'
  isInstalling?: boolean;
  onInstall?: () => void;
  onRemove?: () => void;
  onUpdate?: () => void;
  onIgnore?: () => void;
  onLink?: (url: string) => void;
  onResolveConflict?: () => void;
}

export function AddonCard({ addon, status, isInstalling, onInstall, onRemove, onUpdate, onIgnore, onLink, onResolveConflict }: AddonCardProps) {
  const cardStyle = status === 'Conflict' 
    ? "bg-eso-navy/50 border border-yellow-500/50 rounded-xl p-5 hover:border-yellow-500 transition-all duration-300 group shadow-sm hover:shadow-md overflow-hidden min-w-0 w-full"
    : "bg-eso-navy/50 border border-eso-charcoal rounded-xl p-5 hover:border-eso-gold/30 transition-all duration-300 group shadow-sm hover:shadow-md overflow-hidden min-w-0 w-full";

  return (
    <div className={cardStyle}>
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 min-w-0 w-full">
        <div className="flex-1 min-w-0 w-full">
          <div className="flex items-start sm:items-center gap-3 mb-1 min-w-0 w-full">
            <h3 className="text-lg font-semibold text-eso-light truncate flex-1 min-w-0" title={addon.name}>
              {addon.name}
            </h3>
            <div className="shrink-0 mt-1 sm:mt-0">
              <StatusBadge status={status} />
            </div>
          </div>
          
          <div className="text-sm text-eso-stone mb-3 flex flex-wrap items-center gap-2">
            <span>By <span className="text-eso-light">{addon.author || 'Unknown'}</span></span>
            <span>•</span>
            <span className="font-mono text-xs">v{addon.version}</span>
            {addon.category && (
              <>
                <span>•</span>
                <span>{addon.category}</span>
              </>
            )}
          </div>
          
          <p className="text-sm text-eso-stone/80 line-clamp-2 leading-relaxed" title={addon.description}>
            {addon.description || 'No description available.'}
          </p>
        </div>

        <div className="flex flex-col gap-2 shrink-0 w-full sm:w-[150px]">
          {status === 'available' && onInstall && (
            <button
              onClick={onInstall}
              disabled={isInstalling}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Install</span>
            </button>
          )}

          {status === 'update_ready' && onUpdate && (
            <div className="flex gap-2">
              <button
                onClick={onUpdate}
                disabled={isInstalling}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpCircle className="w-4 h-4" />}
                <span>Update</span>
              </button>
              {onIgnore && (
                <button
                  onClick={onIgnore}
                  title="Ignore Update"
                  disabled={isInstalling}
                  className="flex items-center justify-center px-3 py-2 bg-eso-charcoal text-eso-light rounded-lg hover:bg-eso-charcoal-light transition-colors disabled:opacity-50"
                >
                  <EyeOff className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {status === 'Conflict' && onResolveConflict && (
            <button
              onClick={onResolveConflict}
              disabled={isInstalling}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-yellow-500 text-eso-navy font-semibold rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Resolve Match</span>
            </button>
          )}

          {status !== 'available' && status !== 'Unmanaged' && status !== 'Conflict' && onRemove && (
            <button
              onClick={onRemove}
              disabled={isInstalling}
              className="flex items-center justify-center gap-2 px-4 py-2 text-red-400 bg-red-400/10 hover:bg-red-400/20 rounded-lg transition-colors border border-red-400/20 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove</span>
            </button>
          )}

          {status === 'Unmanaged' && (
            <UnmanagedResolver
              addonName={addon.name || addon.id || ''}
              folderName={addon.id || addon.name || ''}
              author={addon.author}
              version={addon.version}
              description={addon.description}
              onLink={(url: string) => {
                if (onLink) onLink(url);
              }}
              isInstalling={isInstalling}
            />
          )}
        </div>
      </div>
    </div>
  );
}
