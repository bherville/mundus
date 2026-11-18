import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Gem,
  Swords,
  Scroll,
  Sparkles,
  ExternalLink,
  History,
  Info,
  Shield,
} from "lucide-react";
import { CurrencyType, VendorItem, VendorItemDetails } from "./types";
import { detectItemQuality } from "./filters";

export interface ItemTableProps {
  items: VendorItem[];
  variant: "current" | "history";
  detailsByUrl: Record<string, VendorItemDetails>;
  loadingDetailsByUrl: Record<string, boolean>;
  onLoadItemDetails: (itemUrl: string) => void;
}

export function formatCurrencyLabel(currency: CurrencyType): string {
  switch (currency) {
    case "gold":
      return "Gold";
    case "alliance_points":
      return "AP";
    case "tel_var":
      return "Tel Var";
    case "archival_fortunes":
      return "Archival Fortunes";
  }
}

function CurrencyIcon({ currency }: { currency: CurrencyType }) {
  switch (currency) {
    case "gold":
      return <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case "alliance_points":
      return <Swords className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case "tel_var":
      return <Gem className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case "archival_fortunes":
      return <Scroll className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
  }
}

function getQualityClasses(quality: string): {
  border: string;
  accentBar: string;
  text: string;
  glow: string;
} {
  switch (quality.toLowerCase()) {
    case "legendary":
      return {
        border: "border-amber-400/60",
        accentBar: "border-l-amber-400",
        text: "text-amber-300",
        glow: "shadow-[0_0_14px_rgba(212,175,55,0.18)]",
      };
    case "epic":
      return {
        border: "border-purple-400/60",
        accentBar: "border-l-purple-400",
        text: "text-purple-300",
        glow: "shadow-[0_0_14px_rgba(168,85,247,0.18)]",
      };
    case "superior":
      return {
        border: "border-sky-400/60",
        accentBar: "border-l-sky-400",
        text: "text-sky-300",
        glow: "shadow-[0_0_14px_rgba(56,189,248,0.18)]",
      };
    case "fine":
      return {
        border: "border-emerald-400/60",
        accentBar: "border-l-emerald-400",
        text: "text-emerald-300",
        glow: "shadow-[0_0_14px_rgba(16,185,129,0.18)]",
      };
    default:
      return {
        border: "border-white/20",
        accentBar: "border-l-white/20",
        text: "text-neutral-100",
        glow: "",
      };
  }
}

