/**
 * Core ESO-Hub HTML parsing, item categorization, appearance calculation, and
 * single-vendor fetching utilities for Mundus Weekly Vendors.
 */

import {
  KNOWN_HISTORICAL_APPEARANCES,
  HistoricalAppearance,
} from "./vendorHistoryCatalog";

export { KNOWN_HISTORICAL_APPEARANCES, HistoricalAppearance };

export interface VendorItemPrice {
  amount: number;
  currency: "gold" | "alliance_points" | "tel_var" | "archival_fortunes";
}

export interface VendorItem {
  id: string;
  name: string;
  category: string;
  set_name?: string;
  slot?: string;
  bind_type?: string;
  quality?: string;
  prices: VendorItemPrice[];
  icon_url?: string;
  item_url?: string;
  notes?: string;

  // Enriched tooltip details
  description?: string;
  bonuses?: string[];
  dimensions?: string;
  source_info?: string;
  armor_type?: string;

  // Historical & Newness flags
  is_new_to_vendor?: boolean;
  total_appearances?: number;
  last_seen_at?: string;
  is_new_in_eso?: boolean;
  release_patch?: string;

  type?: string;
  currency?: "gold" | "alliance_points" | "archival_fortunes" | "tel_var";
  cost?: number;
  gold_cost?: number;
  ap_cost?: number;
  image_url?: string;
  item_link?: string;
}

export interface VendorRotation {
  vendor_id: string;
  rotation_id: string;
  start_time: string;
  end_time: string;
  items: VendorItem[];
  source_url?: string;
  updated_at?: string;
}

export interface VendorItemDetails {
  item_url: string;
  name: string;
  quality?: string;
  bind_type?: string;
  category?: string;
  set_name?: string;
  slot?: string;
  armor_type?: string;
  description?: string;
  bonuses?: string[];
  dimensions?: string;
  source_info?: string;
  icon_url?: string;
  is_new_in_eso?: boolean;
  release_patch?: string;
  updated_at: string;
}

export interface VendorURLConfigEntry {
  url: string;
  titlePrefix: string;
  titleAliases?: string[];
  schedule: "weekend" | "tuesday";
}

export const VENDOR_URL_CONFIG: Record<string, VendorURLConfigEntry> = {
  golden_vendor: {
    url: "https://eso-hub.com/en/golden-vendor",
    titlePrefix: "Golden Vendor",
    schedule: "weekend",
  },
  golden_assistant: {
    url: "https://eso-hub.com/en/vendors/dalvin-lindres",
    titlePrefix: "The Golden's Assistant",
    titleAliases: ["Dalvin Lindres"],
    schedule: "weekend",
  },
  luxury_furnisher: {
    url: "https://eso-hub.com/en/luxury-furnisher",
    titlePrefix: "Luxury Vendor",
    titleAliases: ["Luxury Furnisher"],
    schedule: "weekend",
  },
  filer_ool: {
    url: "https://eso-hub.com/en/merchant-ool",
    titlePrefix: "Infinite Archive Vendor",
    titleAliases: ["Filer Ool"],
    schedule: "tuesday",
  },
  infinite_archive: {
    url: "https://eso-hub.com/en/merchant-ool",
    titlePrefix: "Infinite Archive Vendor",
    titleAliases: ["Filer Ool"],
    schedule: "tuesday",
  },
  tel_var_merchant: {
    url: "https://eso-hub.com/en/weekly-ic-tel-var-merchant",
    titlePrefix: "Tel Var Weekly Merchant",
    titleAliases: [
      "Weekly IC Tel Var Merchant",
      "IC Tel Var Weekly Merchant",
      "Imperial City Tel Var Merchant",
      "Tel Var Equipment Merchant",
      "Tel Var Merchant",
    ],
    schedule: "tuesday",
  },
  script_vendor: {
    url: "https://eso-hub.com/en/scholarium-vendor",
    titlePrefix: "Scholarium Vendor",
    titleAliases: [
      "Scholarium Script Merchant",
      "Chronicler Firandil",
      "Scribing Vendor",
    ],
    schedule: "tuesday",
  },
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Decode common HTML entities.
 */
export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();
}

/**
 * Detect ESO item quality from ESO-Hub text color style.
 */
export function detectQualityFromColor(colorStr: string): string {
  const c = colorStr.toUpperCase();
  if (
    c.includes("E4C129") ||
    c.includes("E6CA53") ||
    c.includes("GOLD") ||
    c.includes("YELLOW")
  ) {
    return "Legendary";
  }
  if (c.includes("9C2EF0") || c.includes("A020F0") || c.includes("PURPLE")) {
    return "Epic";
  }
  if (c.includes("378BF2") || c.includes("3B82F6") || c.includes("BLUE")) {
    return "Superior";
  }
  if (c.includes("2BBD0D") || c.includes("2DC50E") || c.includes("GREEN")) {
    return "Fine";
  }
  return "Legendary";
}

export interface CategorizeItemContext {
  slot?: string;
  armorType?: string;
  sectionHeading?: string;
  itemUrl?: string;
  notes?: string;
  prices?: VendorItemPrice[];
}

export interface CategorizedItemResult {
  category: string;
  type: string;
  bind_type: string;
  slot?: string;
}

