import React, { useState, useEffect } from "react";
import {
  Search,
  Edit,
  RefreshCw,
  Trash2,
  KeyRound,
  Copy,
  Check,
  AlertCircle,
  X,
  Shield,
  User,
} from "lucide-react";
import { api, AdminUser } from "../api";

export const UsersView: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editHandle, setEditHandle] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPrivacy, setEditPrivacy] = useState<
    "public" | "friends_only" | "private"
  >("public");
  const [savingEdit, setSavingEdit] = useState(false);

  const [rotatedTokenModal, setRotatedTokenModal] = useState<{
    handle: string;
    token: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const [deleteUserModal, setDeleteUserModal] = useState<AdminUser | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const loadUsers = async (searchQuery = q) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getUsers({ q: searchQuery, limit: 50 });
      setUsers(res.users);
      setTotal(res.total);
    } catch (err: any) {
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadUsers(q);
  };

  const openEdit = (user: AdminUser) => {
    setEditUser(user);
    setEditHandle(user.handle);
    setEditDisplayName(user.display_name);
    setEditEmail(user.email || "");
    setEditPrivacy(user.privacy_mode);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSavingEdit(true);
    try {
      await api.updateUser(editUser.id, {
        handle: editHandle.trim(),
        display_name: editDisplayName.trim(),
        email: editEmail.trim() || null,
        privacy_mode: editPrivacy,
      });
      setEditUser(null);
      await loadUsers();
    } catch (err: any) {
      alert("Failed to update user: " + err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRotateToken = async (user: AdminUser) => {
    if (
      !window.confirm(
        `Generate a new API token for @${user.handle}? Any currently logged-in clients for this user will require the new token.`,
      )
    ) {
      return;
    }
    try {
      const res = await api.rotateUserToken(user.id);
      setRotatedTokenModal({ handle: user.handle, token: res.token });
      setCopiedToken(false);
    } catch (err: any) {
      alert("Failed to rotate token: " + err.message);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserModal) return;
    setDeleting(true);
    try {
      await api.deleteUser(deleteUserModal.id);
      setDeleteUserModal(null);
      await loadUsers();
    } catch (err: any) {
      alert("Failed to delete user: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2500);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            User Accounts
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Manage user profiles, rename @handles, issue recovery tokens, or
            cascade delete.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search @handle, email, name..."
              className="pl-9 pr-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 w-56 sm:w-64"
            />
          </form>
          <button
            onClick={() => loadUsers()}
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

      {/* Users Table */}
      <div className="glass rounded-2xl border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-gray-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Privacy</th>
                <th className="py-3 px-4 text-center">Shares (Out / In)</th>
                <th className="py-3 px-4 text-center">Friends</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="inline-block w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mb-2" />
                    <p>Loading user database...</p>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No users found matching query.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center font-bold text-amber-400 uppercase">
                          {u.handle.slice(0, 2)}
                        </div>
                        <div>
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span>@{u.handle}</span>
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {u.display_name}
                          </div>
                          <div className="text-[9px] text-gray-600 font-mono select-all truncate max-w-xs">
                            {u.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-300">
                      {u.email || (
                        <span className="text-gray-600 italic">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          u.privacy_mode === "public"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : u.privacy_mode === "friends_only"
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                              : "bg-red-500/10 text-red-400 border-red-500/20"
                        }`}
                      >
                        {u.privacy_mode}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-gray-300">
                      <span className="text-amber-400">
                        {u.sent_shares_count ?? 0}
                      </span>{" "}
                      /{" "}
                      <span className="text-cyan-400">
                        {u.received_shares_count ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-gray-300">
                      {u.friends_count ?? 0}
                    </td>
                    <td className="py-3 px-4 text-gray-400 text-[11px]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                          title="Edit Profile & Handle"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleRotateToken(u)}
                          className="p-1.5 rounded-lg text-amber-400/80 hover:text-amber-300 hover:bg-amber-500/10 transition-colors"
                          title="Rotate Bearer Token"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteUserModal(u)}
                          className="p-1.5 rounded-lg text-red-400/80 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                          title="Delete User (Frees Handle)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-white/5 bg-white/[0.01] text-[11px] text-gray-500 flex items-center justify-between">
          <span>
            Showing {users.length} of {total} registered users
          </span>
          <span>Tip: Deleting a user immediately frees their @handle.</span>
        </div>
      </div>

      {/* Edit User Modal */}
      {editUser && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full glass rounded-2xl border border-white/10 p-6 space-y-4 shadow-2xl relative animate-scaleIn">
            <button
              onClick={() => setEditUser(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white">Edit User Profile</h3>
            <p className="text-xs text-gray-400">
              Modifying the @handle will update it globally across searches and
              frees the prior handle name.
            </p>

            <form onSubmit={handleSaveEdit} className="space-y-3 pt-2">
              <div>
                <label className="block text-xs text-gray-400 font-medium mb-1">
                  Handle
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={editHandle}
                    onChange={(e) =>
                      setEditHandle(e.target.value.replace(/^@/, ""))
                    }
                    className="w-full pl-7 pr-3 py-2 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-400 font-medium mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 font-medium mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="Optional email"
                  className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 font-medium mb-1">
                  Privacy Mode
                </label>
                <select
                  value={editPrivacy}
                  onChange={(e: any) => setEditPrivacy(e.target.value)}
                  className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="public">
                    Public (Discoverable by everyone)
                  </option>
                  <option value="friends_only">
                    Friends Only (Shares only from accepted friends)
                  </option>
                  <option value="private">
                    Private (Hidden from discovery)
                  </option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="px-4 py-2 text-xs text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-xl text-xs transition-colors disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rotated Token Modal */}
      {rotatedTokenModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full glass rounded-2xl border border-amber-500/30 p-6 space-y-4 shadow-2xl relative animate-scaleIn">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  New Bearer Token Generated
                </h3>
                <p className="text-xs text-gray-400">
                  For @{rotatedTokenModal.handle}
                </p>
              </div>
            </div>

            <div className="p-3 bg-black/60 border border-white/10 rounded-xl relative">
              <p className="text-[11px] text-gray-400 mb-1.5 font-medium">
                Copy this raw token now. It cannot be recovered later:
              </p>
              <div className="font-mono text-xs text-amber-300 break-all select-all pr-8">
                {rotatedTokenModal.token}
              </div>
              <button
                onClick={() => copyToClipboard(rotatedTokenModal.token)}
                className="absolute top-3 right-3 p-1.5 text-gray-400 hover:text-white bg-white/5 rounded-lg"
                title="Copy Token"
              >
                {copiedToken ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>

            <p className="text-xs text-gray-400 leading-relaxed">
              To use this account on a machine or dev build, paste this token
              into the desktop app config or invoke the API with{" "}
              <code className="text-amber-400">
                Authorization: Bearer &lt;token&gt;
              </code>
              .
            </p>

            <button
              onClick={() => setRotatedTokenModal(null)}
              className="w-full py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-medium transition-colors"
            >
              Done & Close
            </button>
          </div>
        </div>
      )}

      {/* Delete User Modal */}
      {deleteUserModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full glass rounded-2xl border border-red-500/30 p-6 space-y-4 shadow-2xl relative animate-scaleIn">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Delete User @{deleteUserModal.handle}?
                </h3>
                <p className="text-xs text-gray-400">Permanent Action</p>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              This will permanently delete user{" "}
              <strong className="text-white">@{deleteUserModal.handle}</strong>{" "}
              and cascade delete all their shares, friendship requests, and
              block records.
            </p>

            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-300">
              The handle <strong>@{deleteUserModal.handle}</strong> will be
              freed immediately and can be registered by a new account.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteUserModal(null)}
                className="px-4 py-2 text-xs text-gray-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                disabled={deleting}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-xl text-xs transition-colors disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Permanently Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
