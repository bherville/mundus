import React from "react";
import { ArrowUpCircle, ChevronRight, ExternalLink } from "lucide-react";
import { domain } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import {
  getAddonFolderName,
  getAvailableAddonUpdate,
  InstalledAddonRecord,
  isIgnoredAddonIdentifier,
} from "../utils/addonMatcher";

export interface AddonReferenceChipProps<
  TAddon extends InstalledAddonRecord = InstalledAddonRecord,
> {
  /** Raw caller/dependency/suspect identifier (usually folder name or addon name). */
  identifier: string;
  /** Resolved installed addon record, or `null` when unmatched/uninstalled. */
  matchedAddon: TAddon | null;
  /** Optional map of pending updates keyed by metadata ID. */
  updatesById?: ReadonlyMap<string, domain.AddonMetadata>;
  /** Optional Lua file/line reference shown in the hover tooltip. */
  sourceLine?: string;
  /** Optional occurrence/call count (renders `(xN)`). */
  count?: number;
  /** Optional formatted relative timestamp or extra context for the tooltip. */
  contextNote?: string;
  /** Display label override when `matchedAddon` is null and `identifier` is empty. */
  fallbackLabel?: string;
  /** Visual presentation: rich chip-card (`chip`) or compact table/list link (`inline`). */
  variant?: "chip" | "inline";
  /** Whether to stop click event propagation (useful inside clickable rows/cards). */
  stopPropagation?: boolean;
  /** Handler invoked when clicking a matched addon; defaults to opening `AddonDetailsModal`. */
  onOpenDetails?: (addon: TAddon) => void;
  /** Optional fallback click handler when `matchedAddon` is null (e.g., filter by name). */
  onUnmatchedClick?: (identifier: string) => void;
  /** Extra classes applied to the root element. */
  className?: string;
}

/**
 * Reusable interactive reference to an installed (or unmatched) addon.
 * Renders rich status/version/update context and opens `AddonDetailsModal` on click,
 * while gracefully degrading to a muted non-interactive badge for uninstalled/unknown callers.
 */
export function AddonReferenceChip<
  TAddon extends InstalledAddonRecord = InstalledAddonRecord,