const GOLDEN_HEAD_NAME_TOKENS = [
  "helm",
  "helms",
  "helmet",
  "helmets",
  "head",
  "mask",
  "masks",
  "hat",
  "hats",
  "guise",
  "guises",
  "visage",
  "visages",
  "cowl",
  "cowls",
  "hood",
  "hoods",
  "coif",
  "coifs",
  "cap",
  "caps",
  "crown",
  "crowns",
  "casque",
  "casques",
  "crest",
  "diadem",
  "circlet",
] as const;

const GOLDEN_HEAD_URL_TOKENS = [
  "helm",
  "helmet",
  "head",
  "monster_helm",
  "monster-helm",
  "mask",
  "hat",
  "guise",
  "visage",
  "cowl",
  "hood",
  "coif",
  "casque",
] as const;

const GOLDEN_SHOULDER_TOKENS = [
  "shoulder",
  "shoulders",
  "epaulet",
  "epaulets",
  "epaulette",
  "epaulettes",
  "armcop",
  "armcops",
  "arm cop",
  "arm cops",
  "arm-cop",
  "arm-cops",
  "pauldron",
  "pauldrons",
  "spaulder",
  "spaulders",
  "mantle",
  "mantles",
] as const;

const GOLDEN_RING_TOKENS = ["ring", "rings"] as const;

const GOLDEN_NECK_TOKENS = [
  "neck",
  "necklace",
  "necklaces",
  "pendant",
  "pendants",
  "amulet",
  "amulets",
  "choker",
  "torc",
  "medallion",
] as const;

function hasTokenMatch(
  text: string | undefined,
  tokens: readonly string[],
): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return tokens.some((token) => {
    const escaped = escapeRegExp(token.toLowerCase()).replace(/\\ /g, "\\s+");
    const pattern = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    return pattern.test(lower);
  });
}

function classifyGoldenSlot(
  value: string | undefined,
): CategorizedItemResult | null {
  if (!value) return null;
  if (hasTokenMatch(value, GOLDEN_HEAD_NAME_TOKENS)) {
    return {
      category: "helm",
      type: "Monster Helm",
      bind_type: "Bind on Pickup",
      slot: "Head",
    };
  }
  if (hasTokenMatch(value, GOLDEN_SHOULDER_TOKENS)) {
    return {
      category: "shoulders",
      type: "Monster Shoulders",
      bind_type: "Bind on Pickup",
      slot: "Shoulders",
    };
  }
  if (hasTokenMatch(value, GOLDEN_RING_TOKENS)) {
    return {
      category: "ring",
      type: "Ring",
      bind_type: "Bind on Equip",
      slot: "Ring",
    };
  }
  if (hasTokenMatch(value, GOLDEN_NECK_TOKENS)) {
    return {
      category: "necklace",
      type: "Necklace",
      bind_type: "Bind on Equip",
      slot: "Necklace",
    };
  }
  return null;
}

/**
 * Categorize items dynamically based on vendor, name, image, and optional HTML/detail metadata.
 */
