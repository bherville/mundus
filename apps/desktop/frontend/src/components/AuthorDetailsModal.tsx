import React, { useState, useEffect } from "react";
import { X, Heart, Loader2, Sparkles } from "lucide-react";
import { domain } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import { useHelpStore } from "../stores/helpStore";
import { AddonCard } from "./AddonCard";
import { ProviderBadge } from "./UIComponents";
import { HelpButton } from "./help/HelpButton";

interface AuthorDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  authorName: string;
  providerName: string;
}

export function AuthorDetailsModal({
  isOpen,
  onClose,
  authorName,
  providerName,
}: AuthorDetailsModalProps) {
  const {
    followAuthor,
    unfollowAuthor,
    isFollowingAuthor,
    getAuthorAddons,
    installed,
    isInstalling,
    installAddon,
    openUninstallModal,
    activeAddonDetails,
    setActiveAddonDetails,
    uninstallModal,
    depModal,
  } = useAddonStore();

  const isHelpDrawerOpen = useHelpStore((state) => state.isDrawerOpen);

  const [addons, setAddons] = useState<domain.AddonMetadata[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const following = isFollowingAuthor(providerName, authorName);

  useEffect(() => {
    if (isOpen && authorName) {
      setLoading(true);
      setError(null);
      getAuthorAddons(providerName, authorName)
        .then((res) => {
          setAddons(res || []);
        })
        .catch((err) => {
          setError(err?.message || String(err));
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isOpen, authorName, providerName, getAuthorAddons]);

  const isChildOverlayOpen =
    Boolean(activeAddonDetails) ||
    uninstallModal.isOpen ||
    depModal.isOpen ||
    isHelpDrawerOpen;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If escape is pressed and no child modal/drawer is open, close the author modal
      if (e.key === "Escape" && isOpen && !isChildOverlayOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isChildOverlayOpen, onClose]);

  const handleFollowToggle = async () => {
    if (following) {
      await unfollowAuthor(providerName, authorName);
    } else {
      await followAuthor(providerName, authorName);
    }
  };

  const getAddonStatus = (addon: domain.AddonMetadata) => {
    const inst = installed.find((a) => a.metadata?.id === addon.id);
    if (!inst) return "available";
    if (inst.status) return inst.status;
    return "installed";
  };

  const handleAddonClick = (addon: domain.AddonMetadata) => {
    const inst = installed.find((a) => a.metadata?.id === addon.id);
    setActiveAddonDetails(inst || addon);
  };

  if (!isOpen) return null;

  // Generate initials for the avatar monogram
  const initials = authorName
    ? authorName
        .split(/[\s_-]+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "??";

  // Identify all unique providers for the addons
  const distinctProviders = Array.from(
    new Set(addons.map((a) => a.provider_name || providerName).filter(Boolean)),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-md transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Modal Panel */}
      <div className="relative bg-eso-navy border border-eso-charcoal rounded-xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col z-10 overflow-hidden animate-in fade-in duration-200">
        {/* Header */}
        <div className="p-6 border-b border-eso-charcoal flex justify-between items-start shrink-0 bg-gradient-to-r from-eso-navy via-eso-navy/90 to-eso-charcoal/20">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-eso-charcoal flex items-center justify-center border-2 border-eso-gold shadow-inner shrink-0 text-xl font-bold font-display text-eso-gold select-none">
              {initials}
            </div>
            <div>
              <h2 className="text-2xl font-display text-eso-light flex items-center gap-2">
                <span>{authorName}</span>
                <HelpButton topicId="managing-addons#following-authors" />
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-xs text-eso-stone">
                  Registry Profiles:
                </span>
                {distinctProviders.map((prov) => (
                  <ProviderBadge key={prov} providerName={prov} />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleFollowToggle}
              className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 border transition-all ${
                following
                  ? "bg-red-500/20 text-red-400 border-red-500/40 hover:bg-red-500/30"
                  : "bg-eso-gold text-eso-navy border-transparent hover:bg-yellow-500"
              }`}
            >
              <Heart
                className={`w-4 h-4 ${following ? "fill-red-400" : ""}`}
              />
              <span>{following ? "Following" : "Follow Creator"}</span>
            </button>
            <button
              onClick={onClose}
              className="text-eso-stone hover:text-eso-light transition-colors outline-none focus:ring-2 focus:ring-eso-gold rounded p-1"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Addons List Container */}
        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar min-h-0 bg-eso-navy/30">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <Loader2 className="w-8 h-8 animate-spin text-eso-gold" />
              <p className="text-sm text-eso-stone">
                Fetching creator's catalog...
              </p>
            </div>
          ) : error ? (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
              {error}
            </div>
          ) : addons.length === 0 ? (
            <div className="text-center py-20">
              <Sparkles className="w-12 h-12 text-eso-charcoal mx-auto mb-3" />
              <p className="text-eso-stone text-sm">
                No addons found for this creator.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addons.map((addon) => {
                const status = getAddonStatus(addon);
                return (
                  <AddonCard
                    key={addon.id}
                    addon={addon}
                    status={status}
                    isInstalling={isInstalling[addon.id]}
                    onInstall={() => installAddon(addon.id)}
                    onRemove={() => openUninstallModal(addon)}
                    onUpdate={() => installAddon(addon.id)}
                    onClick={() => handleAddonClick(addon)}
                    compact
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Stats Summary */}
        <div className="p-4 border-t border-eso-charcoal bg-eso-charcoal/10 shrink-0 text-right text-xs text-eso-stone flex justify-between items-center rounded-b-xl">
          <span>{addons.length} addons listed</span>
          {following && (
            <span className="flex items-center gap-1 text-eso-gold">
              <Heart className="w-3.5 h-3.5 fill-eso-gold" /> You follow this
              creator
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
