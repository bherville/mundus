import { characters as charModels } from "../../../wailsjs/go/models";

export type GearTypeWeightKey =
  | "light"
  | "medium"
  | "heavy"
  | "jewelry"
  | "weapon"
  | "shield"
  | "unknown";

export interface GearQualityStyle {
  quality: number;
  label: string;
  colorName: string;
  sortRank: number;
  cardClass: string;
  textClass: string;
  dotClass: string;
  badgeClass: string;
}

const QUALITY_STYLES: Record<number, GearQualityStyle> = {
  0: {
    quality: 0,
    label: "Trash",
    colorName: "Trash",
    sortRank: 0,
    cardClass: "border-stone-600 bg-stone-900/40",
    textClass: "text-stone-400",
    dotClass: "bg-stone-500",
    badgeClass: "bg-stone-800/70 text-stone-400 border-stone-600",
  },
  1: {
    quality: 1,
    label: "Normal",
    colorName: "White",
    sortRank: 1,
    cardClass: "border-eso-charcoal bg-eso-navy/60",
    textClass: "text-eso-light",
    dotClass: "bg-eso-stone",
    badgeClass: "bg-eso-charcoal/80 text-eso-stone border-eso-charcoal",
  },
  2: {
    quality: 2,
    label: "Fine",
    colorName: "Green",
    sortRank: 2,
    cardClass: "border-emerald-400/80 bg-emerald-950/20",
    textClass: "text-emerald-300",
    dotClass: "bg-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  3: {
    quality: 3,
    label: "Superior",
    colorName: "Blue",
    sortRank: 3,
    cardClass: "border-sky-400/80 bg-sky-950/20",
    textClass: "text-sky-300",
    dotClass: "bg-sky-400",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  4: {
    quality: 4,
    label: "Epic",
    colorName: "Purple",
    sortRank: 4,
    cardClass: "border-purple-400/80 bg-purple-950/20",
    textClass: "text-purple-300",
    dotClass: "bg-purple-400",
    badgeClass: "bg-purple-500/15 text-purple-300 border-purple-500/35",
  },
  5: {
    quality: 5,
    label: "Legendary",
    colorName: "Gold",
    sortRank: 5,
    cardClass: "border-amber-400/80 bg-amber-950/20",
    textClass: "text-amber-300",
    dotClass: "bg-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
};

const QUALITY_NAME_MAP: Record<string, number> = {
  trash: 0,
  normal: 1,
  white: 1,
  fine: 2,
  green: 2,
  superior: 3,
  blue: 3,
  epic: 4,
  purple: 4,
  legendary: 5,
  gold: 5,
};

/** Neutral styling for armor weight and gear type tags so they never override item quality colors. */
export const NEUTRAL_GEAR_TAG_CLASS =
  "bg-eso-charcoal/80 text-eso-light border-eso-charcoal";

/** Resolves the canonical ESO item quality code from numeric quality or quality name. */
export function resolveGearQualityCode(
  quality?: number,
  qualityName?: string,
): number {
  if (typeof quality === "number" && quality in QUALITY_STYLES) {
    return quality;
  }
  const normalizedName = (qualityName || "").trim().toLowerCase();
  if (normalizedName in QUALITY_NAME_MAP) {
    return QUALITY_NAME_MAP[normalizedName];
  }
  return 1;
}

/** Returns shared ESO quality color classes and metadata for player and companion gear. */
export function getGearQualityStyle(
  quality?: number,
  qualityName?: string,
): GearQualityStyle {
  const code = resolveGearQualityCode(quality, qualityName);
  return QUALITY_STYLES[code] || QUALITY_STYLES[1];
}

/** The standard ESO item quality tiers shown on player gear (White/Normal through Gold/Legendary). */
export const GEAR_QUALITY_LEGEND: GearQualityStyle[] = [
  QUALITY_STYLES[1],
  QUALITY_STYLES[2],
  QUALITY_STYLES[3],
  QUALITY_STYLES[4],
  QUALITY_STYLES[5],
];

/** The four companion gear quality tiers (Green/Fine, Blue/Superior, Purple/Epic, Gold/Legendary). */
export const COMPANION_QUALITY_LEGEND: GearQualityStyle[] = [
  QUALITY_STYLES[2],
  QUALITY_STYLES[3],
  QUALITY_STYLES[4],
  QUALITY_STYLES[5],
];

/** Compares two equipped items by ESO quality rank (descending by default). */
export function compareGearQuality(
  a?: charModels.EquippedItem,
  b?: charModels.EquippedItem,
  descending = true,
): number {
  const rankA = getGearQualityStyle(a?.quality, a?.quality_name).sortRank;
  const rankB = getGearQualityStyle(b?.quality, b?.quality_name).sortRank;
  return descending ? rankB - rankA : rankA - rankB;
}

/** Summarizes equipped item counts grouped by ESO quality tier. */
export function summarizeGearQualities(
  equipment?: charModels.EquippedItem[],
): Array<{ style: GearQualityStyle; count: number }> {
  const counts = new Map<number, number>();
  for (const item of equipment || []) {
    const code = resolveGearQualityCode(item.quality, item.quality_name);
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([code, count]) => ({
      style: getGearQualityStyle(code),
      count,
    }))
    .sort((a, b) => b.style.sortRank - a.style.sortRank);
}

/** Resolves normalized armor weight or equipment category for neutral tagging. */
export function resolveGearTypeWeightKey(
  item?: charModels.EquippedItem,
): GearTypeWeightKey {
  if (!item) return "unknown";
  const w = (item.weight || "").toLowerCase();
  const t = (item.item_type || "").toLowerCase();
  const s = (item.sub_type || "").toLowerCase();
  const slot = (item.slot_key || "").toLowerCase();

  if (t === "jewelry" || slot === "neck" || slot === "ring1" || slot === "ring2") {
    return "jewelry";
  }
  if (t === "shield" || s.includes("shield")) {
    return "shield";
  }
  if (w === "light" || s.includes("light")) return "light";
  if (w === "medium" || s.includes("medium")) return "medium";
  if (w === "heavy" || s.includes("heavy")) return "heavy";
  if (
    t === "weapon" ||
    slot === "main_hand" ||
    slot === "off_hand" ||
    slot === "backup_main" ||
    slot === "backup_off"
  ) {
    return "weapon";
  }
  return "unknown";
}

/** Returns a concise, neutral label for an item's armor weight or gear category. */
export function getGearTypeWeightLabel(
  item?: charModels.EquippedItem,
): string {
  const kind = resolveGearTypeWeightKey(item);
  switch (kind) {
    case "light":
      return "Light";
    case "medium":
      return "Medium";
    case "heavy":
      return "Heavy";
    case "jewelry":
      return item?.sub_type || "Jewelry";
    case "shield":
      return "Shield";
    case "weapon":
      return item?.sub_type || "Weapon";
    default:
      return item?.sub_type || item?.item_type || "Gear";
  }
}

/** Summarizes equipped item counts grouped by armor weight or gear category with neutral tags. */
export function summarizeGearTypeWeights(
  equipment?: charModels.EquippedItem[],
): Array<{ label: string; count: number; badgeClass: string }> {
  const counts: Record<
    string,
    { label: string; count: number; badgeClass: string }
  > = {};
  for (const item of equipment || []) {
    const label = getGearTypeWeightLabel(item);
    if (!counts[label]) {
      counts[label] = {
        label,
        count: 0,
        badgeClass: NEUTRAL_GEAR_TAG_CLASS,
      };
    }
    counts[label].count += 1;
  }
  return Object.values(counts).sort((a, b) => b.count - a.count);
}