export function categorizeItem(
  vendorId: string,
  name: string,
  imageUrl: string,
  context?: CategorizeItemContext,
): CategorizedItemResult {
  const lowerName = name.toLowerCase();
  const lowerImg = imageUrl.toLowerCase();

  if (vendorId === "golden_vendor" || vendorId === "golden_assistant") {
    // 1. Explicit slot metadata from structured HTML or enriched item details
    const explicitSlotMatch = classifyGoldenSlot(context?.slot);
    if (explicitSlotMatch) {
      return explicitSlotMatch;
    }

    // 2. Boundary-safe matching on item name, icon URL, item URL, and notes
    const isRing =
      hasTokenMatch(imageUrl, GOLDEN_RING_TOKENS) ||
      hasTokenMatch(name, GOLDEN_RING_TOKENS) ||
      hasTokenMatch(context?.itemUrl, GOLDEN_RING_TOKENS);
    if (isRing) {
      return {
        category: "ring",
        type: "Ring",
        bind_type: "Bind on Equip",
        slot: "Ring",
      };
    }

    const isNecklace =
      hasTokenMatch(imageUrl, GOLDEN_NECK_TOKENS) ||
      hasTokenMatch(name, GOLDEN_NECK_TOKENS) ||
      hasTokenMatch(context?.itemUrl, GOLDEN_NECK_TOKENS);
    if (isNecklace) {
      return {
        category: "necklace",
        type: "Necklace",
        bind_type: "Bind on Equip",
        slot: "Necklace",
      };
    }

    const isShoulder =
      hasTokenMatch(imageUrl, GOLDEN_SHOULDER_TOKENS) ||
      hasTokenMatch(name, GOLDEN_SHOULDER_TOKENS) ||
      hasTokenMatch(context?.itemUrl, GOLDEN_SHOULDER_TOKENS) ||
      hasTokenMatch(context?.notes, GOLDEN_SHOULDER_TOKENS);
    if (isShoulder) {
      return {
        category: "shoulders",
        type: "Monster Shoulders",
        bind_type: "Bind on Pickup",
        slot: "Shoulders",
      };
    }

    const isHelm =
      hasTokenMatch(imageUrl, GOLDEN_HEAD_URL_TOKENS) ||
      hasTokenMatch(name, GOLDEN_HEAD_NAME_TOKENS) ||
      hasTokenMatch(context?.itemUrl, GOLDEN_HEAD_URL_TOKENS) ||
      hasTokenMatch(context?.notes, GOLDEN_HEAD_NAME_TOKENS);
    if (isHelm) {
      return {
        category: "helm",
        type: "Monster Helm",
        bind_type: "Bind on Pickup",
        slot: "Head",
      };
    }

    // 3. Section heading or armor-type fallback (armor_type only applies to armor, never jewelry)
    const headingMatch = classifyGoldenSlot(context?.sectionHeading);
    if (headingMatch) {
      return headingMatch;
    }

    if (
      context?.armorType &&
      hasTokenMatch(context.armorType, ["light", "medium", "heavy"])
    ) {
      return {
        category: "helm",
        type: "Monster Helm",
        bind_type: "Bind on Pickup",
        slot: "Head",
      };
    }

    // 4. Undaunted monster-set icon prefix (e.g. gear_undauntedminotaur_a.png)
    // or Golden Vendor monster-armor pricing (100,000 Gold / 200,000 AP)
    const hasMonsterPricing = Boolean(
      context?.prices?.some(
        (p) =>
          (p.currency === "gold" && p.amount === 100000) ||
          (p.currency === "alliance_points" && p.amount === 200000),
      ),
    );
    if (lowerImg.includes("undaunted") || hasMonsterPricing) {
      return {
        category: "helm",
        type: "Monster Helm",
        bind_type: "Bind on Pickup",
        slot: "Head",
      };
    }

    return {
      category: "jewelry",
      type: "Jewelry",
      bind_type: "Bind on Equip",
      slot: "Jewelry",
    };
  }

  if (vendorId === "luxury_furnisher") {
    return {
      category: "furniture",
      type: "Housing Furnishing",
      bind_type: "Bind on Equip",
    };
  }

  if (vendorId === "filer_ool" || vendorId === "infinite_archive") {
    if (lowerName.includes("script")) {
      return {
        category: "script",
        type: "Scribing Script",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("map") || lowerName.includes("clue")) {
      return {
        category: "clue",
        type: "Map / Clue",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("fragment") || lowerName.includes("lead")) {
      return {
        category: "fragment",
        type: "Fragment / Lead",
        bind_type: "Bind on Pickup",
      };
    }
    if (
      lowerName.includes("tome") ||
      lowerName.includes("furnishing") ||
      lowerName.includes("tapestry")
    ) {
      return {
        category: "furniture",
        type: "Housing Furnishing",
        bind_type: "Bind on Equip",
      };
    }
    return {
      category: "archival",
      type: "Archival Item",
      bind_type: "Bind on Pickup",
    };
  }

  if (vendorId === "tel_var_merchant") {
    if (lowerName.includes("lead") || lowerName.includes("fragment")) {
      return {
        category: "fragment",
        type: "Fragment / Lead",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("script")) {
      return {
        category: "script",
        type: "Scribing Script",
        bind_type: "Bind on Pickup",
      };
    }
    if (
      lowerName.includes("map") ||
      lowerName.includes("essay") ||
      lowerName.includes("clue")
    ) {
      return {
        category: "clue",
        type: "Map / Essay",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerImg.includes("ring") || lowerName.includes("ring")) {
      return { category: "ring", type: "Ring", bind_type: "Bind on Equip" };
    }
    if (
      lowerImg.includes("neck") ||
      lowerName.includes("necklace") ||
      lowerName.includes("pendant")
    ) {
      return {
        category: "necklace",
        type: "Necklace",
        bind_type: "Bind on Equip",
      };
    }
    if (
      lowerName.includes("lockbox") ||
      lowerName.includes("coffer") ||
      lowerName.includes("box")
    ) {
      return {
        category: "lockbox",
        type: "Set Lockbox",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("style") || lowerName.includes("motif")) {
      return {
        category: "style",
        type: "Style Page",
        bind_type: "Bind on Pickup",
      };
    }
    return {
      category: "tel_var",
      type: "Tel Var Wares",
      bind_type: "Bind on Pickup",
    };
  }

  if (vendorId === "script_vendor") {
    if (lowerName.includes("grimoire")) {
      return {
        category: "grimoire",
        type: "Grimoire",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("focus")) {
      return {
        category: "script",
        type: "Focus Script",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("signature")) {
      return {
        category: "script",
        type: "Signature Script",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("affix")) {
      return {
        category: "script",
        type: "Affix Script",
        bind_type: "Bind on Pickup",
      };
    }
    if (lowerName.includes("script")) {
      return {
        category: "script",
        type: "Scribing Script",
        bind_type: "Bind on Pickup",
      };
    }
    return {
      category: "scribing",
      type: "Scribing Item",
      bind_type: "Bind on Pickup",
    };
  }

  return {
    category: "miscellaneous",
    type: "Miscellaneous",
    bind_type: "Bind on Pickup",
  };
}

function computeIsoWeekId(date: Date): string {
  const d = new Date(date.getTime());
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${weekNum.toString().padStart(2, "0")}`;
}

/**
 * Computes the ISO week identifier and UTC weekend window (Saturday 00:00Z -> Monday 12:00Z)
 * for the active or most recent weekend cycle containing `now`.
 */
export function getWeekendRotationWindow(now: Date = new Date()): {
  rotationId: string;
  startTime: string;
  endTime: string;
} {
  const daysSinceSaturday = (now.getUTCDay() - 6 + 7) % 7;
  const saturday = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceSaturday,
    ),
  );
  const mondayEnd = new Date(
    saturday.getTime() + 2 * 86_400_000 + 12 * 3_600_000,
  );

  return {
    rotationId: computeIsoWeekId(saturday),
    startTime: saturday.toISOString().replace(".000Z", "Z"),
    endTime: mondayEnd.toISOString().replace(".000Z", "Z"),
  };
}

/**
 * Computes the ISO week identifier and UTC Tuesday window (Tuesday 10:00Z -> next Tuesday 10:00Z)
 * for Tuesday-resetting vendors containing `now`.
 */
export function getTuesdayRotationWindow(now: Date = new Date()): {
  rotationId: string;
  startTime: string;
  endTime: string;
} {
  let daysSinceTuesday = (now.getUTCDay() - 2 + 7) % 7;
  const candidateStart = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceTuesday,
      10,
      0,
      0,
    ),
  );
  if (daysSinceTuesday === 0 && now.getTime() < candidateStart.getTime()) {
    candidateStart.setUTCDate(candidateStart.getUTCDate() - 7);
  }
  const nextTuesday = new Date(candidateStart.getTime() + 7 * 86_400_000);

  return {
    rotationId: computeIsoWeekId(candidateStart),
    startTime: candidateStart.toISOString().replace(".000Z", "Z"),
    endTime: nextTuesday.toISOString().replace(".000Z", "Z"),
  };
}

/**
 * Extracts VendorItem entries from an HTML section containing ESO-Hub item cards.
 */
function parseSectionItems(
  sectionHtml: string,
  canonicalId: string,
): VendorItem[] {
  const cardChunks = sectionHtml.split(
    /class="[^"]*flex items-center gap-4 p-4 bg-\[#101010\]/,
  );
  const items: VendorItem[] = [];
  let activeSectionHeading: string | undefined;

  for (let c = 1; c < cardChunks.length; c++) {
    const precedingChunk = cardChunks[c - 1];
    const headingMatches = [
      ...precedingChunk.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/gi),
    ];
    if (headingMatches.length > 0) {
      const rawHeading = headingMatches[headingMatches.length - 1][1]
        .replace(/<[^>]+>/g, " ")
        .trim();
      if (rawHeading) {
        activeSectionHeading = decodeHtmlEntities(rawHeading);
      }
    }

    const card = cardChunks[c];

    // Extract item name
    const titleMatch = card.match(/title="([^"]+)"/);
    if (!titleMatch) continue;
    const rawName = decodeHtmlEntities(titleMatch[1]);
    if (!rawName) continue;

    // Extract item link
    const linkMatch = card.match(/href="([^"]+)"/);
    let itemLink = linkMatch ? linkMatch[1] : "";
    if (itemLink && !itemLink.startsWith("http")) {
      itemLink = `https://eso-hub.com${itemLink}`;
    }

    // Extract image URL
    const imgMatch = card.match(/src="([^"]+)"/);
    let imageUrl = imgMatch ? imgMatch[1] : "";
    if (imageUrl && !imageUrl.startsWith("http")) {
      imageUrl = `https://eso-hub.com${imageUrl}`;
    }

    // Extract quality from style color
    const colorMatch = card.match(/style="color:\s*([^"]+)"/);
    const quality = colorMatch
      ? detectQualityFromColor(colorMatch[1])
      : "Legendary";

    // Extract costs (Gold, AP / Alliance points, Archival Fortunes, Tel Var)
    const goldMatch = card.match(/([\d,]+)\s*Gold\b/i);
    const apMatch = card.match(/([\d,]+)\s*(?:AP|Alliance\s*points)\b/i);
    const afMatch = card.match(/([\d,]+)\s*Archival\s*Fortunes\b/i);
    const tvMatch = card.match(/([\d,]+)\s*Tel\s*Var(?:\s*Stones)?\b/i);

    const goldCost = goldMatch
      ? parseInt(goldMatch[1].replace(/,/g, ""), 10)
      : undefined;
    const apCost = apMatch
      ? parseInt(apMatch[1].replace(/,/g, ""), 10)
      : undefined;
    const afCost = afMatch
      ? parseInt(afMatch[1].replace(/,/g, ""), 10)
      : undefined;
    const tvCost = tvMatch
      ? parseInt(tvMatch[1].replace(/,/g, ""), 10)
      : undefined;

    let currency: "gold" | "alliance_points" | "archival_fortunes" | "tel_var" =
      "gold";
    let cost = 0;

    if (tvCost !== undefined) {
      currency = "tel_var";
      cost = tvCost;
    } else if (afCost !== undefined) {
      currency = "archival_fortunes";
      cost = afCost;
    } else if (goldCost !== undefined) {
      currency = "gold";
      cost = goldCost;
    } else if (apCost !== undefined) {
      currency = "alliance_points";
      cost = apCost;
    }

    const prices: VendorItemPrice[] = [];
    if (goldCost !== undefined) {
      prices.push({ amount: goldCost, currency: "gold" });
    }
    if (apCost !== undefined) {
      prices.push({ amount: apCost, currency: "alliance_points" });
    }
    if (afCost !== undefined) {
      prices.push({ amount: afCost, currency: "archival_fortunes" });
    }
    if (tvCost !== undefined) {
      prices.push({ amount: tvCost, currency: "tel_var" });
    }
    if (prices.length === 0 && cost > 0) {
      prices.push({ amount: cost, currency });
    }

    const cardSlotMatch =
      card.match(/data-slot="([^"]+)"/i) ||
      card.match(/(?:Slot|Type)\s*:\s*([^<\n]+)/i);
    const cardArmorMatch =
      card.match(/data-armor-type="([^"]+)"/i) ||
      card.match(/Armor\s*Type\s*:\s*(Light|Medium|Heavy)/i);
    const imgAltMatch = card.match(/alt="([^"]+)"/i);

    const categorized = categorizeItem(canonicalId, rawName, imageUrl, {
      slot: cardSlotMatch
        ? decodeHtmlEntities(cardSlotMatch[1].trim())
        : undefined,
      armorType: cardArmorMatch ? cardArmorMatch[1].trim() : undefined,
      sectionHeading: activeSectionHeading,
      itemUrl: itemLink,
      notes: imgAltMatch
        ? decodeHtmlEntities(imgAltMatch[1].trim())
        : undefined,
      prices,
    });
    const { category, type, bind_type } = categorized;

    const slug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const itemId = `${slug}-${items.length}`;

    items.push({
      id: itemId,
      name: rawName,
      category,
      set_name: rawName,
      slot: categorized.slot || type,
      bind_type,
      quality,
      prices,
      icon_url: imageUrl,
      item_url: itemLink,
      type,
      currency,
      cost,
      gold_cost: goldCost,
      ap_cost: apCost,
      image_url: imageUrl,
      item_link: itemLink,
    });
  }

  return items;
}

/**
 * Parses all weekly vendor sections found within the HTML document.
 */
export function parseVendorPageHtml(
  html: string,
  vendorId: string,
  sourceUrl: string,
): VendorRotation[] {
  const canonicalId = vendorId === "infinite_archive" ? "filer_ool" : vendorId;
  const config = VENDOR_URL_CONFIG[vendorId] || VENDOR_URL_CONFIG[canonicalId];
  const titleCandidates = config
    ? [config.titlePrefix, ...(config.titleAliases || [])]
    : ["Vendor"];
  const titleAlternation = titleCandidates.map(escapeRegExp).join("|");

  const weekHeaderRegex = new RegExp(
    `(?:${titleAlternation})\\s*-\\s*Week\\s+(\\d+),\\s*(\\d{4})`,
    "gi",
  );

  const headerMatches = [...html.matchAll(weekHeaderRegex)];
  if (headerMatches.length === 0) {
    // Pages like Dalvin Lindres (or single-section vendor pages) display <section id="items-"> without week headers
    const sectionMatch = html.match(
      /<section\b[^>]*id=["']items-["'][^>]*>([\s\S]*?)<\/section>/i,
    );
    const hasItemsSection = Boolean(sectionMatch);
    if (canonicalId === "golden_assistant" || hasItemsSection) {
      const sectionHtml = sectionMatch ? sectionMatch[1] : html;
      const items = parseSectionItems(sectionHtml, canonicalId);
      if (items.length === 0) {
        return [];
      }

      const schedule = config?.schedule || "weekend";
      const windowInfo =
        schedule === "tuesday"
          ? getTuesdayRotationWindow()
          : getWeekendRotationWindow();

      const dateMatch = html.match(
        /(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})/,
      );
      const startTime = dateMatch
        ? `${dateMatch[1]}T00:00:00Z`
        : windowInfo.startTime;
      const endTime = dateMatch
        ? `${dateMatch[2]}T23:59:59Z`
        : windowInfo.endTime;

      return [
        {
          vendor_id: canonicalId,
          rotation_id: windowInfo.rotationId,
          start_time: startTime,
          end_time: endTime,
          items,
          source_url: sourceUrl,
          updated_at: new Date().toISOString(),
        },
      ];
    }
    return [];
  }

  const rotations: VendorRotation[] = [];

  for (let i = 0; i < headerMatches.length; i++) {
    const match = headerMatches[i];
    const weekNum = parseInt(match[1], 10);
    const year = parseInt(match[2], 10);
    const rotationId = `${year}-W${weekNum.toString().padStart(2, "0")}`;

    const startIndex = match.index ?? 0;
    const nextIndex =
      i + 1 < headerMatches.length
        ? (headerMatches[i + 1].index ?? html.length)
        : html.length;

    const sectionHtml = html.substring(startIndex, nextIndex);

    const isWeekendVendor =
      canonicalId === "golden_vendor" ||
      canonicalId === "golden_assistant" ||
      canonicalId === "luxury_furnisher";

    // Extract date range (e.g., 2026-11-14 - 2026-11-16)
    const dateMatch = sectionHtml.match(
      /(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})/,
    );
    let startTime: string;
    let endTime: string;

    if (dateMatch) {
      if (isWeekendVendor) {
        const parsedStart = new Date(`${dateMatch[1]}T00:00:00Z`);
        if (parsedStart.getUTCDay() === 5) {
          parsedStart.setUTCDate(parsedStart.getUTCDate() + 1);
        }
        startTime = parsedStart.toISOString().replace(".000Z", "Z");
        endTime = `${dateMatch[2]}T12:00:00Z`;
      } else {
        startTime = `${dateMatch[1]}T00:00:00Z`;
        endTime = `${dateMatch[2]}T23:59:59Z`;
      }
    } else {
      const approxDate = new Date(Date.UTC(year, 0, 1 + (weekNum - 1) * 7));
      startTime = approxDate.toISOString();
      const endApprox = new Date(approxDate.getTime() + 3 * 86_400_000);
      endTime = endApprox.toISOString();
    }

    const items = parseSectionItems(sectionHtml, canonicalId);

    if (items.length > 0) {
      rotations.push({
        vendor_id: canonicalId,
        rotation_id: rotationId,
        start_time: startTime,
        end_time: endTime,
        items,
        source_url: sourceUrl,
        updated_at: new Date().toISOString(),
      });
    }
  }

  return rotations;
}

