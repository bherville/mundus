/**
 * Dynamic Weekly Vendor Scraper & Synchronizer for Mundus
 *
 * Automatically parses rotating vendor inventories for:
 * - Adhazabi Aba-daro (The Golden)
 * - Dalvin Lindres (The Golden's Assistant)
 * - Zanil Theran (Luxury Furnisher)
 * - Filer Ool (Infinite / Endless Archive)
 *
 * Dynamically adapts to any number of items per rotation (including special events
 * like Whitestrake's Mayhem where vendor stock expands from 6 to 60+ items).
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

  type: string;
  currency: "gold" | "alliance_points" | "archival_fortunes" | "tel_var";
  cost: number;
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
  source_url: string;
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

export const VENDOR_URL_CONFIG: Record<
  string,
  { url: string; titlePrefix: string }
> = {
  golden_vendor: {
    url: "https://eso-hub.com/en/golden-vendor",
    titlePrefix: "Golden Vendor",
  },
  golden_assistant: {
    url: "https://eso-hub.com/en/vendors/dalvin-lindres",
    titlePrefix: "The Golden's Assistant",
  },
  luxury_furnisher: {
    url: "https://eso-hub.com/en/luxury-furnisher",
    titlePrefix: "Luxury Vendor",
  },
  filer_ool: {
    url: "https://eso-hub.com/en/merchant-ool",
    titlePrefix: "Infinite Archive Vendor",
  },
  infinite_archive: {
    url: "https://eso-hub.com/en/merchant-ool",
    titlePrefix: "Infinite Archive Vendor",
  },
};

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

/**
 * Categorize items dynamically based on vendor, name, and image metadata.
 */
export function categorizeItem(
  vendorId: string,
  name: string,
  imageUrl: string,
): { category: string; type: string; bind_type: string } {
  const lowerName = name.toLowerCase();
  const lowerImg = imageUrl.toLowerCase();

  if (vendorId === "golden_vendor" || vendorId === "golden_assistant") {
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
      lowerImg.includes("helm") ||
      lowerImg.includes("head") ||
      lowerName.includes("helm") ||
      lowerName.includes("mask") ||
      lowerName.includes("hat") ||
      lowerName.includes("guise")
    ) {
      return {
        category: "helm",
        type: "Monster Helm",
        bind_type: "Bind on Pickup",
      };
    }
    if (
      lowerImg.includes("shoulder") ||
      lowerName.includes("shoulder") ||
      lowerName.includes("epaulet") ||
      lowerName.includes("armcop") ||
      lowerName.includes("pauldrons")
    ) {
      return {
        category: "shoulders",
        type: "Monster Shoulders",
        bind_type: "Bind on Pickup",
      };
    }
    return { category: "jewelry", type: "Jewelry", bind_type: "Bind on Equip" };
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

  return {
    category: "miscellaneous",
    type: "Miscellaneous",
    bind_type: "Bind on Pickup",
  };
}

/**
 * Computes the ISO week identifier and UTC weekend window (Friday 00:00Z -> Monday 12:00Z)
 * for the active or most recent weekend cycle containing `now`.
 */
