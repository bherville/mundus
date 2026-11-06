import React, { useState, useEffect } from "react";
import {
  Users,
  Share2,
  HeartHandshake,
  ShieldAlert,
  Sparkles,
  Download,
  Trash2,
  RefreshCw,
  CheckCircle,
  Clock,
} from "lucide-react";
import { api, AdminStats } from "../api";

interface DashboardViewProps {
  onNavigateUsers: () => void;
  onNavigateShares: () => void;
  onNavigateRelationships: () => void;
  onOpenPurgeModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigateUsers,
  onNavigateShares,
  onNavigateRelationships,
  onOpenPurgeModal,
}) => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cleanupMessage, setCleanupMessage] = useState<string | null>(null);
  const [cleaningUp, setCleaningUp] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStats();
      setStats(res.stats);
    } catch (err: any) {
      setError(err.message || "Failed to load database stats");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleCleanup = async () => {
    setCleaningUp(true);
    setCleanupMessage(null);
    try {
      const res = await api.runCleanup();
      setCleanupMessage(`Cleaned up ${res.deleted_count} expired share(s).`);
      await fetchStats();
    } catch (err: any) {
      setError(err.message || "Failed to run expired shares cleanup");
    } finally {
      setCleaningUp(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const [statsRes, usersRes, sharesRes, friendsRes, blocksRes] =
        await Promise.all([
          api.getStats(),
          api.getUsers({ limit: 100 }),
          api.getShares({ limit: 100 }),
          api.getFriendships({ limit: 100 }),
          api.getBlocks({ limit: 100 }),
        ]);

      const snapshot = {
        exported_at: new Date().toISOString(),
        stats: statsRes.stats,
        users: usersRes.users,
        shares: sharesRes.shares,
        friendships: friendsRes.friendships,
        blocks: blocksRes.blocks,
      };

      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mundus-social-db-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || "Failed to export DB snapshot");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Database Overview
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Real-time aggregate status of Mundus Social D1 storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchStats}
            disabled={loading}
            className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-medium text-gray-300 hover:text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="px-3.5 py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl text-xs font-medium text-amber-300 flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? "Exporting..." : "Export Snapshot"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-xs underline hover:text-red-200"
          >
            Dismiss
          </button>
        </div>
      )}

      {cleanupMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>{cleanupMessage}</span>
        </div>
      )}

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Users Card */}
        <div
          onClick={onNavigateUsers}
          className="glass-interactive rounded-2xl p-5 cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Total Users
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? "..." : (stats?.total_users ?? 0)}
            </span>
            <p className="text-xs text-amber-400/90 mt-1 flex items-center gap-1">
              <span>View user directory & tokens &rarr;</span>
            </p>
          </div>
        </div>

        {/* Shares Card */}
        <div
          onClick={onNavigateShares}
          className="glass-interactive rounded-2xl p-5 cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Total Shares
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Share2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? "..." : (stats?.total_shares ?? 0)}
            </span>
            <p className="text-xs text-cyan-400/90 mt-1 flex items-center gap-1">
              <span>{stats?.unread_shares ?? 0} unread &rarr;</span>
            </p>
          </div>
        </div>

        {/* Friendships Card */}
        <div
          onClick={onNavigateRelationships}
          className="glass-interactive rounded-2xl p-5 cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Friendships
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <HeartHandshake className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? "..." : (stats?.total_friendships ?? 0)}
            </span>
            <p className="text-xs text-emerald-400/90 mt-1 flex items-center gap-1">
              <span>
                {stats?.pending_friendships ?? 0} pending requests &rarr;
              </span>
            </p>
          </div>
        </div>

        {/* Blocks Card */}
        <div
          onClick={onNavigateRelationships}
          className="glass-interactive rounded-2xl p-5 cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Moderation Blocks
            </span>
            <div className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? "..." : (stats?.total_blocks ?? 0)}
            </span>
            <p className="text-xs text-red-400/90 mt-1 flex items-center gap-1">
              <span>View moderation list &rarr;</span>
            </p>
          </div>
        </div>
      </div>

      {/* Maintenance & Operational Tools */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Retention & Expired Cleanup */}
        <div className="glass rounded-2xl p-6 border border-white/10 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Data Retention Policy
              </h3>
              <p className="text-xs text-gray-400">
                30-day automated TTL on user shares
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            Shares older than 30 days are automatically pruned by Cloudflare
            Worker cron at 03:00 UTC daily. There are currently{" "}
            <strong className="text-amber-400">
              {stats?.expired_shares ?? 0}
            </strong>{" "}
            shares pending retention cleanup in the database.
          </p>
          <button
            onClick={handleCleanup}
            disabled={cleaningUp}
            className="px-4 py-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 rounded-xl text-xs font-medium text-amber-300 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {cleaningUp ? "Pruning..." : "Run Expired Shares Cleanup Now"}
            </span>
          </button>
        </div>

        {/* Emergency Reset & Database Wipe */}
        <div className="glass rounded-2xl p-6 border border-red-500/20 space-y-4 relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-red-200">
                Database Purge
              </h3>
              <p className="text-xs text-gray-400">
                Dev & Staging Reset Utility
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            Wipe all rows across <code className="text-red-300">shares</code>,{" "}
            <code className="text-red-300">friendships</code>,{" "}
            <code className="text-red-300">blocks</code>, and{" "}
            <code className="text-red-300">users</code> tables. This permanently
            clears test accounts and frees all handles.
          </p>
          <button
            onClick={onOpenPurgeModal}
            className="px-4 py-2 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 rounded-xl text-xs font-medium text-red-300 flex items-center gap-2 transition-all"
          >
            <Trash2 className="w-4 h-4" />
            <span>Purge All Database Tables...</span>
          </button>
        </div>
      </div>
    </div>
  );
};
