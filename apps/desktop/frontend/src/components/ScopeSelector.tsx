import React, { useState, useRef, useEffect } from "react";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { profile } from "../../wailsjs/go/models";
import {
  Globe,
  User,
  Users,
  ChevronDown,
  Check,
  UserCog,
  Layers,
  Copy,
  Link2,
  Unlink,
  Save,
  GitBranch,
  EyeOff,
} from "lucide-react";
import { AccountManagerModal } from "./AccountManagerModal";
import { CopyScopeModal } from "./CopyScopeModal";
import { SaveProfileModal } from "./SaveProfileModal";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";
import { getCharacterCounts } from "../utils/scopeUtils";

interface ScopeSelectorProps {
  className?: string;
}

export const ScopeSelector: React.FC<ScopeSelectorProps> = ({
  className = "",
}) => {
  const { scopes, activeScope, setActiveScope, setScopeHidden } = useAddonStore();
  const { profiles, profileLinks, fetchProfiles, unlinkCharacter } =
    useProfileStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [isSaveProfileModalOpen, setIsSaveProfileModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getScopeLabel = () => {
    if (!activeScope || activeScope === "global") {
      return "All Characters (Global)";
    }
    if (activeScope.startsWith("profile:")) {
      const pId = activeScope.replace("profile:", "");
      const found = profiles.find((p) => p.id === pId);
      return found ? `Profile: ${found.name}` : "Profile";
    }
    if (activeScope.startsWith("account:")) {
      return activeScope.replace("account:", "");
    }
    if (activeScope.startsWith("char:")) {
      const raw = activeScope.replace("char:", "");
      const dash = raw.indexOf("-");
      if (dash !== -1) {
        return raw.slice(dash + 1);
      }
      return raw;
    }
    return activeScope;
  };

  const getScopeIcon = () => {
    if (!activeScope || activeScope === "global") {
      return <Globe className="w-4 h-4 text-eso-gold" />;
    }
    if (activeScope.startsWith("profile:")) {
      return <Layers className="w-4 h-4 text-purple-400" />;
    }
    if (activeScope.startsWith("account:")) {
      return <Users className="w-4 h-4 text-sky-400" />;
    }
    return <User className="w-4 h-4 text-emerald-400" />;
  };

  const visibleAccounts = (scopes?.accounts || []).filter((acc) => !acc.is_hidden);
  const visibleCharacters = (scopes?.characters || []).filter((char) => !char.is_hidden);
  const charCounts = React.useMemo(() => getCharacterCounts(scopes), [scopes]);

  const handleQuickHideCharacter = async (
    e: React.MouseEvent,
    charKey: string,
    charName: string,
  ) => {
    e.stopPropagation();
    if (!setScopeHidden) return;
    try {
      await setScopeHidden(charKey, true);
      toast.success(`Hidden inactive character "${charName}"`);
    } catch (err: any) {
      toast.error(`Failed to hide character: ${err.message || err}`);
    }
  };

  const organizedProfiles = React.useMemo(() => {
    const baseList = profiles.filter((p) => !p.parent_id);
    const result: profile.Profile[] = [];
    baseList.forEach((base) => {
      result.push(base);
      const subs = profiles.filter((sub) => sub.parent_id === base.id);
      result.push(...subs);
    });
    profiles.forEach((p) => {
      if (p.parent_id && !profiles.some((b) => b.id === p.parent_id)) {
        result.push(p);
      }
    });
    return result;
  }, [profiles]);

  // Check if current active character is linked to a profile
  const linkedProfileId =
    activeScope && activeScope.startsWith("char:")
      ? profileLinks[activeScope]
      : undefined;
  const linkedProfile = linkedProfileId
    ? profiles.find((p) => p.id === linkedProfileId)
    : undefined;

  const handleUnlink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeScope) return;
    try {
      await unlinkCharacter(activeScope);
      toast.success("Character unlinked from profile");
    } catch (err: any) {
      toast.error(`Failed to unlink: ${err.message || err}`);
    }
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <HelpButton topicId="scopes-and-profiles#scopes" title="Addon Profiles & In-Game Settings Guide" />
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal/80 hover:bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold/40 text-eso-light rounded-lg transition-colors text-sm shadow-sm"
          title="Select Character, Account, or Profile"
        >
          {getScopeIcon()}
          <span className="font-medium max-w-[160px] truncate">
            {getScopeLabel()}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-eso-stone transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isOpen && (
          <div className="absolute left-0 mt-2 w-80 bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl z-50 overflow-hidden backdrop-blur-md">
            <div className="p-2 border-b border-eso-charcoal-light/50">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-eso-stone px-2 py-1">
                In-Game Settings
              </div>
              <button
                onClick={() => {
                  setActiveScope("");
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-left transition-colors ${
                  !activeScope || activeScope === "global"
                    ? "bg-eso-gold/20 text-eso-gold font-medium"
                    : "text-eso-light hover:bg-eso-charcoal/50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-eso-gold" />
                  All Characters (Global)
                </span>
                {(!activeScope || activeScope === "global") && (
                  <Check className="w-4 h-4 text-eso-gold" />
                )}
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto p-2 space-y-3">
              {visibleAccounts.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-eso-stone px-2 py-1">
                    Accounts
                  </div>
                  {visibleAccounts.map((acc) => (
                    <button
                      key={acc.key}
                      onClick={() => {
                        setActiveScope(acc.key);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-left transition-colors ${
                        activeScope === acc.key
                          ? "bg-sky-500/20 text-sky-300 font-medium"
                          : "text-eso-light hover:bg-eso-charcoal/50"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Users className="w-4 h-4 text-sky-400 shrink-0" />
                        <span className="truncate">{acc.name}</span>
                      </span>
                      {activeScope === acc.key && (
                        <Check className="w-4 h-4 text-sky-400 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}

              {visibleCharacters.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-eso-stone px-2 py-1 flex items-center justify-between">
                    <span>Characters ({visibleCharacters.length})</span>
                    {charCounts.hidden > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          setIsAccountModalOpen(true);
                        }}
                        className="text-[9px] text-amber-400 hover:underline font-normal normal-case"
                      >
                        {charCounts.hidden} hidden
                      </button>
                    )}
                  </div>
                  {visibleCharacters.map((char) => {
                    const linkedPId = profileLinks[char.key];
                    const charLinkedProfile = linkedPId
                      ? profiles.find((p) => p.id === linkedPId)
                      : undefined;

                    return (
                      <div
                        key={char.key}
                        className={`group w-full flex items-center justify-between rounded-lg text-sm transition-colors ${
                          activeScope === char.key
                            ? "bg-emerald-500/20 text-emerald-300 font-medium"
                            : "text-eso-light hover:bg-eso-charcoal/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveScope(char.key);
                            setIsOpen(false);
                          }}
                          className="flex-1 flex items-center justify-between px-2.5 py-1.5 text-left min-w-0"
                        >
                          <span className="flex flex-col min-w-0 pr-2">
                            <span className="truncate font-medium flex items-center gap-2">
                              <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              {char.name}
                            </span>
                            <span className="text-[11px] text-eso-stone pl-5.5 truncate flex items-center gap-1.5">
                              <span>
                                {char.server}{" "}
                                {char.account_name ? `• ${char.account_name}` : ""}
                              </span>
                              {charLinkedProfile && (
                                <span className="text-purple-300 bg-purple-900/40 px-1 py-0.2 rounded text-[10px] flex items-center gap-0.5">
                                  <Link2 className="w-2.5 h-2.5" />
                                  {charLinkedProfile.name}
                                </span>
                              )}
                            </span>
                          </span>
                          {activeScope === char.key && (
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) =>
                            handleQuickHideCharacter(e, char.key, char.name)
                          }
                          title={`Hide inactive character ${char.name}`}
                          aria-label={`Hide ${char.name}`}
                          className="p-1.5 mr-1 text-eso-stone/60 hover:text-amber-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity rounded hover:bg-eso-charcoal shrink-0"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {profiles.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-eso-stone px-2 py-1 flex items-center justify-between">
                    <span>Addon Profiles</span>
                    <span className="text-[9px] text-purple-400 font-normal">
                      Saved Loadouts
                    </span>
                  </div>
                  {organizedProfiles.map((p) => {
                    const profileScopeKey = `profile:${p.id}`;
                    const linkCount = p.linked_characters?.length || 0;
                    const isSub = Boolean(p.parent_id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setActiveScope(profileScopeKey);
                          setIsOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-left transition-colors ${
                          activeScope === profileScopeKey
                            ? "bg-purple-500/20 text-purple-300 font-medium"
                            : "text-eso-light hover:bg-eso-charcoal/50"
                        } ${isSub ? "pl-5" : ""}`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {isSub ? (
                            <GitBranch className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          ) : (
                            <Layers className="w-4 h-4 text-purple-400 shrink-0" />
                          )}
                          <span className="truncate">{p.name}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {linkCount > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                              {linkCount} linked
                            </span>
                          )}
                          {activeScope === profileScopeKey && (
                            <Check className="w-4 h-4 text-purple-400" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {visibleAccounts.length === 0 &&
                visibleCharacters.length === 0 &&
                profiles.length === 0 && (
                  <div className="px-2 py-3 text-xs text-eso-stone text-center">
                    Log into ESO or add custom accounts.
                  </div>
                )}
            </div>

            <div className="p-2 border-t border-eso-charcoal-light/50 bg-eso-charcoal/20 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsSaveProfileModalOpen(true);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-eso-navy bg-eso-gold hover:bg-eso-gold-dim rounded-lg transition-colors shadow-sm"
                title="Save current addon configuration as a profile"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Save Current as Profile...</span>
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsCopyModalOpen(true);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-medium text-eso-light hover:text-eso-gold hover:bg-eso-charcoal/60 rounded-lg transition-colors border border-eso-charcoal-light/40"
                  title="Copy addon settings between characters, accounts, or profiles"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0 text-eso-gold" />
                  <span className="truncate">Copy Settings...</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsAccountModalOpen(true);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-medium text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/40 rounded-lg transition-colors border border-eso-charcoal-light/40"
                  title="Manage ESO Accounts & Character Scopes"
                >
                  <UserCog className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Manage Accounts & Scopes...</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Linked Profile Badge for Active Character */}
      {linkedProfile && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-purple-900/30 border border-purple-500/30 text-purple-300 rounded-lg text-xs font-medium shadow-sm">
          <Link2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span className="truncate max-w-[140px]" title={`Linked to ${linkedProfile.name}`}>
            Linked: {linkedProfile.name}
          </span>
          <button
            onClick={handleUnlink}
            title="Unlink from profile"
            className="p-0.5 text-purple-400 hover:text-red-400 transition-colors rounded ml-0.5"
          >
            <Unlink className="w-3 h-3" />
          </button>
        </div>
      )}

      <AccountManagerModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />

      <CopyScopeModal
        isOpen={isCopyModalOpen}
        onClose={() => setIsCopyModalOpen(false)}
        initialTargetScope={activeScope}
      />

      <SaveProfileModal
        isOpen={isSaveProfileModalOpen}
        onClose={() => setIsSaveProfileModalOpen(false)}
        scope={activeScope}
        scopeLabel={getScopeLabel()}
      />
    </div>
  );
};
