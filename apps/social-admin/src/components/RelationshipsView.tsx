import React, { useState, useEffect } from "react";
import {
  HeartHandshake,
  ShieldAlert,
  RefreshCw,
  Trash2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { api, AdminFriendship, AdminBlock } from "../api";

export const RelationshipsView: React.FC = () => {
  const [subTab, setSubTab] = useState<"friends" | "blocks">("friends");

  const [friendships, setFriendships] = useState<AdminFriendship[]>([]);
  const [totalFriends, setTotalFriends] = useState(0);

  const [blocks, setBlocks] = useState<AdminBlock[]>([]);
  const [totalBlocks, setTotalBlocks] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (subTab === "friends") {
        const res = await api.getFriendships({ limit: 50 });
        setFriendships(res.friendships);
        setTotalFriends(res.total);
      } else {
        const res = await api.getBlocks({ limit: 50 });
        setBlocks(res.blocks);
        setTotalBlocks(res.total);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load relationship records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [subTab]);

  const handleDeleteFriendship = async (u1: string, u2: string) => {
    if (!window.confirm("Sever this friendship record between these users?"))
      return;
    try {
      await api.deleteFriendship(u1, u2);
      await loadData();
    } catch (err: any) {
      alert("Failed to delete friendship: " + err.message);
    }
  };

  const handleDeleteBlock = async (blockerId: string, blockedId: string) => {
    if (!window.confirm("Remove this block record?")) return;
    try {
      await api.deleteBlock(blockerId, blockedId);
      await loadData();
    } catch (err: any) {
      alert("Failed to delete block: " + err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Relationships & Moderation
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Audit friend connections, pending requests, and user blocklists.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-black/40 border border-white/10 rounded-xl p-0.5">
            <button
              onClick={() => setSubTab("friends")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                subTab === "friends"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/20"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Friendships</span>
            </button>
            <button
              onClick={() => setSubTab("blocks")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                subTab === "blocks"
                  ? "bg-red-500/15 text-red-300 border border-red-500/20"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Blocks</span>
            </button>
          </div>

          <button
            onClick={loadData}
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

      {/* Friendships Tab */}
      {subTab === "friends" && (
        <div className="glass rounded-2xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-gray-400 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Friend</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Requester</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-400">
                      <div className="inline-block w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mb-2" />
                      <p>Loading friendships...</p>
                    </td>
                  </tr>
                ) : friendships.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-400">
                      No friendship records found.
                    </td>
                  </tr>
                ) : (
                  friendships.map((f) => (
                    <tr
                      key={`${f.user_id}-${f.friend_id}`}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span className="font-medium text-amber-300">
                          @{f.user_handle || "unknown"}
                        </span>
                        <div className="text-[10px] text-gray-500 font-mono truncate max-w-xs">
                          {f.user_id}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-cyan-300">
                          @{f.friend_handle || "unknown"}
                        </span>
                        <div className="text-[10px] text-gray-500 font-mono truncate max-w-xs">
                          {f.friend_id}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            f.status === "accepted"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          }`}
                        >
                          {f.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-400 font-mono text-[11px] truncate max-w-xs">
                        {f.requester_id === f.user_id
                          ? `@${f.user_handle}`
                          : `@${f.friend_handle}`}
                      </td>
                      <td className="py-3 px-4 text-gray-400 text-[11px]">
                        {new Date(f.updated_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() =>
                            handleDeleteFriendship(f.user_id, f.friend_id)
                          }
                          className="p-1.5 rounded-lg text-red-400/80 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                          title="Sever Friendship"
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
            Showing {friendships.length} of {totalFriends} friendship rows
          </div>
        </div>
      )}

      {/* Blocks Tab */}
      {subTab === "blocks" && (
        <div className="glass rounded-2xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-gray-400 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Blocker</th>
                  <th className="py-3 px-4">Blocked User</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-gray-400">
                      <div className="inline-block w-6 h-6 border-2 border-red-400 border-t-transparent rounded-full animate-spin mb-2" />
                      <p>Loading blocks...</p>
                    </td>
                  </tr>
                ) : blocks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-gray-400">
                      No blocks found.
                    </td>
                  </tr>
                ) : (
                  blocks.map((b) => (
                    <tr
                      key={`${b.blocker_id}-${b.blocked_id}`}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span className="font-medium text-red-300">
                          @{b.blocker_handle || "unknown"}
                        </span>
                        <div className="text-[10px] text-gray-500 font-mono truncate max-w-xs">
                          {b.blocker_id}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-gray-300">
                          @{b.blocked_handle || "unknown"}
                        </span>
                        <div className="text-[10px] text-gray-500 font-mono truncate max-w-xs">
                          {b.blocked_id}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-400 text-[11px]">
                        {new Date(b.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() =>
                            handleDeleteBlock(b.blocker_id, b.blocked_id)
                          }
                          className="px-2.5 py-1 text-xs text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg transition-colors"
                          title="Remove Block"
                        >
                          Unblock
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-white/5 bg-white/[0.01] text-[11px] text-gray-500">
            Showing {blocks.length} of {totalBlocks} block records
          </div>
        </div>
      )}
    </div>
  );
};
