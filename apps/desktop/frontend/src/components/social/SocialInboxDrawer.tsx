import React, { useState, useEffect } from "react";
import {
  X,
  Inbox,
  Users,
  Download,
  Trash2,
  ShieldAlert,
  CheckCircle,
  Clock,
  Send,
  UserPlus,
  Loader2,
} from "lucide-react";
import { useSocialStore } from "../../stores/socialStore";
import { useAddonStore } from "../../stores/addonStore";
import { formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";

export function SocialInboxDrawer() {
  const {
    isInboxOpen,
    setInboxOpen,
    notifications,
    friends,
    incomingRequests,
    outgoingRequests,
    blockedUsers,
    markNotificationStatus,
    deleteNotification,
    respondFriendRequest,
    removeFriend,
    blockUser,
    unblockUser,
    sendFriendRequest,
    searchUsers,
    fetchNotifications,
    fetchFriends,
  } = useSocialStore();

  const { openShareLink, setImportWizardAddons } = useAddonStore();

  const [activeTab, setActiveTab] = useState<"inbox" | "friends">("inbox");
  const [friendQuery, setFriendQuery] = useState("");
  const [friendSearchResults, setFriendSearchResults] = useState<any[]>([]);
  const [isSearchingFriends, setIsSearchingFriends] = useState(false);

  useEffect(() => {
    if (isInboxOpen) {
      fetchNotifications();
      fetchFriends();
    }
  }, [isInboxOpen, fetchNotifications, fetchFriends]);

  useEffect(() => {
    const trimmed = friendQuery.trim().replace(/^@/, "");
    if (!trimmed) {
      setFriendSearchResults([]);
      setIsSearchingFriends(false);
      return;
    }
    let isCurrent = true;
    setIsSearchingFriends(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchUsers(trimmed);
        if (isCurrent) {
          setFriendSearchResults(results || []);
        }
      } catch {
        if (isCurrent) setFriendSearchResults([]);
      } finally {
        if (isCurrent) setIsSearchingFriends(false);
      }
    }, 200);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [friendQuery, searchUsers]);

  if (!isInboxOpen) return null;

  const handleInspect = async (notif: any) => {
    try {
      await markNotificationStatus(notif.id, "read");
      if (notif.kind === "list" && notif.addon_ids?.length > 0) {
        setInboxOpen(false);
        // Load addons into ImportWizardModal
        const rawLink = `mundus://import?ids=${notif.addon_ids.join(",")}`;
        await openShareLink(rawLink);
      } else if (notif.kind === "addon" && notif.addon_id) {
        setInboxOpen(false);
        const rawLink = `mundus://install/${notif.addon_id}`;
        await openShareLink(rawLink);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to inspect shared addon");
    }
  };

  const handleFriendSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendQuery.trim()) return;
    setIsSearchingFriends(true);
    try {
      const results = await searchUsers(friendQuery.trim());
      setFriendSearchResults(results);
    } finally {
      setIsSearchingFriends(false);
    }
  };

  const unreadCount = notifications.filter((n) => n.status === "unread").length;

  return (
    <div
      data-testid="social-inbox-backdrop"
      onClick={() => setInboxOpen(false)}
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-eso-navy border-l border-eso-charcoal w-full max-w-md h-full flex flex-col shadow-2xl animate-slide-left"
      >
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-center bg-eso-navy/90">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-eso-light flex items-center gap-2">
              <Inbox className="w-5 h-5 text-eso-gold" />
              Social & Inbox
            </h2>
            {unreadCount > 0 && (
              <span className="bg-eso-gold text-eso-navy font-bold text-xs px-2 py-0.5 rounded-full">
                {unreadCount} new
              </span>
            )}
          </div>
          <button
            onClick={() => setInboxOpen(false)}
            className="p-2 text-eso-stone hover:text-eso-light rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-eso-charcoal bg-eso-charcoal/20">
          <button
            onClick={() => setActiveTab("inbox")}
            className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${
              activeTab === "inbox"
                ? "border-eso-gold text-eso-gold bg-eso-charcoal/40"
                : "border-transparent text-eso-stone hover:text-eso-light"
            }`}
          >
            <Inbox className="w-4 h-4" />
            Inbox ({notifications.length})
          </button>
          <button
            onClick={() => setActiveTab("friends")}
            className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${
              activeTab === "friends"
                ? "border-eso-gold text-eso-gold bg-eso-charcoal/40"
                : "border-transparent text-eso-stone hover:text-eso-light"
            }`}
          >
            <Users className="w-4 h-4" />
            Friends ({friends.length})
            {incomingRequests.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-eso-gold animate-pulse" />
            )}
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab === "inbox" ? (
            notifications.length === 0 ? (
              <div className="text-center py-20 text-eso-stone space-y-2">
                <Inbox className="w-10 h-10 mx-auto text-eso-charcoal-light" />
                <p className="text-sm">Your inbox is clear.</p>
                <p className="text-xs">
                  When other players share addons with you, they will appear here.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-4 rounded-xl border transition-all ${
                    notif.status === "unread"
                      ? "bg-eso-charcoal/40 border-eso-gold/40 shadow-sm"
                      : "bg-eso-navy/40 border-eso-charcoal opacity-85"
                  }`}
                >
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <div>
                      <div className="font-semibold text-sm text-eso-light flex items-center gap-2">
                        <span>@{notif.sender_handle}</span>
                        {notif.status === "unread" && (
                          <span className="bg-eso-gold/20 text-eso-gold text-[10px] font-bold px-1.5 py-0.5 rounded">
                            NEW
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-eso-stone flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>
                          {formatDistanceToNow(notif.created_at, {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={async () => {
                          if (notif.sender_id) {
                            try {
                              await blockUser(notif.sender_id);
                              toast.success(`Blocked @${notif.sender_handle}`);
                            } catch (err: any) {
                              toast.error(err.message || "Failed to block user");
                            }
                          }
                        }}
                        className="p-1.5 text-eso-stone hover:text-amber-400 rounded transition-colors"
                        title={`Block @${notif.sender_handle}`}
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteNotification(notif.id)}
                        className="p-1.5 text-eso-stone hover:text-red-400 rounded transition-colors"
                        title="Delete notification"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {notif.message && (
                    <p className="text-xs text-eso-stone bg-eso-charcoal/50 p-2.5 rounded-lg mb-3 italic">
                      "{notif.message}"
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-semibold text-eso-gold">
                      {notif.kind === "list"
                        ? `Shared Addon List (${notif.addon_ids?.length || 0} addons)`
                        : `Single Addon (${notif.addon_id})`}
                    </span>
                    <button
                      onClick={() => handleInspect(notif)}
                      className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors flex items-center gap-1.5 shadow"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Inspect & Install
                    </button>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="space-y-6">
              {/* Add Friend Search */}
              <form onSubmit={handleFriendSearch} className="space-y-2">
                <label className="block text-xs font-semibold text-eso-stone uppercase tracking-wider">
                  Add Friend by @handle or Email
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. dragonborn"
                    value={friendQuery}
                    onChange={(e) => setFriendQuery(e.target.value)}
                    className="flex-1 bg-eso-charcoal/50 border border-eso-charcoal rounded-lg px-3 py-1.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                  />
                  <button
                    type="submit"
                    disabled={!friendQuery.trim() || isSearchingFriends}
                    className="px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold font-semibold rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center gap-1"
                  >
                    {isSearchingFriends ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    Search
                  </button>
                </div>
                {friendSearchResults.length > 0 && (
                  <div className="bg-eso-charcoal/60 border border-eso-charcoal rounded-xl divide-y divide-eso-charcoal mt-2">
                    {friendSearchResults.map((u) => (
                      <div
                        key={u.id}
                        className="p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="text-sm font-semibold text-eso-light">
                            {u.display_name}
                          </div>
                          <div className="text-xs text-eso-stone">
                            @{u.handle}
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              await sendFriendRequest(u.id);
                              toast.success(`Friend request sent to @${u.handle}`);
                              setFriendSearchResults([]);
                              setFriendQuery("");
                            } catch (err: any) {
                              toast.error(err.message || "Failed to send request");
                            }
                          }}
                          className="px-2.5 py-1 bg-eso-gold text-eso-navy font-bold text-xs rounded hover:bg-yellow-500 transition-colors"
                        >
                          Add Friend
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </form>

              {/* Incoming Requests */}
              {incomingRequests.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-eso-gold uppercase tracking-wider">
                    Incoming Requests ({incomingRequests.length})
                  </h4>
                  <div className="space-y-2">
                    {incomingRequests.map((req) => (
                      <div
                        key={req.user_id}
                        className="p-3 bg-eso-charcoal/40 border border-eso-charcoal rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="text-sm font-semibold text-eso-light">
                            {req.display_name}
                          </div>
                          <div className="text-xs text-eso-stone">
                            @{req.handle}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => respondFriendRequest(req.user_id, true)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded transition-colors"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => respondFriendRequest(req.user_id, false)}
                            className="px-2.5 py-1 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-stone text-xs rounded transition-colors"
                          >
                            Decline
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                await blockUser(req.user_id);
                                toast.success(`Blocked @${req.handle}`);
                              } catch (err: any) {
                                toast.error(err.message || "Failed to block user");
                              }
                            }}
                            className="px-2.5 py-1 bg-eso-charcoal hover:bg-red-950/40 text-red-400 text-xs rounded transition-colors"
                          >
                            Block
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Friends List */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-eso-stone uppercase tracking-wider">
                  Friends ({friends.length})
                </h4>
                {friends.length === 0 ? (
                  <p className="text-xs text-eso-stone italic">
                    No friends added yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {friends.map((f) => (
                      <div
                        key={f.id}
                        className="p-3 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="text-sm font-semibold text-eso-light">
                            {f.display_name}
                          </div>
                          <div className="text-xs text-eso-stone">
                            @{f.handle}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => removeFriend(f.id)}
                            className="text-xs text-eso-stone hover:text-red-400 underline"
                          >
                            Unfriend
                          </button>
                          <button
                            onClick={() => blockUser(f.id)}
                            className="text-xs text-red-400 hover:text-red-300 underline"
                          >
                            Block
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Blocked Users Section */}
              {blockedUsers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-eso-charcoal">
                  <h4 className="text-xs font-bold text-eso-stone uppercase tracking-wider flex items-center justify-between">
                    <span>Blocked Users ({blockedUsers.length})</span>
                  </h4>
                  <div className="space-y-2">
                    {blockedUsers.map((b) => (
                      <div
                        key={b.id}
                        className="p-3 bg-eso-charcoal/20 border border-eso-charcoal rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="text-sm font-semibold text-eso-stone line-through">
                            {b.display_name}
                          </div>
                          <div className="text-xs text-eso-charcoal-light">
                            @{b.handle}
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              await unblockUser(b.id);
                              toast.success(`Unblocked @${b.handle}`);
                            } catch (err: any) {
                              toast.error(err.message || "Failed to unblock user");
                            }
                          }}
                          className="px-2.5 py-1 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-gold text-xs font-semibold rounded transition-colors"
                        >
                          Unblock
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
