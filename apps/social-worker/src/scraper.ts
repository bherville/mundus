/**
 * Dynamic Weekly Vendor Scraper & Synchronizer for Mundus
 *
 * Automatically parses rotating vendor inventories for:
 * - Adhazabi Aba-daro (The Golden)
 * - Zanil Theran (Luxury Furnisher)
 * - Filer Ool (Infinite / Endless Archive)
 *
 * Dynamically adapts to any number of items per rotation (including special events
 * like Whitestrake's Mayhem where vendor stock expands from 6 to 60+ items).
 */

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
  prices: VendorItemPrice[];
  icon_url?: string;
  item_url?: string;
  notes?: string;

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

export const VENDOR_URL_CONFIG: Record<
  string,
  { url: string; titlePrefix: string }
> = {
  golden_vendor: {
    url: "https://eso-hub.com/en/golden-vendor",
    titlePrefix: "Golden Vendor",
  },
  luxury_furnisher: {
    url: "https://eso-hub.com/en/luxury-furnisher",
    titlePrefix: "Luxury Vendor",
  },
  infinite_archive: {
    url: "https://eso-hub.com/en/merchant-ool",
    titlePrefix: "Infinite Archive Vendor",
  },
};

/**
 * Decode common HTML entities.
 */
function decodeHtmlEntities(str: string): string {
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
 * Categorize items dynamically based on vendor, name, and image metadata.
 */
function categorizeItem(
  vendorId: string,
  name: string,
  imageUrl: string,
): { category: string; type: string } {
  const lowerName = name.toLowerCase();
  const lowerImg = imageUrl.toLowerCase();

  if (vendorId === "golden_vendor") {
    if (lowerImg.includes("ring") || lowerName.includes("ring")) {
      return { category: "ring", type: "Ring" };
    }
    if (lowerImg.includes("neck") || lowerName.includes("necklace") || lowerName.includes("pendant")) {
      return { category: "necklace", type: "Necklace" };
    }
    if (
      lowerImg.includes("helm") ||
      lowerImg.includes("head") ||
      lowerName.includes("helm") ||
      lowerName.includes("mask") ||
      lowerName.includes("hat") ||
      lowerName.includes("guise")
    ) {
      return { category: "helm", type: "Monster Helm" };
    }
    if (
      lowerImg.includes("shoulder") ||
      lowerName.includes("shoulder") ||
      lowerName.includes("epaulet") ||
      lowerName.includes("armcop") ||
      lowerName.includes("pauldrons")
    ) {
      return { category: "shoulders", type: "Monster Shoulders" };
    }
    return { category: "jewelry", type: "Jewelry" };
  }

  if (vendorId === "luxury_furnisher") {
    return { category: "furniture", type: "Housing Furnishing" };
  }

  if (vendorId === "infinite_archive") {
    if (lowerName.includes("script")) {
      return { category: "script", type: "Scribing Script" };
    }
    if (lowerName.includes("map") || lowerName.includes("clue")) {
      return { category: "clue", type: "Map / Clue" };
    }
    if (lowerName.includes("fragment") || lowerName.includes("lead")) {
      return { category: "fragment", type: "Fragment / Lead" };
    }
    if (lowerName.includes("tome") || lowerName.includes("furnishing") || lowerName.includes("tapestry")) {
      return { category: "furniture", type: "Housing Furnishing" };
    }
    return { category: "archival", type: "Archival Item" };
  }

  return { category: "miscellaneous", type: "Miscellaneous" };
}

/**
 * Parses all weekly vendor sections found within the HTML document.
 */
export function parseVendorPageHtml(
  html: string,
  vendorId: string,
  sourceUrl: string,
): VendorRotation[] {
  const config = VENDOR_URL_CONFIG[vendorId];
  const titlePrefix = config ? config.titlePrefix : "Vendor";

  const weekHeaderRegex = new RegExp(
    titlePrefix + " - Week (\\d+), (\\d{4})",
    "gi",
  );

  const headerMatches = [...html.matchAll(weekHeaderRegex)];
  if (headerMatches.length === 0) {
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
      // Approximate from ISO week if date range isn't explicitly printed
      const approxDate = new Date(year, 0, 1 + (weekNum - 1) * 7);
      startTime = approxDate.toISOString();
      const endApprox = new Date(approxDate.getTime() + 3 * 86_400_000);
      endTime = endApprox.toISOString();
    }

    // Split section into card containers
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

      // Extract costs
      const goldMatch = card.match(/([\d,]+)\s*Gold/i);
      const apMatch = card.match(/([\d,]+)\s*AP/i);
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

      const { category, type } = categorizeItem(vendorId, rawName, imageUrl);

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
        slot: type,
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

    if (items.length > 0) {
      rotations.push({
        vendor_id: vendorId,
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
  const vendorIds = Object.keys(VENDOR_URL_CONFIG);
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