/**
 * Parses ESO-Hub item / set / furnishing / script pages for rich tooltip details.
 */
export function parseItemTooltipHtml(
  html: string,
  itemUrl: string,
): VendorItemDetails {
  const titleMatch =
    html.match(/<h1[^>]*>([^<]+)<\/h1>/i) || html.match(/<title>([^<|]+)/i);
  const name = titleMatch
    ? decodeHtmlEntities(titleMatch[1].trim())
    : "Item Details";

  const qualityMatch = html.match(
    /Quality<\/strong>:\s*<span[^>]*style="color:\s*([^"]+)"[^>]*>([^<]+)<\/span>/i,
  );
  let quality = qualityMatch ? qualityMatch[2].trim() : "";
  if (!quality) {
    const headerColor = html.match(
      /class="[^"]*text-xl[^"]*"[^>]*style="color:\s*([^"]+)"/i,
    );
    if (headerColor) {
      quality = detectQualityFromColor(headerColor[1]);
    }
  }
  if (!quality) {
    quality = "Legendary";
  }

  const metaDescMatch =
    html.match(/<meta\s+name="description"\s+content="([^"]+)"/i) ||
    html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i);
  let description = metaDescMatch
    ? decodeHtmlEntities(metaDescMatch[1].trim())
    : "";

  const bonuses: string[] = [];
  const bonusMatches = [
    ...html.matchAll(
      /&lt;strong class=&quot;text-white&quot;&gt;\((\d+ items?)\)&lt;\/strong&gt;\s*([^&<]+)/gi,
    ),
  ];
  if (bonusMatches.length > 0) {
    for (const m of bonusMatches) {
      const bonusText = decodeHtmlEntities(`(${m[1]}) ${m[2].trim()}`);
      bonuses.push(bonusText);
    }
  } else {
    const directMatches = [
      ...html.matchAll(
        /<strong class="text-white">\((\d+ items?)\)<\/strong>\s*([^<]+)/gi,
      ),
    ];
    for (const m of directMatches) {
      bonuses.push(decodeHtmlEntities(`(${m[1]}) ${m[2].trim()}`));
    }
  }

  const dimMatch = html.match(/Dimensions:\s*([^<]+)/i);
  const dimensions = dimMatch ? dimMatch[1].trim() : undefined;

  let sourceInfo = "";
  const dlcMatch = html.match(/It is part of the ([^<.]+DLC[^<.]*)\./i);
  if (dlcMatch) {
    sourceInfo = dlcMatch[1].trim();
  }

  const tooltipDesc = html.match(
    /Tooltips by ESO-Hub\.com<\/span>\s*<div><div[^>]*>.*?<div class="my-1\.5">([^<]+)<\/div>/s,
  );
  if (tooltipDesc) {
    description = decodeHtmlEntities(tooltipDesc[1].trim());
  }

  let releasePatch: string | undefined;
  const patchMatch =
    html.match(
      /(?:Introduced with|Introduced in|Added in|Part of(?: the)?)\s+(Update\s+\d+|[A-Za-z\s]+(?:Chapter|DLC))/i,
    ) ||
    html.match(
      /class="[^"]*(?:badge|patch|update)[^"]*"[^>]*>(Update\s+\d+)/i,
    ) ||
    html.match(/\b(Update\s+\d+)\b/i);
  if (patchMatch) {
    releasePatch = patchMatch[1].trim();
  }

  const isNewInEso = Boolean(
    (releasePatch &&
      (/Update\s+(?:4[2-9]|[5-9]\d)/i.test(releasePatch) ||
        /Gold Road|Feast of Shadows/i.test(releasePatch))) ||
    (sourceInfo &&
      (/Update\s+(?:4[2-9]|[5-9]\d)/i.test(sourceInfo) ||
        /Gold Road|Feast of Shadows/i.test(sourceInfo))),
  );

  const iconMatch = html.match(/src="(\/storage\/icons\/[^"]+)"/);
  let iconUrl = iconMatch ? iconMatch[1] : undefined;
  if (iconUrl && !iconUrl.startsWith("http")) {
    iconUrl = `https://eso-hub.com${iconUrl}`;
  }

  const slotMatch =
    html.match(/Slot<\/strong>:\s*([^<\n]+)/i) ||
    html.match(/<span[^>]*class="[^"]*slot[^"]*"[^>]*>([^<]+)<\/span>/i);
  const extractedSlot = slotMatch
    ? decodeHtmlEntities(slotMatch[1].trim())
    : undefined;

  const armorMatch =
    html.match(/Armor\s*Type<\/strong>:\s*(Light|Medium|Heavy)/i) ||
    html.match(/\b(Light|Medium|Heavy)\s+Armor\b/i);
  const armorType = armorMatch ? armorMatch[1].trim() : undefined;

  const bindMatch = html.match(/\b(Bind on Pickup|Bind on Equip)\b/i);
  const extractedBindType = bindMatch
    ? bindMatch[1].toLowerCase().includes("pickup")
      ? "Bind on Pickup"
      : "Bind on Equip"
    : undefined;

  const inferred = categorizeItem("golden_vendor", name, iconUrl || "", {
    slot: extractedSlot,
    armorType,
    itemUrl,
    notes: description,
  });
  const hasSpecificGoldenMatch =
    inferred.category !== "jewelry" || Boolean(extractedSlot || armorType);

  return {
    item_url: itemUrl,
    name,
    quality,
    bind_type:
      extractedBindType ||
      (hasSpecificGoldenMatch ? inferred.bind_type : undefined),
    category: hasSpecificGoldenMatch ? inferred.category : undefined,
    slot: extractedSlot || (hasSpecificGoldenMatch ? inferred.slot : undefined),
    armor_type: armorType,
    description,
    bonuses: bonuses.length > 0 ? bonuses : undefined,
    dimensions,
    source_info: sourceInfo || undefined,
    icon_url: iconUrl,
    release_patch: releasePatch,
    is_new_in_eso: isNewInEso || undefined,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Reconciles a scraped VendorItem with enriched VendorItemDetails so
 * previously ambiguous or fallback items (e.g. jewelry fallback) are
 * corrected when slot, armor type, name, or icon details arrive.
 */
export function reconcileVendorItemWithDetails(
  item: VendorItem,
  details: Partial<VendorItemDetails>,
  vendorId: string = "golden_vendor",
): VendorItem {
  const effectiveName = details.name || item.name;
  const effectiveIcon =
    details.icon_url || item.icon_url || item.image_url || "";
  const effectiveSlot =
    details.slot || (item.slot !== "Jewelry" ? item.slot : undefined);
  const effectiveArmorType = details.armor_type || item.armor_type;

  const recategorized = categorizeItem(vendorId, effectiveName, effectiveIcon, {
    slot: effectiveSlot,
    armorType: effectiveArmorType,
    itemUrl: details.item_url || item.item_url,
    notes: details.description || item.notes,
    prices: item.prices,
  });

  const shouldOverrideCategory =
    item.category === "jewelry" ||
    item.category === "miscellaneous" ||
    recategorized.category === "helm" ||
    recategorized.category === "shoulders";

  return {
    ...item,
    category: shouldOverrideCategory ? recategorized.category : item.category,
    type: shouldOverrideCategory ? recategorized.type : item.type,
    slot:
      details.slot ||
      (shouldOverrideCategory
        ? recategorized.slot || recategorized.type
        : item.slot),
    bind_type:
      details.bind_type ||
      (shouldOverrideCategory ? recategorized.bind_type : item.bind_type),
    armor_type: effectiveArmorType || item.armor_type,
    quality: details.quality || item.quality,
    description: details.description || item.description,
    bonuses: details.bonuses || item.bonuses,
    dimensions: details.dimensions || item.dimensions,
    source_info: details.source_info || item.source_info,
    icon_url: details.icon_url || item.icon_url,
    release_patch: details.release_patch || item.release_patch,
    is_new_in_eso: details.is_new_in_eso ?? item.is_new_in_eso,
  };
}

/**
 * Compute debut and appearance counts across rotations ordered chronologically.
 */
export function computeRotationAppearances(
  rotationsAsc: VendorRotation[],
  seedCatalog: Record<
    string,
    Record<string, HistoricalAppearance>
  > = KNOWN_HISTORICAL_APPEARANCES,
): VendorRotation[] {
  const tracker = new Map<
    string,
    Map<string, { count: number; lastSeenAt: string }>
  >();

  if (seedCatalog) {
    for (const [vendorId, items] of Object.entries(seedCatalog)) {
      const vMap = new Map<string, { count: number; lastSeenAt: string }>();
      for (const [key, val] of Object.entries(items)) {
        vMap.set(key.trim().toLowerCase(), { ...val });
      }
      tracker.set(vendorId, vMap);
    }
  }

  return rotationsAsc.map((rot) => {
    let vendorTracker = tracker.get(rot.vendor_id);
    if (!vendorTracker) {
      vendorTracker = new Map();
      tracker.set(rot.vendor_id, vendorTracker);
    }

    const annotatedItems = rot.items.map((item) => {
      const normName = item.name.trim().toLowerCase();
      const normBase = normName.replace(/\s*\([^)]+\)$/, "").trim();
      const normSet = item.set_name ? item.set_name.trim().toLowerCase() : "";
      const stripThe = (s: string) => s.replace(/^the\s+/, "").trim();

      const existing =
        vendorTracker!.get(normName) ||
        vendorTracker!.get(normBase) ||
        vendorTracker!.get(stripThe(normName)) ||
        vendorTracker!.get(stripThe(normBase)) ||
        (normSet ? vendorTracker!.get(normSet) : undefined) ||
        (normSet ? vendorTracker!.get(stripThe(normSet)) : undefined);

      if (!existing) {
        vendorTracker!.set(normName, { count: 1, lastSeenAt: rot.start_time });
        return {
          ...item,
          is_new_to_vendor: true,
          total_appearances: 1,
        };
      } else {
        const lastSeen = existing.lastSeenAt;
        const total = existing.count + 1;
        vendorTracker!.set(normName, {
          count: total,
          lastSeenAt: rot.start_time,
        });
        return {
          ...item,
          is_new_to_vendor: false,
          total_appearances: total,
          last_seen_at: lastSeen,
        };
      }
    });

    return {
      ...rot,
      items: annotatedItems,
    };
  });
}

