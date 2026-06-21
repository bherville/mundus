import React, { useState, useEffect } from 'react';
import { Info, Gitlab, ExternalLink, RefreshCw, Download } from 'lucide-react';
import { BrowserOpenURL, EventsOn, EventsOff } from '../../wailsjs/runtime/runtime';
import { toast } from 'react-hot-toast';
import { UpdateInfo } from '../components/UpdateBanner';
import { ChangelogModal } from '../components/ChangelogModal';

export function AboutView() {
  const [version, setVersion] = useState<string>('...');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);

  useEffect(() => {
    const getVer = (window as any).go?.main?.App?.GetVersion;
    if (getVer) {
      getVer().then((v: string) => setVersion(v)).catch(() => setVersion('unknown'));
    } else {
      setVersion('unknown');
    }

    EventsOn('app-update-found', (info: any) => {
      setUpdateInfo(info);
      setIsCheckingUpdate(false);
      toast.success(`Update ${info.version} is available!`, { id: 'app-update' });
    });

    EventsOn('app-update-not-found', () => {
      setUpdateInfo(null);
      setIsCheckingUpdate(false);
      toast.success('Mundus is up to date.', { id: 'app-update' });
    });

    return () => {
      EventsOff('app-update-found');
      EventsOff('app-update-not-found');
    };
  }, []);

  const openRepo = () => {
    BrowserOpenURL('https://gitlab.com/bherville/mundus');
  };

  const handleCheckUpdate = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    toast('Checking for application updates...', { icon: '🔍', id: 'app-update' });
    try {
      const queueFunc = (window as any).go?.main?.App?.QueueAppUpdateCheck;
      if (queueFunc) {
        await queueFunc();
      } else {
        toast.error('Update check not supported on this platform.', { id: 'app-update' });
        setIsCheckingUpdate(false);
      }
    } catch (e: any) {
      toast.error('Failed to queue update check: ' + e, { id: 'app-update' });
      setIsCheckingUpdate(false);
    }
  };

  const handleApplyUpdate = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    toast('Applying update. Mundus will restart shortly...', { icon: '⚙️', duration: 5000 });
    try {
      const applyFunc = (window as any).go?.main?.App?.ApplyAppUpdate;
      if (applyFunc) {
        await applyFunc();
      }
    } catch (e: any) {
      toast.error('Failed to apply update: ' + e);
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto space-y-8 animate-in fade-in zoom-in duration-300">
      <div className="flex flex-col items-center space-y-4">
        <div className="w-32 h-32 bg-eso-charcoal rounded-full flex items-center justify-center border-4 border-eso-gold shadow-lg shadow-eso-gold/20 overflow-hidden relative group">
          <img 
            src="/appicon.png" 
            alt="Mundus Logo" 
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            onError={(e) => {
              // Fallback to text if image fails to load
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <span className="absolute text-5xl font-display text-eso-gold opacity-0 group-hover:opacity-0 transition-opacity">M</span>
        </div>
        <h1 className="text-5xl font-display text-eso-gold tracking-widest uppercase">Mundus</h1>
        <p className="text-xl text-eso-stone font-medium">v{version}</p>
      </div>

      <div className="bg-eso-navy/80 p-8 rounded-xl border border-eso-charcoal w-full shadow-2xl backdrop-blur-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-eso-gold to-transparent opacity-50" />
        
        <div className="space-y-6 text-center">
          <p className="text-lg text-eso-light leading-relaxed">
            Mundus is a modern, open-source addon manager for <span className="text-eso-gold font-semibold">The Elder Scrolls Online</span>.
          </p>
          
          <div className="bg-eso-charcoal/30 rounded-lg p-4 border border-eso-charcoal mx-auto max-w-md">
            {updateInfo ? (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-eso-gold">
                  <Download className="w-5 h-5" />
                  <span className="font-bold">Version {updateInfo.version} Available</span>
                </div>
                <p className="text-sm text-eso-stone line-clamp-2">{updateInfo.release_notes || 'A new version of Mundus is available.'}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsChangelogOpen(true)}
                    className="flex-1 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors border border-eso-stone/30 hover:border-eso-gold/50"
                  >
                    View Changelog
                  </button>
                  <button
                    onClick={handleApplyUpdate}
                    disabled={isUpdating}
                    className="flex-1 flex justify-center items-center gap-2 px-4 py-2 bg-eso-gold text-eso-charcoal font-bold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50"
                  >
                    {isUpdating ? 'Installing...' : 'Install Update'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleCheckUpdate}
                disabled={isCheckingUpdate}
                className="w-full flex justify-center items-center gap-2 px-4 py-2 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-colors border border-eso-stone/30 hover:border-eso-gold/50 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                {isCheckingUpdate ? 'Checking...' : 'Check for App Update'}
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 border-t border-eso-charcoal/50">
            <button
              onClick={openRepo}
              className="flex items-center gap-2 px-6 py-3 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-light rounded-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-eso-gold/10 group"
            >
              <Gitlab className="w-5 h-5 group-hover:text-eso-gold transition-colors" />
              <span>View Repository</span>
              <ExternalLink className="w-4 h-4 ml-2 opacity-50" />
            </button>
          </div>
        </div>
      </div>

      <div className="text-center space-y-2 mt-8">
        <p className="text-eso-stone text-sm">
          © {new Date().getFullYear()} Bherville. All rights reserved.
        </p>
        <p className="text-eso-stone/60 text-xs">
          Not affiliated with ZeniMax Online Studios or Bethesda Softworks.
        </p>
      </div>

      {updateInfo && (
        <ChangelogModal 
          isOpen={isChangelogOpen} 
          version={updateInfo.version} 
          releaseNotes={updateInfo.release_notes} 
          onClose={() => setIsChangelogOpen(false)} 
        />
      )}
    </div>
  );
}
