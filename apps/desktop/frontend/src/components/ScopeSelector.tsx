import React, { useState, useRef, useEffect } from "react";
import { useAddonStore } from "../stores/addonStore";
import { Globe, User, Users, ChevronDown, Check, UserCog } from "lucide-react";
import { AccountManagerModal } from "./AccountManagerModal";

interface ScopeSelectorProps {
  className?: string;
}

export const ScopeSelector: React.FC<ScopeSelectorProps> = ({
  className = "",
}) => {
  const {
    scopes,
    activeScope,
    setActiveScope,
    syncCharacters,
    setSyncCharacters,
  } = useAddonStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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
    if (activeScope.startsWith("account:")) {
      return <Users className="w-4 h-4 text-sky-400" />;
    }
    return <User className="w-4 h-4 text-emerald-400" />;
  };

  const isGlobalOrAccount =
    !activeScope ||
    activeScope === "global" ||
    activeScope.startsWith("account:");

  const visibleAccounts = (scopes?.accounts || []).filter((acc) => !acc.is_hidden);
  const visibleCharacters = (scopes?.characters || []).filter((char) => !char.is_hidden);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3.5 py-2 bg-eso-charcoal/80 hover:bg-eso-charcoal border border-eso-charcoal-light hover:border-eso-gold/40 text-eso-light rounded-lg transition-colors text-sm shadow-sm"
        title="Select Addon Scope"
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
        <div className="absolute left-0 mt-2 w-72 bg-eso-navy border border-eso-charcoal-light rounded-xl shadow-2xl z-50 overflow-hidden backdrop-blur-md">
          <div className="p-2 border-b border-eso-charcoal-light/50">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-eso-stone px-2 py-1">
              Addon Scope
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

          <div className="max-h-60 overflow-y-auto p-2 space-y-3">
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
                <div className="text-[10px] font-semibold uppercase tracking-wider text-eso-stone px-2 py-1">
                  Characters
                </div>
                {visibleCharacters.map((char) => (
                  <button
                    key={char.key}
                    onClick={() => {
                      setActiveScope(char.key);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-left transition-colors ${
                      activeScope === char.key
                        ? "bg-emerald-500/20 text-emerald-300 font-medium"
                        : "text-eso-light hover:bg-eso-charcoal/50"
                    }`}
                  >
                    <span className="flex flex-col min-w-0 pr-2">
                      <span className="truncate font-medium flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        {char.name}
                      </span>
                      <span className="text-[11px] text-eso-stone pl-5.5 truncate">
                        {char.server}{" "}
                        {char.account_name ? `• ${char.account_name}` : ""}
                      </span>
                    </span>
                    {activeScope === char.key && (
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {visibleAccounts.length === 0 && visibleCharacters.length === 0 && (
              <div className="px-2 py-3 text-xs text-eso-stone text-center">
                Log into ESO or add custom accounts.
              </div>
            )}
          </div>

          <div className="p-2 border-t border-eso-charcoal-light/50 bg-eso-charcoal/20">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsAccountModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-eso-gold hover:text-eso-gold-dim hover:bg-eso-gold/10 rounded-lg transition-colors"
            >
              <UserCog className="w-3.5 h-3.5" />
              Manage Accounts & Characters...
            </button>
          </div>

          {isGlobalOrAccount && (
            <div className="p-2.5 bg-eso-charcoal/40 border-t border-eso-charcoal-light/50">
              <label className="flex items-center justify-between gap-2 cursor-pointer group">
                <span className="flex flex-col">
                  <span className="text-xs font-medium text-eso-light group-hover:text-eso-gold transition-colors">
                    Sync to existing characters
                  </span>
                  <span className="text-[10px] text-eso-stone leading-tight">
                    Apply toggles to individual character sections
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={syncCharacters}
                  onChange={(e) => setSyncCharacters(e.target.checked)}
                  className="w-4 h-4 rounded border-eso-charcoal bg-eso-navy text-eso-gold focus:ring-eso-gold accent-eso-gold cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>
      )}

      <AccountManagerModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />
    </div>
  );
};