/**
 * Fetches and parses a single vendor's current and historical rotations.
 */
export async function fetchAndParseVendor(
  vendorId: string,
  fetchFn: typeof fetch = fetch,
  overrideUrl?: string,
): Promise<VendorRotation[]> {
  const config = VENDOR_URL_CONFIG[vendorId];
  if (!config && !overrideUrl) {
    throw new Error(`Unknown vendor ID: ${vendorId}`);
  }
  const targetUrl = overrideUrl || config!.url;

  const res = await fetchFn(targetUrl, {
    headers: {
      "User-Agent":
        "MundusWeeklyTracker/1.0 (+https://gitlab.com/bherville/apps/mundus)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch ${targetUrl}: HTTP ${res.status} ${res.statusText}`,
    );
  }

  const html = await res.text();
  return parseVendorPageHtml(html, vendorId, targetUrl);
}

/**
 * Fetches and caches item tooltip details from ESO-Hub.
 */
export async function fetchAndCacheItemDetails(
  itemUrl: string,
  db: any,
  fetchFn: typeof fetch = fetch,
): Promise<VendorItemDetails> {
  if (db) {
    try {
      const row = await db
        .prepare("SELECT * FROM vendor_item_details WHERE item_url = ?")
        .bind(itemUrl)
        .first();
      if (row) {
        let bonuses = undefined;
        try {
          if (row.bonuses_json) bonuses = JSON.parse(row.bonuses_json);
        } catch {}
        return {
          item_url: row.item_url,
          name: row.name,
          quality: row.quality,
          bind_type: row.bind_type,
          category: row.category,
          set_name: row.set_name,
          slot: row.slot,
          armor_type: row.armor_type,
          description: row.description,
          bonuses,
          dimensions: row.dimensions,
          source_info: row.source_info,
          icon_url: row.icon_url,
          updated_at: row.updated_at,
        };
      }
    } catch {}
  }

  const res = await fetchFn(itemUrl, {
    headers: {
      "User-Agent":
        "MundusWeeklyTracker/1.0 (+https://gitlab.com/bherville/apps/mundus)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch item page ${itemUrl}: HTTP ${res.status}`);
  }

  const html = await res.text();
  const details = parseItemTooltipHtml(html, itemUrl);

  if (db) {
    try {
      await db
        .prepare(
          `INSERT INTO vendor_item_details (
            item_url, name, quality, bind_type, category, set_name, slot, armor_type,
            description, bonuses_json, dimensions, source_info, icon_url, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(item_url) DO UPDATE SET
            quality = excluded.quality,
            bind_type = COALESCE(NULLIF(excluded.bind_type, ''), vendor_item_details.bind_type),
            category = COALESCE(NULLIF(excluded.category, ''), vendor_item_details.category),
            set_name = COALESCE(NULLIF(excluded.set_name, ''), vendor_item_details.set_name),
            slot = COALESCE(NULLIF(excluded.slot, ''), vendor_item_details.slot),
            armor_type = COALESCE(NULLIF(excluded.armor_type, ''), vendor_item_details.armor_type),
            description = excluded.description,
            bonuses_json = excluded.bonuses_json,
            dimensions = excluded.dimensions,
            source_info = excluded.source_info,
            icon_url = excluded.icon_url,
            updated_at = excluded.updated_at`,
        )
        .bind(
          details.item_url,
          details.name,
          details.quality || "Legendary",
          details.bind_type || "Bind on Pickup",
          details.category || "",
          details.set_name || details.name,
          details.slot || "",
          details.armor_type || "",
          details.description || "",
          details.bonuses ? JSON.stringify(details.bonuses) : null,
          details.dimensions || null,
          details.source_info || null,
          details.icon_url || null,
          details.updated_at,
        )
        .run();
    } catch {}
  }

  return details;
}
