import React, { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import {
  Users,
  User,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  X,
  Search,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useAddonStore } from "../stores/addonStore";
import { useSettingsStore } from "../stores/settingsStore";
import { domain } from "../../wailsjs/go/models";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";
import { getUnassignedCharacters } from "../utils/scopeUtils";

interface AccountManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type VisibilityFilter = "all" | "active" | "hidden";

const ESO_SERVERS = ["NA Megaserver", "EU Megaserver", "PTS"];

export const AccountManagerModal: React.FC<AccountManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { scopes, saveAccountScopes } = useAddonStore();
  const configHiddenScopes = useSettingsStore((s) => s.config?.hidden_scopes);

  const [accounts, setAccounts] = useState<domain.AccountScope[]>([]);
  const [unassignedChars, setUnassignedChars] = useState<domain.CharacterScope[]>([]);
  const [hiddenKeys, setHiddenKeys] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [visibilityFilter, setVisibilityFilter] =
    useState<VisibilityFilter>("all");
  const [isSaving, setIsSaving] = useState(false);

  // New account form
  const [newAccountName, setNewAccountName] = useState("");
  const [showAddAccount, setShowAddAccount] = useState(false);

  // New character per-account
  const [addingCharAccount, setAddingCharAccount] = useState<string | null>(
    null,
  );
  const [newCharName, setNewCharName] = useState("");
  const [newCharServer, setNewCharServer] = useState(ESO_SERVERS[0]);

  useEffect(() => {
    if (isOpen && scopes) {
      // Clone accounts from store
      const cloned: domain.AccountScope[] = (scopes.accounts || []).map((acc) =>
        domain.AccountScope.createFrom({
          key: acc.key,
          name: acc.name,
          is_custom: acc.is_custom,
          is_hidden: acc.is_hidden,
          characters: (acc.characters || []).map((c: domain.CharacterScope) =>
            domain.CharacterScope.createFrom({
              key: c.key,
              server: c.server,
              name: c.name,
              account_name: c.account_name,
              is_custom: c.is_custom,
              is_hidden: c.is_hidden,
            }),
          ),
        }),
      );

      const clonedUnassigned = getUnassignedCharacters(scopes).map((c) =>
        domain.CharacterScope.createFrom({
          key: c.key,
          server: c.server,
          name: c.name,
          account_name: c.account_name,
          is_custom: c.is_custom,
          is_hidden: c.is_hidden,
        }),
      );

      const hidden = new Set<string>();
      if (Array.isArray(configHiddenScopes)) {
        // Initialize from persisted hidden_scopes so keys belonging to other contexts or
        // unassigned scopes are preserved, and parent account hiding does not copy onto child keys.
        const normToCanonicalKey = new Map<string, string>();
        cloned.forEach((acc) => {
          normToCanonicalKey.set(acc.key.trim().toLowerCase(), acc.key);
          (acc.characters || []).forEach((c: domain.CharacterScope) => {
            normToCanonicalKey.set(c.key.trim().toLowerCase(), c.key);
          });
        });
        clonedUnassigned.forEach((c) => {
          normToCanonicalKey.set(c.key.trim().toLowerCase(), c.key);
        });

        configHiddenScopes.forEach((entry) => {
          const trimmed = entry.trim();
          if (!trimmed) return;
          const canonical = normToCanonicalKey.get(trimmed.toLowerCase());
          hidden.add(canonical || trimmed);
        });
      } else {
        cloned.forEach((acc) => {
          if (acc.is_hidden) hidden.add(acc.key);
          (acc.characters || []).forEach((c: domain.CharacterScope) => {
            if (!acc.is_hidden && c.is_hidden) hidden.add(c.key);
          });
        });
        clonedUnassigned.forEach((c) => {
          if (c.is_hidden) hidden.add(c.key);
        });
      }

      setAccounts(cloned);
      setUnassignedChars(clonedUnassigned);
      setHiddenKeys(hidden);
      setShowAddAccount(false);
      setAddingCharAccount(null);
      setVisibilityFilter("all");
    }
  }, [isOpen, scopes, configHiddenScopes]);

  const toggleVisibility = (key: string) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleAddAccount = () => {
    let name = newAccountName.trim();
    if (!name) return;
    if (!name.startsWith("@")) {
      name = "@" + name;
    }

    if (accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
      toast.error("An account with this name already exists");
      return;
    }

    const newAcc = domain.AccountScope.createFrom({
      key: `account:${name}`,
      name: name,
      is_custom: true,
      is_hidden: false,
      characters: [],
    });

    setAccounts([...accounts, newAcc]);
    setNewAccountName("");
    setShowAddAccount(false);
    toast.success(`Added account ${name}`);
  };

  const handleDeleteAccount = (key: string) => {
    setAccounts(accounts.filter((a) => a.key !== key));
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  const handleAddCharacter = (accountName: string) => {
    const name = newCharName.trim();
    if (!name) return;

    const charKey = `char:${newCharServer}-${name}`;

    setAccounts(
      accounts.map((acc) => {
        if (acc.name === accountName) {
          if (
            (acc.characters || []).some(
              (c: domain.CharacterScope) =>
                c.name.toLowerCase() === name.toLowerCase() &&
                c.server === newCharServer,
            )
          ) {
            toast.error("This character already exists on this server");
            return acc;
          }
          const newChar = domain.CharacterScope.createFrom({
            key: charKey,
            server: newCharServer,
            name: name,
            account_name: accountName,
            is_custom: true,
            is_hidden: false,
          });
          return domain.AccountScope.createFrom({
            ...acc,
            characters: [...(acc.characters || []), newChar],
          });
        }
        return acc;
      }),
    );

    setNewCharName("");
    setAddingCharAccount(null);
    toast.success(`Added character ${name}`);
  };

  const handleDeleteCharacter = (accountName: string, charKey: string) => {
    setAccounts(
      accounts.map((acc) => {
        if (acc.name === accountName) {
          return domain.AccountScope.createFrom({
            ...acc,
            characters: (acc.characters || []).filter(
              (c: domain.CharacterScope) => c.key !== charKey,
            ),
          });
        }
        return acc;
      }),
    );
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      next.delete(charKey);
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Filter out only custom accounts and custom characters
      const customAccounts = accounts
        .filter(
          (a) =>
            a.is_custom ||
            (a.characters || []).some((c: domain.CharacterScope) => c.is_custom),
        )
        .map((a) =>
          domain.AccountScope.createFrom({
            key: a.key,
            name: a.name,
            is_custom: a.is_custom,
            characters: (a.characters || []).filter(
              (c: domain.CharacterScope) => c.is_custom,
            ),
          }),
        );

      await saveAccountScopes(customAccounts, Array.from(hiddenKeys));
      toast.success("Account settings saved");
      onClose();
    } catch (err: any) {
      toast.error(`Failed to save accounts: ${err.message || err}`);
    } finally {
      setIsSaving(false);
    }
  };

  const liveCounts = useMemo(() => {
    let active = 0;
    let hidden = 0;
    const seen = new Set<string>();

    accounts.forEach((acc) => {
      const isAccHidden = hiddenKeys.has(acc.key);
      (acc.characters || []).forEach((c: domain.CharacterScope) => {
        const lower = c.key.toLowerCase();
        if (seen.has(lower)) return;
        seen.add(lower);
        if (isAccHidden || hiddenKeys.has(c.key)) {
          hidden++;
        } else {
          active++;
        }
      });
    });

    unassignedChars.forEach((c) => {
      const lower = c.key.toLowerCase();
      if (seen.has(lower)) return;
      seen.add(lower);
      if (hiddenKeys.has(c.key)) {
        hidden++;
      } else {
        active++;
      }
    });

    return { total: active + hidden, active, hidden };
  }, [accounts, unassignedChars, hiddenKeys]);

  const matchesSearchAndFilter = (
    char: domain.CharacterScope,
    isParentHidden: boolean,
  ) => {
    const isCharHidden = isParentHidden || hiddenKeys.has(char.key);
    if (visibilityFilter === "active" && isCharHidden) return false;
    if (visibilityFilter === "hidden" && !isCharHidden) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      char.name.toLowerCase().includes(q) ||
      char.server.toLowerCase().includes(q)
    );
  };

  const filteredAccounts = accounts.filter((acc) => {
    const isAccHidden = hiddenKeys.has(acc.key);
    const chars = acc.characters || [];
    const matchingChars = chars.filter((c) =>
      matchesSearchAndFilter(c, isAccHidden),
    );

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const accMatches = acc.name.toLowerCase().includes(q);
      if (accMatches) {
        if (visibilityFilter === "active" && isAccHidden) return false;
        if (visibilityFilter === "hidden" && !isAccHidden && matchingChars.length === 0) {
          return false;
        }
        return true;
      }
      return matchingChars.length > 0;
    }

    if (visibilityFilter === "active") {
      return !isAccHidden && (chars.length === 0 || matchingChars.length > 0);
    }
    if (visibilityFilter === "hidden") {
      return isAccHidden || matchingChars.length > 0;
    }
    return true;
  });

  const filteredUnassigned = unassignedChars.filter((c) =>
    matchesSearchAndFilter(c, false),
  );

  const renderCharacterRow = (
    char: domain.CharacterScope,
    isParentHidden: boolean,
    accountName?: string,
  ) => {
    const isCharHidden = isParentHidden || hiddenKeys.has(char.key);
    return (
      <div
        key={char.key}
        className={`flex items-center justify-between p-2 rounded-lg text-xs transition-colors ${
          isCharHidden
            ? "bg-eso-charcoal/30 text-eso-stone/60"
            : "bg-eso-charcoal/60 text-eso-light"
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-medium truncate">{char.name}</span>
          <span className="px-1.5 py-0.5 rounded bg-eso-navy text-[10px] text-eso-stone border border-eso-charcoal">
            {char.server}
          </span>
          {char.is_custom && (
            <span className="text-[10px] text-sky-400 font-medium">Custom</span>
          )}
          {isCharHidden && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] text-amber-400 border border-amber-500/30 font-medium">
              Hidden
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={isParentHidden}
            onClick={() => toggleVisibility(char.key)}
            className={`p-1 rounded hover:bg-eso-charcoal transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              isCharHidden
                ? "text-amber-400"
                : "text-eso-stone hover:text-eso-light"
            }`}
            title={
              isCharHidden
                ? "Unhide / Enable Character Scope"
                : "Hide / Disable Character Scope"
            }
            aria-label={
              isCharHidden ? `Unhide ${char.name}` : `Hide ${char.name}`
            }
          >
            {isCharHidden ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>
          {char.is_custom && accountName && (
            <button
              type="button"
              onClick={() => handleDeleteCharacter(accountName, char.key)}
              className="p-1 text-eso-stone hover:text-red-400 rounded hover:bg-red-400/10 transition-colors"
              title="Delete Custom Character"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[85vh] transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          {/* Header */}
          <div className="p-6 border-b border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-eso-gold/10 border border-eso-gold/30 rounded-xl text-eso-gold">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-xl font-bold text-eso-light font-display">
                    Manage ESO Accounts & Characters
                  </DialogTitle>
                  <HelpButton topicId="scopes-and-profiles#account-management" />
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <p className="text-xs text-eso-stone">
                    Configure accounts and hide inactive or deleted character scopes
                  </p>
                  {liveCounts.total > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-eso-charcoal border border-eso-charcoal-light text-eso-light font-medium">
                      {liveCounts.active} Active
                      {liveCounts.hidden > 0
                        ? ` • ${liveCounts.hidden} Hidden`
                        : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal transition-colors outline-none"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action Bar & Search */}
          <div className="p-4 border-b border-eso-charcoal flex flex-wrap items-center justify-between gap-3 bg-eso-charcoal/10">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-eso-stone absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search accounts or characters..."
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg pl-9 pr-3 py-1.5 text-xs text-eso-light placeholder:text-eso-stone/60 focus:outline-none focus:ring-1 focus:ring-eso-gold"
              />
            </div>

            <div className="flex items-center bg-eso-charcoal rounded-lg p-0.5 border border-eso-charcoal-light text-[11px]">
              {(["all", "active", "hidden"] as VisibilityFilter[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setVisibilityFilter(mode)}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors ${
                    visibilityFilter === mode
                      ? "bg-eso-gold text-eso-navy"
                      : "text-eso-stone hover:text-eso-light"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowAddAccount(!showAddAccount)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy font-semibold text-xs rounded-lg transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Account
            </button>
          </div>

          {/* Add Account Inline Form */}
          {showAddAccount && (
            <div className="p-4 bg-eso-gold/10 border-b border-eso-gold/20 flex items-center gap-3">
              <input
                type="text"
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                placeholder="@AccountName"
                className="flex-1 bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3 py-2 text-xs text-eso-light focus:outline-none focus:ring-1 focus:ring-eso-gold"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddAccount();
                }}
              />
              <button
                onClick={handleAddAccount}
                disabled={!newAccountName.trim()}
                className="px-3 py-2 bg-eso-gold text-eso-navy font-semibold text-xs rounded-lg disabled:opacity-50"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setShowAddAccount(false);
                  setNewAccountName("");
                }}
                className="px-3 py-2 text-xs text-eso-stone hover:text-eso-light"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Accounts & Unassigned Characters List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {filteredAccounts.length === 0 && filteredUnassigned.length === 0 ? (
              <div className="text-center py-12 text-eso-stone">
                <Users className="w-10 h-10 mx-auto opacity-30 mb-2" />
                <p className="text-sm">No accounts or characters found</p>
                <p className="text-xs text-eso-stone/70 mt-1">
                  {visibilityFilter !== "all"
                    ? "Try switching the filter to All, or click Add Account."
                    : 'Click "Add Account" to create a custom account.'}
                </p>
              </div>
            ) : (
              <>
                {filteredAccounts.map((acc) => {
                  const isAccHidden = hiddenKeys.has(acc.key);
                  const displayedChars = (acc.characters || []).filter((c) => {
                    if (
                      searchQuery.trim() &&
                      acc.name.toLowerCase().includes(searchQuery.toLowerCase())
                    ) {
                      const isCharHidden = isAccHidden || hiddenKeys.has(c.key);
                      if (visibilityFilter === "active" && isCharHidden)
                        return false;
                      if (visibilityFilter === "hidden" && !isCharHidden)
                        return false;
                      return true;
                    }
                    return matchesSearchAndFilter(c, isAccHidden);
                  });

                  return (
                    <div
                      key={acc.key}
                      className={`border rounded-xl overflow-hidden transition-all ${
                        isAccHidden
                          ? "border-eso-charcoal/50 bg-eso-charcoal/20 opacity-60"
                          : "border-eso-charcoal bg-eso-charcoal/40"
                      }`}
                    >
                      {/* Account Header */}
                      <div className="p-3.5 flex items-center justify-between gap-3 border-b border-eso-charcoal/50 bg-eso-navy/40">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Users className="w-4 h-4 text-sky-400 shrink-0" />
                          <span className="font-semibold text-sm text-eso-light truncate">
                            {acc.name}
                          </span>
                          {acc.is_custom ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                              Custom
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              Detected
                            </span>
                          )}
                          {isAccHidden && (
                            <span className="text-[10px] text-amber-400 font-medium">
                              (Hidden from Dropdowns)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => toggleVisibility(acc.key)}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              isAccHidden
                                ? "text-amber-400 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20"
                                : "text-eso-stone border-transparent hover:text-eso-light hover:bg-eso-charcoal"
                            }`}
                            title={
                              isAccHidden
                                ? "Unhide Account"
                                : "Hide Account from Dropdowns"
                            }
                          >
                            {isAccHidden ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          {acc.is_custom && (
                            <button
                              onClick={() => handleDeleteAccount(acc.key)}
                              className="p-1.5 text-eso-stone hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                              title="Delete Custom Account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Characters List */}
                      <div className="p-3 space-y-2">
                        {displayedChars.length === 0 ? (
                          <div className="text-xs text-eso-stone/60 py-2 px-1 italic">
                            No characters match the current filter under this account.
                          </div>
                        ) : (
                          displayedChars.map((char: domain.CharacterScope) =>
                            renderCharacterRow(char, isAccHidden, acc.name),
                          )
                        )}

                        {/* Add Character Form / Button */}
                        {addingCharAccount === acc.name ? (
                          <div className="pt-2 border-t border-eso-charcoal/50 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={newCharName}
                              onChange={(e) => setNewCharName(e.target.value)}
                              placeholder="Character Name"
                              className="flex-1 min-w-[140px] bg-eso-navy border border-eso-charcoal-light rounded-lg px-2.5 py-1.5 text-xs text-eso-light focus:outline-none focus:ring-1 focus:ring-eso-gold"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter")
                                  handleAddCharacter(acc.name);
                              }}
                            />
                            <select
                              value={newCharServer}
                              onChange={(e) => setNewCharServer(e.target.value)}
                              className="bg-eso-navy border border-eso-charcoal-light rounded-lg px-2 py-1.5 text-xs text-eso-light focus:outline-none focus:ring-1 focus:ring-eso-gold"
                            >
                              {ESO_SERVERS.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleAddCharacter(acc.name)}
                              disabled={!newCharName.trim()}
                              className="px-2.5 py-1.5 bg-eso-gold text-eso-navy font-semibold text-xs rounded-lg disabled:opacity-50"
                            >
                              Add
                            </button>
                            <button
                              onClick={() => {
                                setAddingCharAccount(null);
                                setNewCharName("");
                              }}
                              className="px-2 py-1.5 text-xs text-eso-stone hover:text-eso-light"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setAddingCharAccount(acc.name);
                              setNewCharName("");
                              setNewCharServer(ESO_SERVERS[0]);
                            }}
                            className="flex items-center gap-1 text-[11px] text-eso-stone hover:text-eso-gold transition-colors pt-1 px-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Character
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredUnassigned.length > 0 && (
                  <div className="border rounded-xl overflow-hidden border-eso-charcoal bg-eso-charcoal/40">
                    <div className="p-3.5 flex items-center justify-between gap-3 border-b border-eso-charcoal/50 bg-eso-navy/40">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <User className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-semibold text-sm text-eso-light truncate">
                          Unassigned Characters (AddOnSettings.txt)
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Orphaned / Legacy
                        </span>
                      </div>
                    </div>
                    <div className="p-3 space-y-2">
                      {filteredUnassigned.map((char) =>
                        renderCharacterRow(char, false),
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-eso-charcoal flex items-center justify-between gap-3 bg-eso-charcoal/20">
            <div className="flex items-center gap-1.5 text-xs text-eso-stone">
              <AlertCircle className="w-4 h-4 text-eso-stone/80 shrink-0" />
              <span>
                Hiding accounts or characters excludes them from dropdowns and
                active profile counts without altering game files.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-5 py-2 text-xs font-semibold bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Save Changes
              </button>
            </div>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
