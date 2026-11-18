import React from "react";
import {
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Power,
  Database,
  Globe,
} from "lucide-react";
import { VendorSourceRecord } from "../../api";

interface VendorSourcesPanelProps {
  sources: VendorSourceRecord[];
  baselineRotationsCount: number;
  togglingId: string | null;
  refreshingSourceId: string | null;
  onToggleSource: (source: VendorSourceRecord) => void;
  onRefreshSource: (sourceId: string) => void;
}

export const VendorSourcesPanel: React.FC<VendorSourcesPanelProps> = ({
  sources,
  baselineRotationsCount,
  togglingId,
  refreshingSourceId,
  onToggleSource,
  onRefreshSource,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-white">
            Pluggable Data Sources
          </h3>
          <p className="text-xs text-gray-400">
            Enable or disable individual vendor adapters without deleting stored
            rotations. Baseline catalog holds {baselineRotationsCount} fallback
            rotation(s).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sources.map((src) => {
          const isExternalUrl = src.url.startsWith("http");
          const isToggling = togglingId === src.id;
          const isRefreshing = refreshingSourceId === src.id;

          let statusBadge = (
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-gray-500/10 text-gray-400 border border-gray-500/20">
              Never run
            </span>
          );
          if (src.last_status === "success") {
            statusBadge = (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                Success ({src.last_count})
              </span>
            );
          } else if (src.last_status === "error") {
            statusBadge = (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-red-500/15 text-red-300 border border-red-500/30">
                <XCircle className="w-3 h-3" />
                Error
              </span>
            );
          } else if (src.last_status === "empty") {
            statusBadge = (
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Empty (0)
              </span>
            );
          }

          return (
            <div
              key={src.id}
              className={`glass rounded-2xl border p-5 space-y-3 transition-colors ${
                src.enabled
                  ? "border-white/10"
                  : "border-white/5 opacity-75 bg-black/30"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {src.kind === "scrape" ? (
                      <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                    ) : (
                      <Database className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <h4 className="font-semibold text-sm text-white truncate">
                      {src.name}
                    </h4>
                    <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300">
                      {src.kind}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-400">
                      {src.schedule}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    {src.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isToggling}
                  onClick={() => onToggleSource(src)}
                  aria-label={`${src.enabled ? "Disable" : "Enable"} ${src.name}`}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                    src.enabled
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                      : "bg-gray-500/15 text-gray-300 border-white/15 hover:bg-white/10"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{src.enabled ? "Enabled" : "Disabled"}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-gray-500">Vendors:</span>
                {src.vendor_ids.map((vid) => (
                  <span
                    key={vid}
                    className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-amber-200/90"
                  >
                    {vid}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-white/5">
                <div className="min-w-0 truncate">
                  {isExternalUrl ? (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 truncate"
                    >
                      <span className="truncate">{src.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="font-mono text-gray-400">{src.url}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {statusBadge}
                  {src.kind === "scrape" && (
                    <button
                      type="button"
                      disabled={!src.enabled || isRefreshing}
                      onClick={() => onRefreshSource(src.id)}
                      className="px-2.5 py-1 rounded-lg text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`}
                      />
                      <span>Refresh</span>
                    </button>
                  )}
                </div>
              </div>

              {src.last_run_at && (
                <div className="text-[11px] text-gray-500">
                  Last run: {new Date(src.last_run_at).toLocaleString()}
                </div>
              )}

              {src.last_error && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-200 font-mono break-all">
                  {src.last_error}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
