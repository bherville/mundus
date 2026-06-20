import React, { useEffect, useState } from 'react';
import { X, Download, Trash2, FolderOpen, ExternalLink, Loader2, ArrowUpCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { useAddonStore } from '../stores/addonStore';
import { domain } from '../../wailsjs/go/models';
import { StatusBadge } from './StatusBadge';
import { DependencyResolver } from './DependencyResolver';
import ReactMarkdown from 'react-markdown';

function bbCodeToMarkdown(desc: string): string {
  if (!desc) return '';
  let md = desc;

  // Basic BBCode replacements
  md = md.replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '**$1**');
  md = md.replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '*$1*');
  
  // Strip unsupported tags safely
  md = md.replace(/\[color="?(.*?)"?\]([\s\S]*?)\[\/color\]/gi, '$2');
  md = md.replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '$1');
  
  // URLs
  md = md.replace(/\[url\](.*?)\[\/url\]/gi, '[$1]($1)');
  md = md.replace(/\[url="?(.*?)"?\]([\s\S]*?)\[\/url\]/gi, '[$2]($1)');

  // Images
  md = md.replace(/\[img\](.*?)\[\/img\]/gi, '![]($1)');

  // Lists
  md = md.replace(/\[list\]([\s\S]*?)\[\/list\]/gi, '$1');
  md = md.replace(/\[\*\]/gi, '- ');
  md = md.replace(/^[ \t]*\[\]/gim, '- ');

  // Spoilers
  md = md.replace(/\[spoiler(?:="?(.*?)"?)?\]/gi, (_, title) => {
    return title ? `\n\n**Spoiler: ${title}**\n\n` : `\n\n**Spoiler:**\n\n`;
  });
  md = md.replace(/\[\/spoiler\]/gi, '\n\n---\n\n');

  // Quotes
  md = md.replace(/\[quote(?:="?(.*?)"?)?\]([\s\S]*?)\[\/quote\]/gi, '> $2');

  // Code
  md = md.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, '```\n$1\n```');

  // Strip remaining known BBCodes just in case
  md = md.replace(/\[\/?(size|font|center|left|right|justify)(?:="?[^"]*"?)?\]/gi, '');

  // Decode numeric HTML entities
  md = md.replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
  md = md.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  md = md.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

  return md;
}

export function AddonDetailsModal() {
  const { 
    activeAddonDetails, 
    setActiveAddonDetails, 
    installed, 
    updates,
    isInstalling,
    installAddon,
    removeAddon,
    reinstallAddon,
    openLocalFolder,
    openBrowserURL,
    dependencyGraph,
    resolveSingleConflict
  } = useAddonStore();

  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (activeAddonDetails) {
      // Small delay to allow CSS transition to trigger
      requestAnimationFrame(() => setIsVisible(true));
    } else {
      setIsVisible(false);
    }
  }, [activeAddonDetails]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => setActiveAddonDetails(null), 300); // Wait for transition
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    if (activeAddonDetails) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeAddonDetails]);

  if (!activeAddonDetails) return null;

  const isInstalledAddon = 'installed_path' in activeAddonDetails;
  const addon = isInstalledAddon ? (activeAddonDetails as domain.Addon).metadata : (activeAddonDetails as domain.AddonMetadata);
  const localInfo = isInstalledAddon ? (activeAddonDetails as domain.Addon) : null;
  const folderName = localInfo ? localInfo.installed_path.split(/[\\/]/).pop() || '' : addon.name || addon.id || '';

  // Calculate status and update info
  let status = localInfo ? localInfo.status : 'available';
  let updateMetadata: domain.AddonMetadata | undefined;

  const installedAddon = installed.find(a => 
    a.metadata.id === addon.id || 
    (a.installed_path && a.installed_path.split(/[\\/]/).pop() === folderName)
  );

  if (installedAddon) {
    status = installedAddon.status;
  } else if (!localInfo) {
    status = 'available';
  }

  if (addon.id) {
    const availableUpdate = updates.find(u => u.id === addon.id);
    if (availableUpdate) {
      status = 'update_ready';
      updateMetadata = availableUpdate;
    }
  }

  const isAddonInstalling = isInstalling[addon.id || folderName];

  // Dependencies
  const installedNamesAndFolders = new Set<string>();
  installed.forEach(inst => {
    if (inst.metadata?.name) installedNamesAndFolders.add(inst.metadata.name.toLowerCase());
    const instFolder = inst.installed_path ? inst.installed_path.split(/[\\/]/).pop() || '' : '';
    if (instFolder) installedNamesAndFolders.add(instFolder.toLowerCase());
  });

  let missingDeps: string[] = [];
  if (addon.dependencies && addon.dependencies.length > 0) {
    missingDeps = addon.dependencies.filter(dep => !installedNamesAndFolders.has(dep.toLowerCase()));
  }

  // Dependents (from graph)
  let requiredBy: string[] = [];
  if (dependencyGraph && dependencyGraph.nodes && dependencyGraph.nodes[folderName]) {
    requiredBy = dependencyGraph.nodes[folderName].dependent_dirs || [];
  }

  return (
    <div className="fixed inset-0 z-[100] flex justify-end overflow-hidden">
      {/* Backdrop */}
      <div 
        className={`absolute inset-0 bg-eso-navy/80 backdrop-blur-sm transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`}
        onClick={handleClose}
      />

      {/* Drawer */}
      <div 
        className={`relative w-full max-w-2xl h-full bg-eso-charcoal shadow-2xl border-l border-eso-charcoal-light flex flex-col transition-transform duration-300 ease-in-out transform ${isVisible ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="flex justify-between items-start p-6 border-b border-eso-charcoal-light bg-eso-navy/50">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-display text-eso-light truncate">{addon.name}</h2>
              <StatusBadge status={status} />
            </div>
            <div className="text-sm text-eso-stone flex flex-wrap items-center gap-2">
              <span>By <span className="text-eso-light">{addon.author || 'Unknown'}</span></span>
              <span>•</span>
              <span className="font-mono text-xs">
                v{addon.version}
                {updateMetadata && <span className="text-eso-gold ml-1">→ {updateMetadata.version}</span>}
              </span>
              {addon.category && (
                <>
                  <span>•</span>
                  <span>{addon.category}</span>
                </>
              )}
            </div>
          </div>
          <button 
            onClick={handleClose}
            className="p-2 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Action Bar */}
          <div className="flex flex-wrap gap-3">
            {status === 'available' && (
              <button
                onClick={() => { if (addon.id) installAddon(addon.id); }}
                disabled={isAddonInstalling || !addon.id}
                className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50"
              >
                {isAddonInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Install Addon
              </button>
            )}

            {status === 'update_ready' && updateMetadata && (
              <button
                onClick={() => { if (addon.id) installAddon(addon.id); }}
                disabled={isAddonInstalling}
                className="flex items-center gap-2 px-4 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-yellow-500 transition-colors disabled:opacity-50"
              >
                {isAddonInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpCircle className="w-4 h-4" />}
                Update to v{updateMetadata.version}
              </button>
            )}

            {status === 'Conflict' && installedAddon && (
              <button
                onClick={() => {
                  resolveSingleConflict(installedAddon);
                  handleClose();
                }}
                disabled={isAddonInstalling}
                className="flex items-center gap-2 px-4 py-2 bg-yellow-500 text-eso-navy font-semibold rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50"
              >
                <AlertTriangle className="w-4 h-4" />
                Resolve Match
              </button>
            )}

            {status !== 'available' && status !== 'Unmanaged' && status !== 'Conflict' && (
              <>
                <button
                  onClick={() => { if (addon.id) reinstallAddon(addon.id, false); }}
                  disabled={isAddonInstalling}
                  className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal-light text-eso-light font-semibold rounded-lg hover:bg-eso-charcoal transition-colors disabled:opacity-50"
                >
                  {isAddonInstalling ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  Reinstall
                </button>
                <button
                  onClick={() => {
                    if (addon.id) {
                      removeAddon(addon.id, false);
                      handleClose();
                    }
                  }}
                  disabled={isAddonInstalling}
                  className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 font-semibold rounded-lg hover:bg-red-500/20 transition-colors border border-red-500/20 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  Uninstall
                </button>
              </>
            )}

            {addon.id && (
              <button
                onClick={() => openBrowserURL(`https://www.esoui.com/downloads/info${addon.id}.html`)}
                className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal-light text-eso-light font-semibold rounded-lg hover:bg-eso-charcoal transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                ESOUI
              </button>
            )}

            {(isInstalledAddon || status !== 'available') && folderName && (
              <button
                onClick={() => openLocalFolder(folderName)}
                className="flex items-center gap-2 px-4 py-2 bg-eso-charcoal-light text-eso-light font-semibold rounded-lg hover:bg-eso-charcoal transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                Local Folder
              </button>
            )}
          </div>

          {/* Description */}
          <section>
            <h3 className="text-lg font-semibold text-eso-light mb-3">Description</h3>
            <div className="text-sm text-eso-stone/90 leading-relaxed bg-eso-navy/30 p-4 rounded-xl border border-eso-charcoal-light break-words space-y-4">
              <ReactMarkdown
                components={{
                  a: ({ node, ...props }) => <a className="text-eso-gold hover:underline font-medium" target="_blank" rel="noopener noreferrer" {...props} />,
                  ul: ({ node, ...props }) => <ul className="list-disc pl-5 space-y-1" {...props} />,
                  ol: ({ node, ...props }) => <ol className="list-decimal pl-5 space-y-1" {...props} />,
                  h1: ({ node, ...props }) => <h1 className="text-xl font-bold text-eso-light mt-4 mb-2" {...props} />,
                  h2: ({ node, ...props }) => <h2 className="text-lg font-bold text-eso-light mt-4 mb-2" {...props} />,
                  h3: ({ node, ...props }) => <h3 className="text-md font-bold text-eso-light mt-3 mb-1" {...props} />,
                  p: ({ node, ...props }) => <p className="whitespace-pre-wrap" {...props} />,
                  blockquote: ({ node, ...props }) => <blockquote className="border-l-4 border-eso-charcoal-light pl-4 italic opacity-80" {...props} />,
                  code: ({ node, ...props }) => <code className="bg-eso-charcoal px-1 py-0.5 rounded text-eso-gold/90 font-mono text-xs" {...props} />,
                  pre: ({ node, ...props }) => <pre className="bg-eso-charcoal p-3 rounded-lg overflow-x-auto text-eso-gold/90 font-mono text-xs" {...props} />,
                  img: ({ node, ...props }) => <img className="max-w-full h-auto rounded" {...props} />
                }}
              >
                {bbCodeToMarkdown(addon.description) || 'No description provided.'}
              </ReactMarkdown>
            </div>
          </section>

          {/* Dependencies & Dependents Grid */}
          {(addon.dependencies?.length > 0 || requiredBy.length > 0) && (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {addon.dependencies && addon.dependencies.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-eso-light mb-3">Dependencies</h3>
                  <div className="bg-eso-navy/30 rounded-xl border border-eso-charcoal-light overflow-hidden">
                    <ul className="divide-y divide-eso-charcoal-light">
                      {addon.dependencies.map(dep => {
                        const isMissing = missingDeps.includes(dep);
                        return (
                          <li key={dep} className="p-3 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className={`block truncate ${isMissing ? 'text-red-400' : 'text-eso-light'}`}>
                                {dep}
                              </span>
                              {isMissing && <span className="text-xs text-red-500">Missing</span>}
                            </div>
                            {isMissing && (
                              <div className="shrink-0">
                                <DependencyResolver depName={dep} />
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}

              {requiredBy.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-eso-light mb-3">Required By</h3>
                  <div className="bg-eso-navy/30 rounded-xl border border-eso-charcoal-light overflow-hidden">
                    <ul className="divide-y divide-eso-charcoal-light">
                      {requiredBy.map(req => (
                        <li key={req} className="p-3 text-eso-light truncate">
                          {req}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Local Metadata */}
          {localInfo && (
            <section>
              <h3 className="text-lg font-semibold text-eso-light mb-3">Local Details</h3>
              <div className="bg-eso-navy/30 p-4 rounded-xl border border-eso-charcoal-light space-y-3 text-sm">
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-eso-stone">Installation Path:</span>
                  <span className="col-span-2 text-eso-light font-mono truncate" title={localInfo.installed_path}>
                    {localInfo.installed_path}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-eso-stone">Management Status:</span>
                  <span className="col-span-2 text-eso-light">
                    {localInfo.status !== 'Unmanaged' ? 'Managed by Mundus' : 'Unmanaged (External)'}
                  </span>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