function getWeekendRotationWindow(now: Date = new Date()): {
  rotationId: string;
  startTime: string;
  endTime: string;
} {
  const daysSinceFriday = (now.getUTCDay() - 5 + 7) % 7;
  const friday = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceFriday,
    ),
  );
  const mondayEnd = new Date(
    friday.getTime() + 3 * 86_400_000 + 12 * 3_600_000,
  );

  // Calculate ISO 8601 week of the Friday starting this rotation
  const d = new Date(friday.getTime());
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );

  return {
    rotationId: `${d.getUTCFullYear()}-W${weekNum.toString().padStart(2, "0")}`,
    startTime: friday.toISOString().replace(".000Z", "Z"),
    endTime: mondayEnd.toISOString().replace(".000Z", "Z"),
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

  for (let c = 1; c < cardChunks.length; c++) {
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

    // Extract costs (ESO-Hub uses "AP" on golden-vendor and "Alliance points" on dalvin-lindres)
    const goldMatch = card.match(/([\d,]+)\s*Gold/i);
    const apMatch = card.match(/([\d,]+)\s*(?:AP|Alliance\s*points)\b/i);
    const afMatch = card.match(/([\d,]+)\s*Archival Fortunes/i);

    const goldCost = goldMatch
      ? parseInt(goldMatch[1].replace(/,/g, ""), 10)
      : undefined;
    const apCost = apMatch
      ? parseInt(apMatch[1].replace(/,/g, ""), 10)
      : undefined;
    const afCost = afMatch
      ? parseInt(afMatch[1].replace(/,/g, ""), 10)
      : undefined;

    let currency: "gold" | "alliance_points" | "archival_fortunes" = "gold";
    let cost = 0;

    if (afCost !== undefined) {
      currency = "archival_fortunes";
      cost = afCost;
    } else if (goldCost !== undefined) {
      currency = "gold";
      cost = goldCost;
    } else if (apCost !== undefined) {
      currency = "alliance_points";
      cost = apCost;
    }

    const { category, type, bind_type } = categorizeItem(
      canonicalId,
      rawName,
      imageUrl,
    );

    const slug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const itemId = `${slug}-${items.length}`;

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
    if (prices.length === 0 && cost > 0) {
      prices.push({ amount: cost, currency: currency as any });
    }

    items.push({
      id: itemId,
      name: rawName,
      category,
      set_name: rawName,
      slot: type,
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
  // Normalize canonical vendor ID (filer_ool)
  const canonicalId = vendorId === "infinite_archive" ? "filer_ool" : vendorId;
  const config = VENDOR_URL_CONFIG[vendorId] || VENDOR_URL_CONFIG[canonicalId];
  const titlePrefix = config ? config.titlePrefix : "Vendor";

  const weekHeaderRegex = new RegExp(
    titlePrefix + " - Week (\\d+), (\\d{4})",
    "gi",
  );

  const headerMatches = [...html.matchAll(weekHeaderRegex)];
  if (headerMatches.length === 0) {
    // Dalvin Lindres (golden_assistant) displays a single <section id="items-"> without week headers
    if (canonicalId === "golden_assistant") {
      const sectionMatch = html.match(
        /<section\b[^>]*id=["']items-["'][^>]*>([\s\S]*?)<\/section>/i,
      );
      const sectionHtml = sectionMatch ? sectionMatch[1] : html;
      const items = parseSectionItems(sectionHtml, canonicalId);
      if (items.length === 0) {
        return [];
      }
      const { rotationId, startTime, endTime } = getWeekendRotationWindow();
      return [
        {
          vendor_id: canonicalId,
          rotation_id: rotationId,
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

    // Extract date range (e.g., 2026-11-14 - 2026-11-16)
    const dateMatch = sectionHtml.match(
      /(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})/,
    );
    let startTime: string;
    let endTime: string;

    if (dateMatch) {
      startTime = `${dateMatch[1]}T00:00:00Z`;
      endTime = `${dateMatch[2]}T23:59:59Z`;
    } else {
      const approxDate = new Date(year, 0, 1 + (weekNum - 1) * 7);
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
  // Extract item name
  const titleMatch =
    html.match(/<h1[^>]*>([^<]+)<\/h1>/i) || html.match(/<title>([^<|]+)/i);
  const name = titleMatch
    ? decodeHtmlEntities(titleMatch[1].trim())
    : "Item Details";

  // Quality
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

  // Meta Description
  const metaDescMatch =
    html.match(/<meta\s+name="description"\s+content="([^"]+)"/i) ||
    html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i);
  let description = metaDescMatch
    ? decodeHtmlEntities(metaDescMatch[1].trim())
    : "";

  // Set Bonuses: (1 item) ... (5 items)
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
    // Plain HTML fallback
    const directMatches = [
      ...html.matchAll(
        /<strong class="text-white">\((\d+ items?)\)<\/strong>\s*([^<]+)/gi,
      ),
    ];
    for (const m of directMatches) {
      bonuses.push(decodeHtmlEntities(`(${m[1]}) ${m[2].trim()}`));
    }
  }

  // Furnishing Dimensions (e.g. Dimensions: 2.72 × 16.23 × 2.89 m)
  const dimMatch = html.match(/Dimensions:\s*([^<]+)/i);
  const dimensions = dimMatch ? dimMatch[1].trim() : undefined;

  // Source / DLC Info
  let sourceInfo = "";
  const dlcMatch = html.match(/It is part of the ([^<.]+DLC[^<.]*)\./i);
  if (dlcMatch) {
    sourceInfo = dlcMatch[1].trim();
  }

  // Scribing effect or description in tooltip
  const tooltipDesc = html.match(
    /Tooltips by ESO-Hub\.com<\/span>\s*<div><div[^>]*>.*?<div class="my-1\.5">([^<]+)<\/div>/s,
  );
  if (tooltipDesc) {
    description = decodeHtmlEntities(tooltipDesc[1].trim());
  }

  // Release Patch / Chapter detection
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

  // Check if item is recently introduced in ESO (U42-U50, Gold Road, Feast of Shadows)
  const isNewInEso = Boolean(
    (releasePatch &&
      (/Update\s+(?:4[2-9]|[5-9]\d)/i.test(releasePatch) ||
        /Gold Road|Feast of Shadows/i.test(releasePatch))) ||
    (sourceInfo &&
      (/Update\s+(?:4[2-9]|[5-9]\d)/i.test(sourceInfo) ||
        /Gold Road|Feast of Shadows/i.test(sourceInfo))),
  );

  // Icon
  const iconMatch = html.match(/src="(\/storage\/icons\/[^"]+)"/);
  let iconUrl = iconMatch ? iconMatch[1] : undefined;
  if (iconUrl && !iconUrl.startsWith("http")) {
    iconUrl = `https://eso-hub.com${iconUrl}`;
  }

  return {
    item_url: itemUrl,
    name,
    quality,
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
 * Compute debut and appearance counts across rotations ordered chronologically.
 * Leverages known historical vendor appearance seeds so returning items are properly
 * recognized and only genuine vendor debuts receive the debut badge.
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

  // Initialize tracker with historical seeds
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
): Promise<VendorRotation[]> {
  const config = VENDOR_URL_CONFIG[vendorId];
  if (!config) {
    throw new Error(`Unknown vendor ID: ${vendorId}`);
  }

  const res = await fetchFn(config.url, {
    headers: {
      "User-Agent":
        "MundusWeeklyTracker/1.0 (+https://gitlab.com/bherville/apps/mundus)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch ${config.url}: HTTP ${res.status} ${res.statusText}`,
    );
  }

  const html = await res.text();
  return parseVendorPageHtml(html, vendorId, config.url);
}

/**
 * Fetches and caches item tooltip details from ESO-Hub.
 */
export async function fetchAndCacheItemDetails(
  itemUrl: string,
  db: any,
  fetchFn: typeof fetch = fetch,
): Promise<VendorItemDetails> {
  // Check D1 DB first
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

/**
 * Synchronizes all registered weekly vendors into the Cloudflare D1 database.
 */
export async function syncAllVendors(
  env: { DB: any },
  fetchFn: typeof fetch = fetch,
): Promise<{
  synced: number;
  rotations: VendorRotation[];
  errors: string[];
}> {
  // Sync canonical vendors: golden_vendor, golden_assistant, luxury_furnisher, filer_ool
  const vendorIds = [
    "golden_vendor",
    "golden_assistant",
    "luxury_furnisher",
    "filer_ool",
  ];
  const allRotations: VendorRotation[] = [];
  const errors: string[] = [];

  for (const vId of vendorIds) {
    try {
      const rotations = await fetchAndParseVendor(vId, fetchFn);
      allRotations.push(...rotations);
    } catch (err: any) {
      errors.push(`[${vId}] ${err.message || String(err)}`);
    }
  }

  let synced = 0;
  const nowIso = new Date().toISOString();

  for (const rot of allRotations) {
    try {
      await env.DB.prepare(
        `INSERT INTO vendor_rotations (
          vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (vendor_id, rotation_id) DO UPDATE SET
          start_time = excluded.start_time,
          end_time = excluded.end_time,
          items_json = excluded.items_json,
          source_url = excluded.source_url,
          updated_at = excluded.updated_at`,
      )
        .bind(
          rot.vendor_id,
          rot.rotation_id,
          rot.start_time,
          rot.end_time,
          JSON.stringify(rot.items),
          rot.source_url,
          nowIso,
        )
        .run();
      synced++;
    } catch (err: any) {
      errors.push(
        `[DB ${rot.vendor_id} ${rot.rotation_id}] ${err.message || String(err)}`,
      );
    }
  }

  return {
    synced,
    rotations: allRotations,
    errors,
  };
}
