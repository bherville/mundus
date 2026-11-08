import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  DialogBackdrop,
} from "@headlessui/react";
import {
  Copy,
  X,
  Check,
  Loader2,
  ArrowDown,
  Globe,
  Layers,
  User,
  Users,
  AlertCircle,
} from "lucide-react";
import { useAddonStore } from "../stores/addonStore";
import { useProfileStore } from "../stores/profileStore";
import { toast } from "react-hot-toast";
import { HelpButton } from "./help/HelpButton";

interface CopyScopeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSourceScope?: string;
  initialTargetScope?: string;
}

export const CopyScopeModal: React.FC<CopyScopeModalProps> = ({
  isOpen,
  onClose,
  initialSourceScope,
  initialTargetScope,
}) => {
  const { scopes, activeScope, copyScopeSettings } = useAddonStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const [sourceScope, setSourceScope] = useState<string>("global");
  const [targetScope, setTargetScope] = useState<string>("");
  const [syncCharacters, setSyncCharacters] = useState<boolean>(true);
  const [isCopying, setIsCopying] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      fetchProfiles();
      const initialTarget = initialTargetScope ?? activeScope ?? "global";
      setTargetScope(initialTarget);

      // Default source to global, or if target is global, default to first character/profile
      if (initialSourceScope) {
        setSourceScope(initialSourceScope);
      } else if (initialTarget === "global" || !initialTarget) {
        if (profiles.length > 0) {
          setSourceScope(`profile:${profiles[0].id}`);
        } else if (scopes?.characters && scopes.characters.length > 0) {
          setSourceScope(scopes.characters[0].key);
        } else {
          setSourceScope("global");
        }
      } else {
        setSourceScope("global");
      }
      setSyncCharacters(true);
    }
  }, [isOpen, activeScope, initialSourceScope, initialTargetScope, scopes, profiles.length]);

  const visibleAccounts = (scopes?.accounts || []).filter((a) => !a.is_hidden);
  const visibleCharacters = (scopes?.characters || []).filter(
    (c) => !c.is_hidden,
  );

  const getScopeName = (scopeKey: string) => {
    if (!scopeKey || scopeKey === "global") return "All Characters (Global Default)";
    if (scopeKey.startsWith("profile:")) {
      const pId = scopeKey.replace("profile:", "");
      const found = profiles.find((p) => p.id === pId);
      return found ? `Profile: ${found.name}` : "Selected Profile";
    }
    if (scopeKey.startsWith("account:")) {
      return `Account (${scopeKey.replace("account:", "")})`;
    }
    if (scopeKey.startsWith("char:")) {
      const raw = scopeKey.replace("char:", "");
      const dash = raw.indexOf("-");
      return dash !== -1 ? `Character: ${raw.slice(dash + 1)}` : `Character: ${raw}`;
    }
    return scopeKey;
  };

  const isTargetGlobalOrAccount =
    !targetScope ||
    targetScope === "global" ||
    targetScope.startsWith("account:");

  const isSameScope = sourceScope === targetScope;

  const handleCopy = async () => {
    if (isSameScope) {
      toast.error("Source and destination must be different");
      return;
    }

    setIsCopying(true);
    try {
      await copyScopeSettings(sourceScope, targetScope, syncCharacters);
      toast.success(
        `Copied addon configuration to ${getScopeName(targetScope)}!`,
      );
      onClose();
    } catch (err: any) {
      toast.error(`Failed to copy settings: ${err.message || err}`);
    } finally {
      setIsCopying(false);
    }
  };

  const renderScopeOptions = (includeProfiles = true) => (
    <>
      <option value="global">🌐 All Characters (Global Default)</option>

      {includeProfiles && profiles.length > 0 && (
        <optgroup label="Addon Profiles (Saved Loadouts)">
          {profiles.map((p) => (
            <option key={p.id} value={`profile:${p.id}`}>
              📑 Profile: {p.name}
            </option>
          ))}
        </optgroup>
      )}

      {visibleAccounts.length > 0 && (
        <optgroup label="Accounts">
          {visibleAccounts.map((acc) => (
            <option key={acc.key} value={acc.key}>
              👥 Account: {acc.name}
            </option>
          ))}
        </optgroup>
      )}

      {visibleCharacters.length > 0 && (
        <optgroup label="Characters">
          {visibleCharacters.map((char) => (
            <option key={char.key} value={char.key}>
              👤 {char.name} {char.server ? `(${char.server})` : ""}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
      />

      <div className="fixed inset-0 flex w-screen items-center justify-center p-4">
        <DialogPanel
          transition
          className="bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl max-w-lg w-full flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
          {/* Header */}
          <div className="p-5 border-b border-eso-charcoal flex justify-between items-center bg-eso-charcoal/20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-eso-gold/10 border border-eso-gold/30 rounded-xl text-eso-gold">
                <Copy className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-lg font-bold text-eso-light font-display">
                    Copy Addon Configuration
                  </DialogTitle>
                  <HelpButton topicId="scopes-and-profiles#copy-from" />
                </div>
                <p className="text-xs text-eso-stone mt-0.5">
                  Copy enabled/disabled addon settings between characters, accounts, or profiles
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal transition-colors outline-none"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4">
            {/* Source */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-eso-stone mb-1.5">
                Copy Settings From (Source)
              </label>
              <select
                value={sourceScope}
                onChange={(e) => setSourceScope(e.target.value)}
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-eso-light text-sm focus:outline-none focus:ring-1 focus:ring-eso-gold cursor-pointer"
              >
                {renderScopeOptions()}
              </select>
            </div>

            {/* Visual Arrow Indicator */}
            <div className="flex items-center justify-center -my-1">
              <div className="p-1.5 bg-eso-charcoal/60 rounded-full border border-eso-charcoal text-eso-gold shadow-sm">
                <ArrowDown className="w-4 h-4" />
              </div>
            </div>

            {/* Target */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-eso-stone mb-1.5">
                Apply Settings To (Destination)
              </label>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                className="w-full bg-eso-charcoal border border-eso-charcoal-light rounded-lg px-3.5 py-2.5 text-eso-light text-sm focus:outline-none focus:ring-1 focus:ring-eso-gold cursor-pointer"
              >
                {renderScopeOptions(false)}
              </select>
            </div>

            {/* Sync Checkbox if applicable */}
            {isTargetGlobalOrAccount && (
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-eso-stone hover:text-eso-light transition-colors pt-1">
                <input
                  type="checkbox"
                  checked={syncCharacters}
                  onChange={(e) => setSyncCharacters(e.target.checked)}
                  className="w-4 h-4 rounded bg-eso-charcoal border-eso-charcoal-light text-eso-gold focus:ring-eso-gold focus:ring-offset-0 cursor-pointer accent-eso-gold"
                />
                <span>Also sync to all existing characters under this account</span>
              </label>
            )}

            {/* Summary preview */}
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                isSameScope
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                  : "bg-eso-charcoal/30 border-eso-charcoal-light/40 text-eso-stone"
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-eso-gold" />
              <div>
                {isSameScope ? (
                  <span>Source and destination cannot be the same.</span>
                ) : (
                  <span>
                    All addon switches on{" "}
                    <strong className="text-eso-light">
                      {getScopeName(targetScope)}
                    </strong>{" "}
                    will be overwritten to match{" "}
                    <strong className="text-eso-light">
                      {getScopeName(sourceScope)}
                    </strong>
                    . This is a one-time copy.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-eso-charcoal flex justify-end gap-2 bg-eso-charcoal/20">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs text-eso-light bg-eso-charcoal hover:bg-eso-charcoal-light rounded-lg transition-colors border border-eso-charcoal"
            >
              Cancel
            </button>
            <button
              onClick={handleCopy}
              disabled={isCopying || isSameScope}
              className="px-5 py-2 text-xs font-semibold bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              {isCopying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              Copy Settings
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
