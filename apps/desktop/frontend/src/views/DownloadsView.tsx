import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';
import { Download, Loader2 } from 'lucide-react';
import { QueueDownload } from '../../wailsjs/go/main/App';
import { ErrorBox } from '../components/UIComponents';

export function DownloadsView() {
  const [url, setUrl] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const { installFromURL, fetchInstalled } = useAddonStore();

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLocalError(null);

    try {
      await QueueDownload(url.trim());
      setUrl('');
    } catch (err: any) {
      setLocalError(err.message || String(err));
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto pt-10">
      <div>
        <h1 className="text-3xl font-display text-eso-light mb-2 flex items-center gap-3">
          <Download className="w-8 h-8 text-eso-gold" />
          Download Addon
        </h1>
        <p className="text-eso-stone">
          Paste the ESOUI download link or Addon ID below to install it directly.
        </p>
      </div>

      <div className="bg-eso-navy/50 p-6 rounded-xl border border-eso-charcoal">
        <form onSubmit={handleDownload} className="space-y-4">
          <div>
            <label htmlFor="url" className="block text-sm font-medium text-eso-light mb-2">
              ESOUI URL or Addon ID
            </label>
            <input
              id="url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="e.g. https://www.esoui.com/downloads/info477..."
              className="w-full bg-eso-charcoal border border-eso-charcoal-light text-eso-light rounded-lg px-4 py-3 focus:outline-none focus:border-eso-gold transition-colors"
              disabled={isProcessing}
            />
          </div>

          <button
            type="submit"
            disabled={!url.trim() || isProcessing}
            className="w-full flex items-center justify-center gap-2 bg-eso-gold text-eso-navy px-6 py-3 rounded-lg font-bold hover:bg-yellow-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Downloading...
              </>
            ) : (
              <>
                <Download className="w-5 h-5" />
                Download & Install
              </>
            )}
          </button>
        </form>

        {localError && (
          <div className="mt-4">
            <ErrorBox error={localError} />
          </div>
        )}
      </div>

      <div className="bg-eso-charcoal/50 p-6 rounded-xl text-sm text-eso-stone">
        <h3 className="text-eso-light font-bold mb-2">How it works</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>Find the addon you want on <strong>ESOUI.com</strong></li>
          <li>Copy the URL from your browser's address bar (or just the ID number)</li>
          <li>Paste it here and hit Download</li>
          <li>Mundus will automatically download the ZIP and extract it to your AddOns folder</li>
        </ul>
      </div>
    </div>
  );
}
