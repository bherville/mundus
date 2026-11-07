import React, { useState, useEffect, useMemo } from "react";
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
  Package,
  Layers,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useSocialStore } from "../../stores/socialStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useAddonStore } from "../../stores/addonStore";
import { PreviewSharedAddons } from "../../../wailsjs/go/main/App";
import { formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";
import { HelpButton } from "../help/HelpButton";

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
    requestOnboarding,
    dismissProfileResetNotice,
  } = useSocialStore();

  const config = useSettingsStore((s) => s.config);
  const hasProfileResetNotice = Boolean(config?.social_profile_reset_notice);

  const { openShareLink, setImportWizardAddons, installed, catalog } = useAddonStore();

  const [activeTab, setActiveTab] = useState<"inbox" | "friends">("inbox");
  const [friendQuery, setFriendQuery] = useState("");
  const [friendSearchResults, setFriendSearchResults] = useState<any[]>([]);
  const [isSearchingFriends, setIsSearchingFriends] = useState(false);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [expandedListNotifs, setExpandedListNotifs] = useState<Record<string, boolean>>({});
  const [resolvedAddonMeta, setResolvedAddonMeta] = useState<Record<string, any>>({});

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

  // Resolve metadata for addons referenced in notifications
  useEffect(() => {
    if (!isInboxOpen || notifications.length === 0) return;

    const neededIds = new Set<string>();
    for (const notif of notifications) {
      if (notif.kind === "addon" && notif.addon_id) {
        neededIds.add(notif.addon_id);
      } else if (notif.kind === "list" && notif.addon_ids) {
        for (const id of notif.addon_ids) {
          if (id) neededIds.add(id);
        }
      }
    }

    const installedMap = new Map<string, any>();
    for (const inst of installed || []) {
      if (inst?.metadata?.id) {
        installedMap.set(inst.metadata.id, inst.metadata);
        installedMap.set(inst.metadata.id.replace(/^mundus:/, ""), inst.metadata);
      }
    }

    const catalogMap = new Map<string, any>();
    for (const cat of catalog || []) {
      if (cat?.id) {
        catalogMap.set(cat.id, cat);
        catalogMap.set(cat.id.replace(/^mundus:/, ""), cat);
      }
    }

    const initialResolved: Record<string, any> = {};
    const missingIds: string[] = [];

    for (const id of neededIds) {
      const clean = id.replace(/^mundus:/, "");
      if (installedMap.has(id)) {
        initialResolved[id] = { ...installedMap.get(id), is_installed: true };
      } else if (installedMap.has(clean)) {
        initialResolved[id] = { ...installedMap.get(clean), is_installed: true };
      } else if (catalogMap.has(id)) {
        initialResolved[id] = { ...catalogMap.get(id), is_installed: false };
      } else if (catalogMap.has(clean)) {
        initialResolved[id] = { ...catalogMap.get(clean), is_installed: false };
      } else {
        missingIds.push(id);
      }
    }

    setResolvedAddonMeta((prev) => ({ ...prev, ...initialResolved }));

    if (missingIds.length > 0) {
      let isMounted = true;
      PreviewSharedAddons(missingIds)
        .then((previewList: any[]) => {
          if (!isMounted || !Array.isArray(previewList)) return;
          setResolvedAddonMeta((prev) => {
            const next = { ...prev };
            for (const item of previewList) {
              const m = item?.metadata || item;
              if (m?.id) {
                next[m.id] = {
                  ...m,
                  is_installed: item.status === "Installed" || Boolean(installedMap.get(m.id)),
                };
              }
            }
            return next;
          });
        })
        .catch(() => {});
      return () => {
        isMounted = false;
      };
    }
  }, [isInboxOpen, notifications, installed, catalog]);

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

  const handleBlockWithFeedback = async (
    userId: string,
    handle: string,
  ) => {
    try {
      await blockUser(userId);
      toast(
        (t) => (
          <div className="flex items-center gap-2">
            <span>Blocked @{handle}</span>
            <button
              onClick={async () => {
                toast.dismiss(t.id);
                try {
                  await unblockUser(userId);
                  toast.success(`Unblocked @${handle}`);
                } catch {
                  toast.error(`Failed to unblock @${handle}`);
                }
              }}
              className="px-2 py-0.5 bg-eso-gold text-eso-navy text-xs font-bold rounded hover:bg-yellow-500"
            >
              Undo
            </button>
          </div>
        ),
        { duration: 6000 },
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to block user");
    }
  };

  const handleRespond = async (
    requesterId: string,
    handle: string,
    accept: boolean,
  ) => {
    const key = `respond-${requesterId}`;
    setActionLoading((prev) => ({ ...prev, [key]: true }));
    try {
      await respondFriendRequest(requesterId, accept);
      if (accept) {
        toast.success(`Accepted friend request from @${handle}!`);
      } else {
        toast(`Declined friend request from @${handle}`);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to respond to friend request");
    } finally {
      setActionLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const unreadNotificationsCount = notifications.filter(
    (n) => n.status === "unread",
  ).length;
  const inboxUnreadCount =
    unreadNotificationsCount + (hasProfileResetNotice ? 1 : 0);
  const friendsUnreadCount = incomingRequests.length;
  const totalNewCount = inboxUnreadCount + friendsUnreadCount;

  const incomingIds = new Set(incomingRequests.map((r) => r.user_id));
  const outgoingIds = new Set(outgoingRequests.map((r) => r.user_id));
  const friendIds = new Set(friends.map((f) => f.id));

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
              <span>Inbox</span>
              <HelpButton topicId="social-sharing#inbox-and-friends" />
            </h2>
            {totalNewCount > 0 && (
              <span
                data-testid="inbox-header-badge"
                className="bg-eso-gold text-eso-navy font-bold text-xs px-2 py-0.5 rounded-full"
              >
                {totalNewCount} new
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
            {inboxUnreadCount > 0 && (
              <span
                data-testid="inbox-tab-badge"
                className="bg-eso-gold text-eso-navy text-[10px] font-bold px-1.5 py-0.5 rounded-full"
              >
                {inboxUnreadCount}
              </span>
            )}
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
            {friendsUnreadCount > 0 && (
              <span
                data-testid="friends-tab-badge"
                className="bg-eso-gold text-eso-navy text-[10px] font-bold px-1.5 py-0.5 rounded-full"
              >
                {friendsUnreadCount}
              </span>
            )}
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab === "inbox" ? (
            <>
              {hasProfileResetNotice && (
                <div
                  data-testid="profile-reset-notice"
                  className="p-4 rounded-xl border bg-amber-950/30 border-amber-700/60 shadow-sm space-y-3"
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-amber-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>System Notice</span>
                    <span className="bg-eso-gold/20 text-eso-gold text-[10px] font-bold px-1.5 py-0.5 rounded">
                      NEW
                    </span>
                  </div>
                  <p className="text-xs text-eso-light">
                    Your social profile was reset or removed. Please claim a new
                    @handle.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => requestOnboarding()}
                      className="px-3 py-1.5 bg-eso-gold text-eso-navy text-xs font-bold rounded-lg hover:bg-yellow-500 transition-colors"
                    >
                      Claim New @Handle
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissProfileResetNotice()}
                      className="px-3 py-1.5 bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-stone text-xs rounded-lg transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
              {notifications.length === 0 ? (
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
                        onClick={() =>
                          notif.sender_id &&
                          handleBlockWithFeedback(
                            notif.sender_id,
                            notif.sender_handle,
                          )
                        }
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

                  {/* Rich Addon / List Details */}
                  {notif.kind === "addon" && notif.addon_id && (
                    <div className="bg-eso-charcoal/40 border border-eso-charcoal rounded-lg p-2.5 mb-3">
                      {resolvedAddonMeta[notif.addon_id] ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-eso-light truncate flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 text-eso-gold shrink-0" />
                              {resolvedAddonMeta[notif.addon_id].name ||
                                `Addon ${notif.addon_id}`}
                            </span>
                            {resolvedAddonMeta[notif.addon_id].is_installed && (
                              <span className="bg-emerald-950/60 text-emerald-400 border border-emerald-800 text-[10px] font-bold px-1.5 py-0.2 rounded shrink-0">
                                Installed
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-eso-stone">
                            {resolvedAddonMeta[notif.addon_id].author && (
                              <span>by {resolvedAddonMeta[notif.addon_id].author}</span>
                            )}
                            {resolvedAddonMeta[notif.addon_id].version && (
                              <span>v{resolvedAddonMeta[notif.addon_id].version}</span>
                            )}
                            {resolvedAddonMeta[notif.addon_id].category && (
                              <span className="bg-eso-navy/60 px-1.5 py-0.5 rounded text-[10px]">
                                {resolvedAddonMeta[notif.addon_id].category}
                              </span>
                            )}
                          </div>
                          {resolvedAddonMeta[notif.addon_id].description && (
                            <p className="text-[11px] text-eso-stone line-clamp-2 pt-0.5">
                              {resolvedAddonMeta[notif.addon_id].description}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-eso-stone">
                          <Package className="w-3.5 h-3.5 text-eso-gold shrink-0" />
                          <span>Addon ID: {notif.addon_id}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {notif.kind === "list" && notif.addon_ids && (
                    <div className="bg-eso-charcoal/40 border border-eso-charcoal rounded-lg p-2.5 mb-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-eso-light">
                        <span className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-eso-gold" />
                          Shared Addon List ({notif.addon_ids.length} items)
                        </span>
                        {notif.addon_ids.length > 3 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedListNotifs((prev) => ({
                                ...prev,
                                [notif.id]: !prev[notif.id],
                              }))
                            }
                            className="text-[11px] text-eso-gold hover:underline flex items-center gap-0.5"
                          >
                            {expandedListNotifs[notif.id] ? (
                              <>
                                <span>Show Less</span>
                                <ChevronUp className="w-3 h-3" />
                              </>
                            ) : (
                              <>
                                <span>Show All</span>
                                <ChevronDown className="w-3 h-3" />
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        {(expandedListNotifs[notif.id]
                          ? notif.addon_ids
                          : notif.addon_ids.slice(0, 3)
                        ).map((aid: string) => {
                          const meta = resolvedAddonMeta[aid];
                          return (
                            <div
                              key={aid}
                              className="flex items-center justify-between text-xs py-1 border-t border-eso-charcoal/40 first:border-0"
                            >
                              <div className="truncate pr-2">
                                <span className="font-medium text-eso-light">
                                  {meta?.name || `Addon ${aid}`}
                                </span>
                                {meta?.author && (
                                  <span className="text-[10px] text-eso-stone ml-1">
                                    by {meta.author}
                                  </span>
                                )}
                              </div>
                              {meta?.is_installed ? (
                                <span className="text-[10px] text-emerald-400 font-bold shrink-0">
                                  ✓ Installed
                                </span>
                              ) : (
                                <span className="text-[10px] text-eso-stone shrink-0">
                                  Not installed
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-semibold text-eso-gold">
                      {notif.kind === "list"
                        ? `${notif.addon_ids?.length || 0} Addons in List`
                        : ((notif.addon_id && resolvedAddonMeta[notif.addon_id]?.name) || `Single Addon (${notif.addon_id})`)}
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
            )}

            {/* Blocked Users hint banner in Inbox tab */}
            {blockedUsers.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("friends")}
                  className="w-full py-2 px-3 bg-eso-charcoal/30 hover:bg-eso-charcoal/60 border border-eso-charcoal/60 rounded-xl text-xs text-eso-stone hover:text-eso-light transition-colors flex items-center justify-between"
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-eso-gold" />
                    <span>{blockedUsers.length} blocked user{blockedUsers.length !== 1 ? "s" : ""}</span>
                  </span>
                  <span className="text-eso-gold text-[11px] font-semibold underline">
                    Manage in Friends tab →
                  </span>
                </button>
              </div>
            )}
          </>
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
                        {friendIds.has(u.id) || u.is_friend ? (
                          <span className="px-2.5 py-1 bg-eso-charcoal text-emerald-400 font-semibold text-xs rounded">
                            Friends ✓
                          </span>
                        ) : outgoingIds.has(u.id) ? (
                          <span
                            data-testid={`search-pending-${u.id}`}
                            className="px-2.5 py-1 bg-eso-charcoal text-eso-stone font-semibold text-xs rounded"
                          >
                            Pending
                          </span>
                        ) : incomingIds.has(u.id) ? (
                          <button
                            onClick={() => handleRespond(u.id, u.handle, true)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded transition-colors"
                          >
                            Accept Request
                          </button>
                        ) : (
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
                        )}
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
                            disabled={actionLoading[`respond-${req.user_id}`]}
                            onClick={() =>
                              handleRespond(req.user_id, req.handle, true)
                            }
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded transition-colors flex items-center gap-1"
                          >
                            {actionLoading[`respond-${req.user_id}`] && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            Accept
                          </button>
                          <button
                            disabled={actionLoading[`respond-${req.user_id}`]}
                            onClick={() =>
                              handleRespond(req.user_id, req.handle, false)
                            }
                            className="px-2.5 py-1 bg-eso-charcoal hover:bg-eso-charcoal-light disabled:opacity-50 text-eso-stone text-xs rounded transition-colors"
                          >
                            Decline
                          </button>
                          <button
                            onClick={() =>
                              handleBlockWithFeedback(req.user_id, req.handle)
                            }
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

              {/* Pending (sent) Requests */}
              {outgoingRequests.length > 0 && (
                <div className="space-y-2" data-testid="pending-sent-requests">
                  <h4 className="text-xs font-bold text-eso-stone uppercase tracking-wider">
                    Pending Sent Requests ({outgoingRequests.length})
                  </h4>
                  <div className="space-y-2">
                    {outgoingRequests.map((req) => (
                      <div
                        key={req.user_id}
                        className="p-3 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="text-sm font-semibold text-eso-light flex items-center gap-2">
                            <span>{req.display_name}</span>
                            <span className="bg-eso-charcoal text-eso-stone text-[10px] font-bold px-1.5 py-0.5 rounded">
                              Pending
                            </span>
                          </div>
                          <div className="text-xs text-eso-stone">
                            @{req.handle}
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              await removeFriend(req.user_id);
                              toast(`Cancelled request to @${req.handle}`);
                            } catch (err: any) {
                              toast.error(err.message || "Failed to cancel request");
                            }
                          }}
                          className="text-xs text-eso-stone hover:text-red-400 underline"
                        >
                          Cancel
                        </button>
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
                            onClick={async () => {
                              try {
                                await removeFriend(f.id);
                                toast.success(`Removed @${f.handle} from friends`);
                              } catch (err: any) {
                                toast.error(err.message || "Failed to unfriend");
                              }
                            }}
                            className="text-xs text-eso-stone hover:text-red-400 underline"
                          >
                            Unfriend
                          </button>
                          <button
                            onClick={() =>
                              handleBlockWithFeedback(f.id, f.handle)
                            }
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
              <div className="space-y-2 pt-2 border-t border-eso-charcoal">
                <h4 className="text-xs font-bold text-eso-stone uppercase tracking-wider flex items-center justify-between">
                  <span>Blocked Users ({blockedUsers.length})</span>
                </h4>
                {blockedUsers.length === 0 ? (
                  <div className="text-xs text-eso-stone/50 italic py-2">
                    No blocked users.
                  </div>
                ) : (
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
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
