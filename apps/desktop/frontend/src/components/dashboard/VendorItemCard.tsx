import React, { useState, useEffect } from "react";
import {
  Star,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Shield,
  Coins,
  Gem,
  Swords,
  Scroll,
  Clock,
  Sparkles,
  MapPin,
  Tag,
  Info,
  CheckCircle2,
  Circle,
  History,
} from "lucide-react";
import { BrowserOpenURL } from "../../../wailsjs/runtime/runtime";
import { usePrivacyService } from "../../privacy/usePrivacyService";
import { useVendorStore, VendorViewItem, VendorItemPrice } from "../../stores/vendorStore";

export interface VendorItemCardProps {
  item: VendorViewItem;
  vendorId: string;
  vendorName?: string;
  vendorLocation?: string;
  variant: "current" | "archive" | "watchlist";
  cycleLabel?: string;
  isAvailableNow?: boolean;
  onToggleWatch: (item: VendorViewItem, vendorId: string) => void;
  onRemoveWatchPattern?: (idOrPattern: string) => void;
}

export function VendorItemCard({
  item,
  vendorId,
  vendorName,
  vendorLocation,
  variant,
  cycleLabel,
  isAvailableNow = false,
  onToggleWatch,
  onRemoveWatchPattern,
}: VendorItemCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const { isEnabled: loadRemoteMedia } = usePrivacyService("remote_media");
  const { fetchItemDetails, itemDetailsByUrl, loadingDetailsByUrl, toggleManualOwnership } = useVendorStore();

  const details = item.item_url ? itemDetailsByUrl[item.item_url] : undefined;
  const isLoadingDetails = item.item_url ? loadingDetailsByUrl[item.item_url] : false;

  useEffect(() => {
    if (isExpanded && item.item_url && !details && !isLoadingDetails) {
      fetchItemDetails(item.item_url);
    }
  }, [isExpanded, item.item_url, details, isLoadingDetails, fetchItemDetails]);

  const quality = details?.quality || item.quality || detectItemQuality(item.name, item.category);

  const qualityBorderClass = getQualityBorderClass(quality);
  const qualityTextClass = getQualityTextClass(quality);

  const isOwned = item.ownership && item.ownership.status !== "unowned";
  const isDebut = Boolean(item.is_new_to_vendor);
  const isNewInEso = Boolean(details?.is_new_in_eso || item.is_new_in_eso);
  const releasePatch = details?.release_patch || item.release_patch;

  const handleToggleOwnership = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleManualOwnership(item.name, !isOwned);
  };

  const handleCardClick = () => {
    setIsExpanded((prev) => !prev);
  };

  const handleStarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleWatch(item, vendorId);
  };

  const handleOpenExternal = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.item_url) {
      BrowserOpenURL(item.item_url);
    }
  };

  const bonuses = details?.bonuses || item.bonuses || [];
  const description = details?.description || item.description || item.notes;
  const dimensions = details?.dimensions || item.dimensions;
  const sourceInfo = details?.source_info || item.source_info;

  const { effectiveCategory, effectiveSlot, effectiveBindType } = resolveItemClassification(
    item,
    details,
  );
  const bindType = effectiveBindType;

  return (
    <div
      onClick={handleCardClick}
      className={`rounded-xl border transition-all duration-200 cursor-pointer overflow-hidden ${
        item.is_watched
          ? "bg-eso-gold/5 border-eso-gold/50 shadow-md hover:border-eso-gold"
          : "bg-eso-charcoal/40 border-eso-charcoal/70 hover:border-eso-charcoal-light hover:bg-eso-charcoal/60"
      }`}
    >
      {/* Card Header Summary */}
      <div className="p-3.5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Item Depiction Icon with Quality Frame */}
          <div
            className={`w-11 h-11 rounded-lg shrink-0 flex items-center justify-center border-2 overflow-hidden bg-black/40 ${qualityBorderClass}`}
            title={`${quality} Quality`}
          >
            {item.icon_url && loadRemoteMedia && !imageError ? (
              <img
                src={item.icon_url}
                alt={item.name}
                className="w-full h-full object-cover"
                loading="lazy"
                onError={() => setImageError(true)}
              />
            ) : (
              <FallbackItemIcon category={effectiveCategory} slot={effectiveSlot} name={item.name} />
            )}
          </div>

          {/* Title, Category & Status Badges */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-semibold text-xs truncate ${qualityTextClass}`} title={item.name}>
                {item.name}
              </span>

              {effectiveSlot && (
                <span className="text-[10px] font-mono text-eso-stone px-1.5 py-0.2 rounded bg-eso-charcoal border border-eso-charcoal-light/60">
                  {effectiveSlot}
                </span>
              )}

              {/* Vendor Debut Badge */}
              {isDebut && (
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/40"
                  title="First time appearing in this vendor's stock!"
                >
                  ★ Vendor Debut
                </span>
              )}

              {/* New in ESO Badge */}
              {isNewInEso && (
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-950/80 text-amber-300 border border-amber-500/40"
                  title={releasePatch ? `Introduced in ${releasePatch}` : "Recently released in ESO"}
                >
                  New in ESO {releasePatch ? `(${releasePatch})` : ""}
                </span>
              )}

              {/* Owned / Collected Badge */}
              {isOwned ? (
                <button
                  type="button"
                  onClick={handleToggleOwnership}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-900/60 cursor-pointer"
                  title={`${item.ownership?.detail || item.ownership?.source || "Owned"} (Click to mark unowned)`}
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>
                    {item.ownership?.status === "collected"
                      ? "Collected"
                      : item.ownership?.status === "in_inventory"
                      ? "In Bags"
                      : item.ownership?.status === "learned"
                      ? "Learned"
                      : "Owned"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleOwnership}
                  className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-eso-charcoal/80 text-eso-stone/70 border border-eso-charcoal-light/30 hover:text-eso-light hover:border-eso-charcoal-light cursor-pointer"
                  title="Mark as owned"
                >
                  <Circle className="w-2.5 h-2.5 shrink-0" />
                  <span>Unowned</span>
                </button>
              )}

              {variant === "watchlist" && isAvailableNow && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-500/40 animate-pulse">
                  Available Now!
                </span>
              )}

              {variant === "archive" && cycleLabel && (
                <span className="text-[10px] font-mono text-eso-stone/80 px-1.5 py-0.2 rounded bg-eso-charcoal/80">
                  {cycleLabel}
                </span>
              )}
            </div>

            <div className="text-[11px] text-eso-stone flex items-center gap-2 flex-wrap">
              <span>{effectiveCategory}</span>
              {item.set_name && item.set_name !== item.name && (
                <span className="text-eso-gold/80 truncate">• {item.set_name}</span>
              )}
              {vendorName && variant === "watchlist" && (
                <span className="text-eso-stone/70 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-eso-gold" />
                  {vendorName}
                </span>
              )}
            </div>

            {/* Price Tags */}
            <div className="flex flex-wrap gap-2 pt-1 items-center">
              {variant === "archive" && (item.prices || []).length > 0 && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-eso-charcoal/80 text-eso-stone border border-eso-charcoal-light/40">
                  <Clock className="w-2.5 h-2.5" />
                  <span>Historical:</span>
                </span>
              )}

              {(item.prices || []).map((p, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium border ${
                    variant === "archive"
                      ? "bg-eso-navy/40 border-eso-charcoal text-eso-stone"
                      : "bg-eso-navy/70 border-eso-charcoal text-eso-light"
                  }`}
                >
                  <CurrencyIcon currency={p.currency} />
                  <span>{p.amount.toLocaleString()}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Action Icons: Star & Chevron */}
        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <button
            type="button"
            onClick={handleStarClick}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              item.is_watched
                ? "text-eso-gold hover:bg-eso-gold/15"
                : "text-eso-stone/60 hover:text-eso-light hover:bg-eso-charcoal"
            }`}
            title={item.is_watched ? "Remove from watchlist" : "Add to watchlist"}
          >
            <Star className={`w-4 h-4 ${item.is_watched ? "fill-eso-gold text-eso-gold" : ""}`} />
          </button>

          <div className="text-eso-stone/60 hover:text-eso-light p-1">
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </div>

      {/* Slide-Down Details Drawer */}
      {isExpanded && (
        <div className="border-t border-eso-charcoal/80 bg-black/30 p-4 space-y-3.5 text-xs animate-in slide-in-from-top-1 duration-200">
          {/* Tooltip Content or Skeleton */}
          {isLoadingDetails ? (
            <div className="space-y-2 py-2">
              <div className="h-3 bg-eso-charcoal/60 rounded w-3/4 animate-pulse" />
              <div className="h-3 bg-eso-charcoal/60 rounded w-1/2 animate-pulse" />
            </div>
          ) : (
            <>
              {/* Set Bonuses Box */}
              {bonuses.length > 0 && (
                <div className="p-3 bg-eso-navy/50 border border-eso-charcoal rounded-lg space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-eso-gold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Set Bonuses ({item.set_name || item.name})</span>
                  </div>
                  <div className="space-y-1 text-eso-light/90 text-[11px] leading-relaxed">
                    {bonuses.map((b, bIdx) => (
                      <div key={bIdx} className="pl-1 border-l-2 border-eso-gold/40">
                        {b}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Description / Dimensions */}
              {description && !bonuses.length && (
                <div className="p-2.5 bg-eso-navy/40 border border-eso-charcoal rounded-lg text-eso-stone text-[11px] leading-relaxed">
                  <p>{description}</p>
                  {dimensions && (
                    <p className="mt-1.5 text-eso-light font-mono text-[10px]">
                      Dimensions: <span className="text-eso-gold">{dimensions}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Item Metadata Pill Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50">
                  <span className="text-eso-stone block text-[10px]">Quality</span>
                  <span className={`font-semibold ${qualityTextClass}`}>{quality}</span>
                </div>

                <div className="p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50">
                  <span className="text-eso-stone block text-[10px]">Bind Type</span>
                  <span className="text-eso-light">{bindType}</span>
                </div>

                <div className="p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50">
                  <span className="text-eso-stone block text-[10px]">Category</span>
                  <span className="text-eso-light truncate">{effectiveCategory}</span>
                </div>

                {sourceInfo && (
                  <div className="col-span-2 sm:col-span-3 p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50">
                    <span className="text-eso-stone block text-[10px]">Source / Expansion</span>
                    <span className="text-eso-light">{sourceInfo}</span>
                  </div>
                )}

                {vendorLocation && (
                  <div className="col-span-2 sm:col-span-3 p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50 flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-eso-gold shrink-0" />
                    <span className="text-eso-stone text-[10px]">{vendorLocation}</span>
                  </div>
                )}

                {/* Vendor History Status */}
                <div className="col-span-2 sm:col-span-3 p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-3.5 h-3.5 text-eso-gold shrink-0" />
                    <div>
                      <span className="text-eso-stone block text-[10px]">Vendor History</span>
                      <span className="text-eso-light">
                        {isDebut
                          ? "Vendor Debut (First time available)"
                          : item.total_appearances && item.total_appearances > 1
                          ? `Seen ${item.total_appearances} times${
                              item.last_seen_at
                                ? ` (Last seen: ${new Date(item.last_seen_at).toLocaleDateString()})`
                                : ""
                            }`
                          : "Returning Item"}
                      </span>
                    </div>
                  </div>
                  {releasePatch && (
                    <span className="text-[10px] font-mono text-eso-gold bg-eso-navy/60 px-2 py-0.5 rounded border border-eso-gold/20">
                      {releasePatch}
                    </span>
                  )}
                </div>

                {/* Ownership Detail & Toggle Box */}
                <div className="col-span-2 sm:col-span-3 p-2 rounded bg-eso-charcoal/30 border border-eso-charcoal/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isOwned ? "text-emerald-400" : "text-eso-stone/40"
                      }`}
                    />
                    <div className="min-w-0">
                      <span className="text-eso-stone block text-[10px]">Ownership Status</span>
                      <span className="text-eso-light truncate block">
                        {isOwned
                          ? `${item.ownership?.detail || item.ownership?.source || "Marked as Owned"}${
                              item.ownership?.source && item.ownership.source !== "Manual"
                                ? ` (via ${item.ownership.source})`
                                : ""
                            }`
                          : "Unowned (Not detected in inventory or collections)"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleOwnership}
                    className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer border transition-colors ${
                      isOwned
                        ? "bg-eso-charcoal border-eso-charcoal-light text-eso-stone hover:text-eso-light"
                        : "bg-emerald-950/70 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/80"
                    }`}
                  >
                    {isOwned ? "Mark as Unowned" : "Mark as Owned"}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Drawer Actions Footer */}
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-eso-charcoal/50">
            {item.item_url ? (
              <button
                type="button"
                onClick={handleOpenExternal}
                className="inline-flex items-center gap-1.5 text-xs text-eso-gold hover:underline cursor-pointer"
              >
                <span>View on ESO-Hub</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={handleStarClick}
              className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                item.is_watched
                  ? "bg-rose-950/40 border border-rose-500/40 text-rose-300 hover:bg-rose-950/60"
                  : "bg-eso-gold text-eso-navy hover:bg-eso-gold-dim"
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>{item.is_watched ? "Remove from Watchlist" : "Add to Watchlist"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const HELM_PATTERN =
  /\b(helm|helmet|head|visage|cowl|hood|coif|mask|hat|guise|casque|crown|cap|crest|diadem|circlet|monster\s+helm)\b/i;
const SHOULDER_PATTERN =
  /\b(shoulder|shoulders|epaulet|epaulets|epaulette|epaulettes|armcop|armcops|arm\s+cop|arm\s+cops|pauldron|pauldrons|spaulder|spaulders|mantle|mantles|monster\s+shoulders)\b/i;

function resolveItemClassification(
  item: VendorViewItem,
  details?: { category?: string; slot?: string; bind_type?: string },
): { effectiveCategory: string; effectiveSlot?: string; effectiveBindType: string } {
  const rawCategory = details?.category || item.category || "";
  const rawSlot = details?.slot || item.slot;
  const rawBind = details?.bind_type || item.bind_type || "Bind on Pickup";
  const combinedHint = `${rawSlot || ""} ${item.name || ""}`;

  const isJewelryFallback =
    !rawCategory || rawCategory.toLowerCase() === "jewelry";

  if (isJewelryFallback && HELM_PATTERN.test(combinedHint)) {
    return {
      effectiveCategory: "helm",
      effectiveSlot:
        rawSlot && rawSlot.toLowerCase() !== "jewelry" ? rawSlot : "Head",
      effectiveBindType:
        details?.bind_type ||
        (rawBind === "Bind on Equip" ? "Bind on Pickup" : rawBind),
    };
  }

  if (isJewelryFallback && SHOULDER_PATTERN.test(combinedHint)) {
    return {
      effectiveCategory: "shoulders",
      effectiveSlot:
        rawSlot && rawSlot.toLowerCase() !== "jewelry" ? rawSlot : "Shoulders",
      effectiveBindType:
        details?.bind_type ||
        (rawBind === "Bind on Equip" ? "Bind on Pickup" : rawBind),
    };
  }

  return {
    effectiveCategory: rawCategory,
    effectiveSlot: rawSlot,
    effectiveBindType: rawBind,
  };
}

function FallbackItemIcon({
  category,
  slot,
  name,
}: {
  category: string;
  slot?: string;
  name?: string;
}) {
  const cat = (category || "").toLowerCase();
  const sl = (slot || "").toLowerCase();
  const nm = (name || "").toLowerCase();
  const combined = `${cat} ${sl} ${nm}`;

  if (HELM_PATTERN.test(combined) || SHOULDER_PATTERN.test(combined)) {
    return <Shield className="w-5 h-5 text-amber-400" data-testid="fallback-icon-armor" />;
  }
  if (cat.includes("ring") || sl.includes("ring") || cat.includes("jewelry")) {
    return <Sparkles className="w-5 h-5 text-eso-gold" data-testid="fallback-icon-jewelry" />;
  }
  if (cat.includes("furnish")) {
    return <Info className="w-5 h-5 text-blue-400" />;
  }
  if (cat.includes("script") || cat.includes("grimoire")) {
    return <Scroll className="w-5 h-5 text-purple-400" />;
  }
  if (cat.includes("lead") || cat.includes("clue") || cat.includes("map")) {
    return <Tag className="w-5 h-5 text-emerald-400" />;
  }
  return <Gem className="w-5 h-5 text-eso-gold" />;
}

export function CurrencyIcon({ currency }: { currency: string }) {
  switch (currency) {
    case "alliance_points":
      return <Swords className="w-3 h-3 text-emerald-400" />;
    case "tel_var":
      return <Gem className="w-3 h-3 text-cyan-400" />;
    case "archival_fortunes":
      return <Scroll className="w-3 h-3 text-purple-400" />;
    default:
      return <Coins className="w-3 h-3 text-amber-400" />;
  }
}

function detectItemQuality(name: string, category: string): string {
  const lower = `${name} ${category}`.toLowerCase();
  if (
    lower.includes("gold") ||
    lower.includes("golden") ||
    HELM_PATTERN.test(lower) ||
    lower.includes("ring") ||
    lower.includes("necklace")
  ) {
    return "Legendary";
  }
  if (SHOULDER_PATTERN.test(lower) || lower.includes("script")) {
    return "Epic";
  }
  if (lower.includes("monument") || lower.includes("cage")) {
    return "Superior";
  }
  return "Legendary";
}

function getQualityBorderClass(quality: string): string {
  switch (quality?.toLowerCase()) {
    case "legendary":
      return "border-[#E4C129]/80 text-[#E4C129]";
    case "epic":
      return "border-[#9C2EF0]/80 text-[#9C2EF0]";
    case "superior":
      return "border-[#378BF2]/80 text-[#378BF2]";
    case "fine":
      return "border-[#2BBD0D]/80 text-[#2BBD0D]";
    default:
      return "border-[#E4C129]/80 text-[#E4C129]";
  }
}

function getQualityTextClass(quality: string): string {
  switch (quality?.toLowerCase()) {
    case "legendary":
      return "text-[#E4C129]";
    case "epic":
      return "text-[#C084FC]";
    case "superior":
      return "text-[#60A5FA]";
    case "fine":
      return "text-[#4ADE80]";
    default:
      return "text-eso-light";
  }
}