>({
  identifier,
  matchedAddon,
  updatesById,
  sourceLine,
  count,
  contextNote,
  fallbackLabel = "Unknown",
  variant = "chip",
  stopPropagation = false,
  onOpenDetails,
  onUnmatchedClick,
  className = "",
}: AddonReferenceChipProps<TAddon>) {
  const rawLabel = identifier.trim() || fallbackLabel;
  const displayName = matchedAddon?.metadata?.name?.trim() || rawLabel;
  const folderName = matchedAddon ? getAddonFolderName(matchedAddon) : "";
  const folderBadge =
    rawLabel && displayName.toLowerCase() !== rawLabel.toLowerCase()
      ? rawLabel
      : folderName && displayName.toLowerCase() !== folderName.toLowerCase()
        ? folderName
        : "";

  const isEnabled = matchedAddon ? matchedAddon.is_enabled !== false : true;
  const version = matchedAddon?.metadata?.version?.trim() || "";
  const availableUpdate = matchedAddon
    ? getAvailableAddonUpdate(matchedAddon, updatesById)
    : undefined;

  const handleMatchedClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!matchedAddon) return;
    if (stopPropagation) e.stopPropagation();
    if (onOpenDetails) {
      onOpenDetails(matchedAddon);
    } else {
      useAddonStore.getState().setActiveAddonDetails(matchedAddon as any);
    }
  };

  if (matchedAddon) {
    const tooltipParts = [
      `View details for ${displayName}`,
      isEnabled ? "Enabled" : "Disabled",
      version ? `v${version}` : "",
      availableUpdate ? `Update available: v${availableUpdate.version}` : "",
      sourceLine ? sourceLine : "",
      contextNote ? contextNote : "",
    ].filter(Boolean);
    const title = tooltipParts.join(" • ");

    if (variant === "inline") {
      return (
        <button
          type="button"
          onClick={handleMatchedClick}
          aria-label={`View details for ${displayName}`}
          title={title}
          className={`inline-flex items-center gap-1.5 text-left font-bold transition-colors cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-eso-gold/70 ${
            isEnabled
              ? "text-eso-light hover:text-eso-gold"
              : "text-eso-stone hover:text-eso-light"
          } ${className}`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${
              isEnabled ? "bg-emerald-400" : "bg-eso-stone/50"
            }`}
          />
          <span className="truncate">{displayName}</span>
          {!isEnabled && (
            <span className="px-1 py-0.5 rounded text-[10px] font-medium bg-eso-navy/80 text-eso-stone border border-eso-charcoal">
              Disabled
            </span>
          )}
          {availableUpdate && (
            <span
              className="inline-flex items-center text-eso-gold shrink-0"
              title={`Update available: v${availableUpdate.version}`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
            </span>
          )}
          {count !== undefined && (
            <span className="font-mono text-[10px] text-eso-stone font-normal">
              (x{count})
            </span>
          )}
          <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleMatchedClick}
        aria-label={`View details for ${displayName}`}
        title={title}
        className={`group inline-flex items-center flex-wrap gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-eso-gold/70 ${
          isEnabled
            ? "bg-eso-navy/70 border-eso-charcoal-light text-eso-light hover:border-eso-gold/50 hover:bg-eso-navy"
            : "bg-eso-navy/40 border-eso-charcoal text-eso-stone hover:border-eso-gold/40 hover:text-eso-light"
        } ${className}`}
      >
        <span
          aria-hidden="true"
          className={`w-2 h-2 rounded-full shrink-0 ${
            isEnabled ? "bg-emerald-400" : "bg-eso-stone/50"
          }`}
        />
        <span className="font-semibold text-eso-light group-hover:text-eso-gold transition-colors">
          {displayName}
        </span>
        {folderBadge && (
          <span className="font-mono text-[11px] text-eso-stone">
            {folderBadge}
          </span>
        )}
        {!isEnabled && (
          <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-eso-charcoal text-eso-stone border border-eso-charcoal-light">
            Disabled
          </span>
        )}
        {version && (
          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-eso-charcoal/80 text-eso-stone border border-eso-charcoal-light">
            v{version}
          </span>
        )}
        {availableUpdate && (
          <span
            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-eso-gold"
            aria-label={`Update available: v${availableUpdate.version}`}
          >
            <ArrowUpCircle className="w-3 h-3" />
          </span>
        )}
        {count !== undefined && (
          <span className="font-mono text-[10px] text-eso-stone">
            (x{count})
          </span>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-eso-stone group-hover:text-eso-gold group-hover:translate-x-0.5 transition-all shrink-0" />
      </button>
    );
  }

  // Unmatched / Uninstalled / Unknown / Core ESOUI caller
  const reasonTooltip = isIgnoredAddonIdentifier(identifier)
    ? "Unable to match to an installed addon"
    : "Addon is not currently installed";
  const unmatchedTitle = [reasonTooltip, sourceLine, contextNote]
    .filter(Boolean)
    .join(" — ");

  if (onUnmatchedClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          if (stopPropagation) e.stopPropagation();
          onUnmatchedClick(rawLabel);
        }}
        title={unmatchedTitle}
        className={`inline-flex items-center gap-1.5 text-left text-eso-stone hover:text-eso-light transition-colors cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-eso-gold/50 ${className}`}
      >
        <span className="font-mono">{rawLabel}</span>
        {count !== undefined && (
          <span className="opacity-60 text-[10px]">(x{count})</span>
        )}
      </button>
    );
  }

  return (
    <div
      title={unmatchedTitle}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-eso-charcoal-light/40 border border-dashed border-eso-charcoal text-eso-stone font-mono cursor-default ${className}`}
    >
      <span>{rawLabel}</span>
      {count !== undefined && (
        <span className="opacity-60 text-[10px]">(x{count})</span>
      )}
    </div>
  );
}
