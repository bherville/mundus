import React, { useState } from "react";
import {
  Shield,
  KeyRound,
  AlertCircle,
  Settings2,
  CheckCircle2,
  Lock,
} from "lucide-react";
import {
  api,
  setStoredToken,
  getStoredToken,
  getApiBaseUrl,
  setApiBaseUrl,
} from "../api";

interface AdminLoginProps {
  onSuccess: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess }) => {
  const [tokenInput, setTokenInput] = useState(getStoredToken());
  const [apiUrlInput, setApiUrlInput] = useState(getApiBaseUrl());
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = tokenInput.trim();
    if (!token) {
      setError("Please enter the Admin API Token.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setApiBaseUrl(apiUrlInput.trim());
      setStoredToken(token);
      // Validate credentials against stats endpoint
      await api.getStats();
      onSuccess();
    } catch (err: any) {
      setStoredToken("");
      setError(
        err.message ||
          "Authentication failed. Check your token and Cloudflare Zero Trust login.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full glass rounded-3xl p-8 border border-white/[0.08] shadow-2xl relative overflow-hidden">
        {/* Ambient Top Glow */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-32 bg-amber-500/10 blur-3xl pointer-events-none rounded-full" />

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/30 mb-4 shadow-[0_0_25px_rgba(212,175,55,0.2)]">
            <Shield className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-2xl font-extrabold text-neutral-100 tracking-tight">
            Mundus Admin
          </h1>
          <p className="text-sm text-neutral-400 mt-2">
            Operations console for user handles, social sharing, and Weekly
            Vendor Rests.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3 text-red-300 text-sm animate-fadeIn">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-400 mt-0.5" />
            <div>
              <p className="font-medium text-red-200">Authentication Error</p>
              <p className="text-xs text-red-300/80 mt-1">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5 flex items-center justify-between">
              <span>Admin API Token</span>
              <span className="text-[10px] text-amber-400/80 font-normal">
                Stored in Session
              </span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type="password"
                required
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter ADMIN_API_TOKEN secret..."
                className="w-full pl-9 pr-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40 transition-all"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className="text-xs text-gray-400 hover:text-amber-400 flex items-center gap-1 transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>
                {showSettings
                  ? "Hide API endpoint configuration"
                  : "Configure API endpoint URL"}
              </span>
            </button>

            {showSettings && (
              <div className="mt-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 space-y-2">
                <label className="block text-[11px] font-medium text-gray-400">
                  Mundus Worker Base URL
                </label>
                <input
                  type="text"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder="https://apps.bherville.com/mundus/api"
                  className="w-full px-3 py-1.5 bg-black/50 border border-white/10 rounded-lg text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-amber-400"
                />
                <p className="text-[10px] text-gray-500">
                  Default: Same-origin{" "}
                  <code className="text-amber-300/80">/mundus/api</code>.
                </p>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-semibold rounded-xl text-sm transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-4"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Access Admin Console</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-neutral-500">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Cloudflare Zero Trust Protected</span>
          </div>
          <span className="font-mono">apps.bherville.com</span>
        </div>
      </div>
    </div>
  );
};