const VendorItemRow: React.FC<{
  item: VendorItem;
  variant: "current" | "history";
  details?: VendorItemDetails;
  isLoadingDetails: boolean;
  onLoadDetails: (url: string) => void;
}> = ({ item, variant, details, isLoadingDetails, onLoadDetails }) => {
  const [expanded, setExpanded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const quality =
    details?.quality ||
    item.quality ||
    detectItemQuality(item.name, item.category);
  const qClasses = getQualityClasses(quality);

  const bonuses = details?.bonuses || item.bonuses || [];
  const description = details?.description || item.description || item.notes;
  const dimensions = details?.dimensions || item.dimensions;
  const sourceInfo = details?.source_info || item.source_info;
  const isNewInEso = Boolean(details?.is_new_in_eso || item.is_new_in_eso);
  const releasePatch = details?.release_patch || item.release_patch;

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && item.item_url && !details && !isLoadingDetails) {
      onLoadDetails(item.item_url);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-white/[0.08] border-l-2 ${qClasses.accentBar} bg-[#0a0c13]/85 hover:border-amber-400/40 transition-all overflow-hidden`}
    >
      <button
        type="button"
        onClick={handleToggle}
        className="w-full text-left p-4 flex items-start justify-between gap-3 cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div
            className={`w-12 h-12 rounded-xl shrink-0 flex items-center justify-center border-2 overflow-hidden bg-black/60 ${qClasses.border} ${qClasses.glow}`}
            title={`${quality} Quality`}
          >
            {item.icon_url && !imgError ? (
              <img
                src={item.icon_url}
                alt={item.name}
                className="w-full h-full object-cover"
                loading="lazy"
                onError={() => setImgError(true)}
              />
            ) : (
              <Shield className="w-5 h-5 text-amber-400/75" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`font-semibold text-sm sm:text-[15px] ${qClasses.text}`}
              >
                {item.name}
              </span>

              {item.slot && (
                <span className="text-[10px] font-mono text-neutral-300 px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08]">
                  {item.slot}
                </span>
              )}

              {item.is_new_to_vendor && (
                <span className="badge badge-cyan !py-0.5 !px-2 !text-[10px]">
                  ★ Vendor Debut
                </span>
              )}

              {isNewInEso && (
                <span className="badge badge-gold !py-0.5 !px-2 !text-[10px]">
                  New in ESO {releasePatch ? `(${releasePatch})` : ""}
                </span>
              )}
            </div>

            <div className="text-xs text-neutral-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{item.category}</span>
              {item.set_name && item.set_name !== item.name && (
                <span className="text-amber-300/90 font-medium">
                  &bull; {item.set_name}
                </span>
              )}
              {typeof item.total_appearances === "number" &&
                item.total_appearances > 0 && (
                  <span className="inline-flex items-center gap-1 text-neutral-500 font-mono text-[11px]">
                    <History className="w-3 h-3" />
                    Seen {item.total_appearances}x
                  </span>
                )}
              {item.last_seen_at && (
                <span className="text-neutral-500 font-mono text-[11px]">
                  &bull; Last seen {item.last_seen_at.slice(0, 10)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-0.5 items-center">
              {variant === "history" && (
                <span className="text-[10px] uppercase tracking-wider font-mono text-neutral-400 px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08]">
                  Historical
                </span>
              )}
              {(item.prices || []).map((p, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-white/[0.04] border border-white/[0.08] text-neutral-100"
                >
                  <CurrencyIcon currency={p.currency} />
                  <span>
                    {p.amount.toLocaleString()}{" "}
                    {formatCurrencyLabel(p.currency)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <span className="text-neutral-400 p-1 shrink-0">
          {expanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.08] bg-black/50 px-4 py-3.5 text-xs space-y-2.5">
          {isLoadingDetails ? (
            <p className="text-neutral-400">Loading ESO-Hub item details...</p>
          ) : (
            <>
              {description && (
                <p className="text-neutral-300 leading-relaxed">
                  {description}
                </p>
              )}

              {bonuses.length > 0 && (
                <ul className="space-y-1.5 text-neutral-300">
                  {bonuses.map((b, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-neutral-400 pt-1">
                {item.bind_type && (
                  <span className="font-mono">Bind: {item.bind_type}</span>
                )}
                {dimensions && (
                  <span className="font-mono">Dimensions: {dimensions}</span>
                )}
                {sourceInfo && (
                  <span className="inline-flex items-center gap-1">
                    <Info className="w-3 h-3 text-cyan-400" />
                    {sourceInfo}
                  </span>
                )}
                {item.item_url && (
                  <a
                    href={item.item_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 ml-auto font-medium"
                  >
                    <span>View on ESO-Hub</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const ItemTable: React.FC<ItemTableProps> = ({
  items,
  variant,
  detailsByUrl,
  loadingDetailsByUrl,
  onLoadItemDetails,
}) => {
  if (items.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-neutral-500 border border-dashed border-white/[0.1] rounded-2xl">
        No items match your active search or filters for this rotation.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      {items.map((item) => (
        <VendorItemRow
          key={item.id}
          item={item}
          variant={variant}
          details={item.item_url ? detailsByUrl[item.item_url] : undefined}
          isLoadingDetails={
            item.item_url ? Boolean(loadingDetailsByUrl[item.item_url]) : false
          }
          onLoadDetails={onLoadItemDetails}
        />
      ))}
    </div>
  );
};
