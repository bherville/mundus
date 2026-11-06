import React, { useState, useEffect } from "react";
import {
  Share2,
  RefreshCw,
  Trash2,
  AlertCircle,
  Package,
  Layers,
  ArrowRight,
} from "lucide-react";
import { api, AdminShare } from "../api";

export const SharesView: React.FC = () => {
  const [shares, setShares] = useState<AdminShare[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShares = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getShares({
        limit: 50,
        status: statusFilter || undefined,
        kind: kindFilter || undefined,
      });
      setShares(res.shares);
      setTotal(res.total);
    } catch (err: any) {
      setError(err.message || "Failed to load shares");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShares();
  }, [statusFilter, kindFilter]);

  const handleDeleteShare = async (id: string) => {
    if (
      !window.confirm(
        "Are you sure you want to revoke/delete this share record?",
      )
    ) {
      return;
    }
    try {
      await api.deleteShare(id);
      await loadShares();
    } catch (err: any) {
      alert("Failed to delete share: " + err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Social Shares
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Monitor and moderate active addon and list recommendations between
            users.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-amber-400"
          >
            <option value="">All Statuses</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
            <option value="installed">Installed</option>
            <option value="dismissed">Dismissed</option>
          </select>

          {/* Kind Filter */}
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-amber-400"
          >
            <option value="">All Types</option>
            <option value="addon">Single Addon</option>
            <option value="list">Addon List</option>
          </select>

          <button
            onClick={loadShares}
            disabled={loading}
            className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="glass rounded-2xl border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-gray-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">From &rarr; To</th>
                <th className="py-3 px-4">Type & Payload</th>
                <th className="py-3 px-4">Message</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created / Expires</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <div className="inline-block w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mb-2" />
                    <p>Loading shares...</p>
                  </td>
                </tr>
              ) : shares.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No share records found.
                  </td>
                </tr>
              ) : (
                shares.map((sh) => (
                  <tr
                    key={sh.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 font-medium">
                        <span className="text-amber-300">
                          @{sh.sender_handle || "unknown"}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-gray-500" />
                        <span className="text-cyan-300">
                          @{sh.recipient_handle || "unknown"}
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-500 font-mono mt-0.5 select-all truncate max-w-xs">
                        {sh.id}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {sh.kind === "list" ? (
                          <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px] font-medium">
                            <Layers className="w-3 h-3" />
                            <span>
                              List ({sh.addon_ids?.length || 0} addons)
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[10px] font-medium font-mono">
                            <Package className="w-3 h-3" />
                            <span>{sh.addon_id || "Single Addon"}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-300 max-w-xs truncate">
                      {sh.message ? (
                        `"${sh.message}"`
                      ) : (
                        <span className="text-gray-600 italic">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          sh.status === "unread"
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            : sh.status === "installed"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : sh.status === "read"
                                ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                                : "bg-gray-500/10 text-gray-400 border-gray-500/20"
                        }`}
                      >
                        {sh.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-400 text-[11px]">
                      <div>{new Date(sh.created_at).toLocaleDateString()}</div>
                      <div className="text-[10px] text-gray-500">
                        Exp: {new Date(sh.expires_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDeleteShare(sh.id)}
                        className="p-1.5 rounded-lg text-red-400/80 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                        title="Delete / Revoke Share"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-white/5 bg-white/[0.01] text-[11px] text-gray-500">
          Showing {shares.length} of {total} shares in D1
        </div>
      </div>
    </div>
  );
};
