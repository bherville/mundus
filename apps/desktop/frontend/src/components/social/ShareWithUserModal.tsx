import React, { useState, useEffect } from "react";
import {
  X,
  Search,
  Send,
  Loader2,
  User,
  Users,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { useSocialStore, ShareTarget } from "../../stores/socialStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { social } from "../../../wailsjs/go/models";
import { toast } from "react-hot-toast";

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
  const [isSettingUpProfile, setIsSettingUpProfile] = useState(false);

  const hasProfile = Boolean(config?.social_handle && config?.social_token);

  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchUsers(query.trim());
        setSearchResults(results);
      } finally {
        setIsSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, searchUsers]);

  if (!shareModalTarget) return null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim()) return;
    setIsSettingUpProfile(true);
    try {
      await registerProfile(
        handleInput.trim(),
        displayNameInput.trim() || handleInput.trim(),
        "",
        "public",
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-eso-navy border border-eso-charcoal rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold text-eso-light flex items-center gap-2">
              <Send className="w-5 h-5 text-eso-gold" />
              Share with User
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
                        className="w-full bg-eso-charcoal/50 border border-eso-charcoal rounded-lg pl-9 pr-4 py-2 text-sm text-eso-light focus:outline-none focus:border-eso-gold"
                      />
                      {isSearching && (
                        <Loader2 className="w-4 h-4 absolute right-3 top-3 text-eso-gold animate-spin" />
                      )}
                    </div>

                    {/* Quick Pick Friends */}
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

                    {/* Search Results Dropdown */}
                    {searchResults.length > 0 && (
                      <div className="max-h-48 overflow-y-auto bg-eso-charcoal/70 border border-eso-charcoal rounded-xl divide-y divide-eso-charcoal">
                        {searchResults.map((user) => (
                          <button
                            key={user.id}
                            onClick={() => {
                              setSelectedUser(user);
                              setQuery("");
                              setSearchResults([]);
                            }}
                            className="w-full text-left p-3 hover:bg-eso-navy/50 transition-colors flex items-center justify-between"
                          >
                            <div>
                              <span className="font-semibold text-sm text-eso-light">
                                {user.display_name}
                              </span>
                              <span className="ml-2 text-xs text-eso-stone">
                                @{user.handle}
                              </span>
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
              <div className="flex justify-end gap-3 pt-2">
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
