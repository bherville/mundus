import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Search,
  Send,
  Loader2,
  User,
  Users,
  CheckCircle,
  AlertCircle,
  Copy,
} from "lucide-react";
import { useSocialStore, ShareTarget } from "../../stores/socialStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { social } from "../../../wailsjs/go/models";
import {
  GetAddonShareLinks,
  GetInstalledShareLinks,
} from "../../../wailsjs/go/main/App";
import { toast } from "react-hot-toast";
import { HelpButton } from "../help/HelpButton";

export function ShareWithUserModal() {
  const {
    shareModalTarget,
    closeShareModal,
    searchUsers,
    sendShare,
    friends,
    registerProfile,
    isLoading,
  } = useSocialStore();
  const { config, fetchConfig } = useSettingsStore();

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<social.UserSearchResult[]>([]);
  const [selectedUser, setSelectedUser] = useState<social.UserSearchResult | null>(null);
  const [message, setMessage] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  // Quick Handle Setup state if current user has no profile
  const [handleInput, setHandleInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [isSettingUpProfile, setIsSettingUpProfile] = useState(false);

  const hasProfile = Boolean(config?.social_handle && config?.social_token);
  const cleanQuery = query.trim().replace(/^@/, "").toLowerCase();

  // Instantly filter friends with zero network delay as the user types
  const matchingFriends = useMemo(() => {
    if (!cleanQuery) return [];
    return friends.filter(
      (f) =>
        f.handle.toLowerCase().includes(cleanQuery) ||
        f.display_name.toLowerCase().includes(cleanQuery),
    );
  }, [cleanQuery, friends]);

  useEffect(() => {
    const trimmed = query.trim().replace(/^@/, "");
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let isCurrent = true;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const results = await searchUsers(trimmed);
        if (isCurrent) {
          setSearchResults(results || []);
        }
      } catch {
        if (isCurrent) {
          setSearchResults([]);
        }
      } finally {
        if (isCurrent) {
          setIsSearching(false);
        }
      }
    }, 150);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [query, searchUsers]);

  // Combine matching friends and remote user search, deduplicating by ID
  const combinedResults = useMemo(() => {
    if (!cleanQuery) return [];
    const map = new Map<string, social.UserSearchResult>();
    for (const f of matchingFriends) {
      map.set(f.id, { ...f, is_friend: true });
    }
    for (const r of searchResults) {
      if (!map.has(r.id)) {
        map.set(r.id, r);
      }
    }
    return Array.from(map.values());
  }, [cleanQuery, matchingFriends, searchResults]);

  if (!shareModalTarget) return null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim()) return;
    setIsSettingUpProfile(true);
    try {
      await registerProfile(
        handleInput.trim(),
        displayNameInput.trim() || handleInput.trim(),
        emailInput.trim(),
        config?.social_sharing_privacy || config?.social_privacy_mode || "public",
        config?.social_discoverability || config?.social_privacy_mode || "public",
        config?.social_sharing_privacy || config?.social_privacy_mode || "public",
      );
      await fetchConfig();
      toast.success(`Claimed @${handleInput.trim()}! You can now send shares.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to register profile");
    } finally {
      setIsSettingUpProfile(false);
    }
  };

  const handleSend = async () => {
    if (!selectedUser) return;
    try {
      await sendShare(
        selectedUser.id,
        shareModalTarget.kind,
        shareModalTarget.addonId || "",
        shareModalTarget.addonIds || [],
        message.trim(),
      );
      toast.success(`Successfully shared with @${selectedUser.handle}!`);
      closeShareModal();
    } catch (err: any) {
      toast.error(err.message || "Failed to send share");
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-eso-navy border border-eso-charcoal rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold text-eso-light flex items-center gap-2">
              <Send className="w-5 h-5 text-eso-gold" />
              <span>Share with User</span>
              <HelpButton topicId="social-sharing#share-links" />
            </h3>
            <p className="text-xs text-eso-stone mt-1">
              {shareModalTarget.kind === "list"
                ? `Sharing list with ${shareModalTarget.addonIds?.length || 0} addons`
                : `Sharing ${shareModalTarget.addonName || "Addon"}`}
            </p>
          </div>
          <button
            onClick={closeShareModal}
            className="p-2 text-eso-stone hover:text-eso-light rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {!hasProfile ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal text-sm space-y-2">
                <p className="font-semibold text-eso-gold">
                  Claim your @handle to start sharing
                </p>
                <p className="text-xs text-eso-stone">
                  Choose a handle so recipients know who sent them addons.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                  Handle (@username)
                </label>
                <input
                  type="text"
                  placeholder="e.g. dragonborn"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg px-4 py-2.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                  Display Name (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. The Last Dragonborn"
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg px-4 py-2.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                  Email Address (optional)
                </label>
                <input
                  type="email"
                  placeholder="e.g. dragonborn@tamriel.org"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg px-4 py-2.5 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                />
              </div>
              <button
                type="submit"
                disabled={!handleInput.trim() || isSettingUpProfile}
                className="w-full py-2.5 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSettingUpProfile ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                Claim & Continue
              </button>
            </form>
          ) : (
            <>
              {/* Recipient Search */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-eso-stone uppercase tracking-wider">
                  Select Recipient
                </label>

                {selectedUser ? (
                  <div className="flex items-center justify-between p-3 bg-eso-charcoal/60 rounded-xl border border-eso-gold/40">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-eso-gold/10 text-eso-gold rounded-lg">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-eso-light">
                          {selectedUser.display_name}
                        </div>
                        <div className="text-xs text-eso-stone">
                          @{selectedUser.handle}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedUser(null)}
                      className="text-xs text-eso-stone hover:text-eso-light underline"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-3 text-eso-stone pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search by @handle, email, or user ID..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && combinedResults.length > 0) {
                            e.preventDefault();
                            setSelectedUser(combinedResults[0]);
                            setQuery("");
                            setSearchResults([]);
                          }
                        }}
                        className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                        autoFocus
                      />
                      {isSearching && (
                        <Loader2 className="w-4 h-4 absolute right-3 top-3 text-eso-gold animate-spin" />
                      )}
                    </div>

                    {/* Quick Pick Friends when input is empty */}
                    {friends.length > 0 && !query && (
                      <div className="pt-2">
                        <div className="text-[11px] font-semibold text-eso-stone uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <Users className="w-3 h-3" /> Friends
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                          {friends.map((f) => (
                            <button
                              key={f.id}
                              onClick={() => setSelectedUser(f)}
                              className="px-2.5 py-1 bg-eso-charcoal/40 hover:bg-eso-charcoal text-xs text-eso-light rounded-md border border-eso-charcoal transition-colors flex items-center gap-1.5"
                            >
                              <span>@{f.handle}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Searching Indicator */}
                    {isSearching && combinedResults.length === 0 && (
                      <div className="p-3 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl text-center text-xs text-eso-stone flex items-center justify-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 text-eso-gold animate-spin" />
                        <span>Searching for users...</span>
                      </div>
                    )}

                    {/* Dynamic Search Results Dropdown */}
                    {combinedResults.length > 0 && (
                      <div className="max-h-56 overflow-y-auto bg-eso-charcoal/70 border border-eso-charcoal rounded-xl divide-y divide-eso-charcoal">
                        {combinedResults.map((user) => (
                          <button
                            key={user.id}
                            onClick={() => {
                              setSelectedUser(user);
                              setQuery("");
                              setSearchResults([]);
                            }}
                            className="w-full text-left p-3 hover:bg-eso-navy/50 transition-colors flex items-center justify-between group"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-eso-charcoal flex items-center justify-center text-xs text-eso-gold font-bold">
                                {user.display_name?.charAt(0)?.toUpperCase() || user.handle.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-semibold text-sm text-eso-light group-hover:text-eso-gold transition-colors">
                                  {user.display_name}
                                </span>
                                <span className="ml-2 text-xs text-eso-stone">
                                  @{user.handle}
                                </span>
                              </div>
                            </div>
                            {user.is_friend && (
                              <span className="text-[10px] bg-eso-gold/10 text-eso-gold px-2 py-0.5 rounded-full font-bold">
                                Friend
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* No Results Found */}
                    {!isSearching && query.trim() && combinedResults.length === 0 && (
                      <div className="p-3 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl text-center text-xs text-eso-stone">
                        No users found matching "@{query.trim().replace(/^@/, "")}"
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Message field */}
              <div>
                <label className="block text-xs font-semibold text-eso-stone mb-1 uppercase tracking-wider">
                  Optional Note
                </label>
                <textarea
                  placeholder="e.g. Try this UI pack out!"
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 280))}
                  rows={2}
                  className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg p-3 text-sm text-eso-light focus:outline-none focus:border-eso-gold resize-none"
                />
                <div className="text-right text-[10px] text-eso-stone">
                  {message.length}/280
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-eso-charcoal">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (shareModalTarget.kind === "list") {
                        const links = await GetInstalledShareLinks();
                        await navigator.clipboard.writeText(links.web);
                      } else if (shareModalTarget.addonId) {
                        const links = await GetAddonShareLinks(shareModalTarget.addonId);
                        await navigator.clipboard.writeText(links.web);
                      }
                      toast.success("Share link copied to clipboard!");
                    } catch (err: any) {
                      toast.error("Failed to copy link: " + (err.message || String(err)));
                    }
                  }}
                  className="px-3 py-2 bg-eso-charcoal/50 hover:bg-eso-charcoal text-eso-stone hover:text-eso-light rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                  title="Copy web link to clipboard"
                >
                  <Copy className="w-3.5 h-3.5 text-eso-gold" />
                  Copy Share Link
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeShareModal}
                    className="px-4 py-2 bg-eso-charcoal text-eso-light font-medium rounded-lg hover:bg-eso-charcoal-light transition-colors text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={!selectedUser || isLoading}
                    className="px-5 py-2 bg-eso-gold text-eso-navy font-bold rounded-lg hover:bg-yellow-500 transition-colors text-sm flex items-center gap-2 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Send Share
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
