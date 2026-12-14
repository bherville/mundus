import { describe, it, expect, vi } from "vitest";
import {
  parseVendorPageHtml,
  parseItemTooltipHtml,
  categorizeItem,
  reconcileVendorItemWithDetails,
  fetchAndParseVendor,
  syncAllVendors,
  computeRotationAppearances,
  getWeekendRotationWindow,
  VENDOR_URL_CONFIG,
} from "./scraper";

const MOCK_GOLDEN_NORMAL_HTML = `
<!DOCTYPE html>
<html>
<body>
<main>
  <h2 class="text-[#F3634E] text-2xl uppercase font-black tracking-wide font-dense">Golden Vendor - Week 45, 2026</h2>
  <div class="text-trash-500 grow-0 shrink-0 text-xs max-w-full text-pretty">2026-11-07 - 2026-11-09</div>
  <div class="grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-4">
    <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
      <div class="grow-0 shrink-0">
        <a href="https://eso-hub.com/en/sets/zaans" title="Zaan&#039;s Helm">
          <img src="/storage/icons/gear_zaan_helm.png" alt="Zaan icon" />
        </a>
      </div>
      <div class="grow shrink">
        <a href="https://eso-hub.com/en/sets/zaans" title="Zaan&#039;s Helm">Zaan&#039;s Helm</a>
        <div class="text-white/75 flex gap-x-6 flex-wrap">
          <div class="flex justify-center items-center gap-2">100,000 Gold</div>
          <div class="flex justify-center items-center gap-2">200,000 AP</div>
        </div>
      </div>
    </div>
    <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
      <div class="grow-0 shrink-0">
        <a href="https://eso-hub.com/en/sets/bright-throats-boast" title="Ring of Bright-Throat&#039;s Boast">
          <img src="/storage/icons/gear_ring_a.png" alt="Ring icon" />
        </a>
      </div>
      <div class="grow shrink">
        <a href="https://eso-hub.com/en/sets/bright-throats-boast" title="Ring of Bright-Throat&#039;s Boast">Ring of Bright-Throat&#039;s Boast</a>
        <div class="text-white/75 flex gap-x-6 flex-wrap">
          <div class="flex justify-center items-center gap-2">125,000 Gold</div>
          <div class="flex justify-center items-center gap-2">225,000 AP</div>
        </div>
      </div>
    </div>
  </div>
</main>
</body>
</html>
`;

const MOCK_GOLDEN_MAYHEM_HTML = `
<!DOCTYPE html>
<html>
<body>
<main>
  <h2 class="text-[#F3634E] text-2xl uppercase font-black tracking-wide font-dense">Golden Vendor - Week 46, 2026</h2>
  <div class="text-trash-500 grow-0 shrink-0 text-xs max-w-full text-pretty">2026-11-14 - 2026-11-16</div>
  <div class="grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-4">
    ${Array.from({ length: 55 })
      .map(
        (_, i) => `
    <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
      <div class="grow-0 shrink-0">
        <a href="https://eso-hub.com/en/sets/item-${i}" title="Cyrodiil Ring ${i + 1}">
          <img src="/storage/icons/gear_breton_ring_${i % 2 === 0 ? "a" : "b"}.png" alt="Ring icon" />
        </a>
      </div>
      <div class="grow shrink">
        <a href="https://eso-hub.com/en/sets/item-${i}" title="Cyrodiil Ring ${i + 1}">Cyrodiil Ring ${i + 1}</a>
        <div class="text-white/75 flex gap-x-6 flex-wrap">
          <div class="flex justify-center items-center gap-2">375,000 AP</div>
        </div>
      </div>
    </div>`,
      )
      .join("")}
  </div>
</main>
</body>
</html>
`;

const MOCK_LUXURY_HTML = `
<!DOCTYPE html>
<html>
<body>
<main>
  <h2 class="text-[#F3634E] text-2xl uppercase font-black tracking-wide font-dense">Luxury Vendor - Week 46, 2026</h2>
  <div class="text-trash-500 grow-0 shrink-0 text-xs max-w-full text-pretty">2026-11-14 - 2026-11-16</div>
  <div class="grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-4">
    <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
      <div class="grow-0 shrink-0">
        <a href="https://eso-hub.com/en/furniture/azure-plasm-cage" title="Azure Plasm Cage, Hanging">
          <img src="/storage/icons/housing_cage.png" alt="Cage icon" />
        </a>
      </div>
      <div class="grow shrink">
        <a href="https://eso-hub.com/en/furniture/azure-plasm-cage" title="Azure Plasm Cage, Hanging">Azure Plasm Cage, Hanging</a>
        <div class="text-white/75 flex gap-x-6 flex-wrap">
          <div class="flex justify-center items-center gap-2">100,000 Gold</div>
        </div>
      </div>
    </div>
  </div>
</main>
</body>
</html>
`;

const MOCK_ARCHIVE_HTML = `
<!DOCTYPE html>
<html>
<body>
<main>
  <h2 class="text-[#F3634E] text-2xl uppercase font-black tracking-wide font-dense">Infinite Archive Vendor - Week 46, 2026</h2>
  <div class="text-trash-500 grow-0 shrink-0 text-xs max-w-full text-pretty">2026-11-10 - 2026-11-17</div>
  <div class="grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-4">
    <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
      <div class="grow-0 shrink-0">
        <a href="https://eso-hub.com/en/scribing/scripts/expedition" title="Bound Affix Script: Expedition">
          <img src="/storage/icons/script.png" alt="Script icon" />
        </a>
      </div>
      <div class="grow shrink">
        <a href="https://eso-hub.com/en/scribing/scripts/expedition" title="Bound Affix Script: Expedition">Bound Affix Script: Expedition</a>
        <div class="text-white/75 flex gap-x-6 flex-wrap">
          <div class="flex justify-center items-center gap-2">2,000 Archival Fortunes</div>
        </div>
      </div>
    </div>
  </div>
</main>
</body>
</html>
`;

describe("Dynamic Vendor Scraper", () => {
  it("parses normal Golden Vendor rotation correctly with dual currencies and monster sets", () => {
    const rotations = parseVendorPageHtml(
      MOCK_GOLDEN_NORMAL_HTML,
      "golden_vendor",
      "https://eso-hub.com/en/golden-vendor",
    );

    expect(rotations).toHaveLength(1);
    const rot = rotations[0];
    expect(rot.vendor_id).toBe("golden_vendor");
    expect(rot.rotation_id).toBe("2026-W45");
    expect(rot.start_time).toBe("2026-11-07T00:00:00Z");
    expect(rot.end_time).toBe("2026-11-09T12:00:00Z");
    expect(rot.items).toHaveLength(2);

    const zaan = rot.items[0];
    expect(zaan.name).toBe("Zaan's Helm");
    expect(zaan.category).toBe("helm");
    expect(zaan.type).toBe("Monster Helm");
    expect(zaan.gold_cost).toBe(100000);
    expect(zaan.ap_cost).toBe(200000);
    expect(zaan.prices).toEqual([
      { amount: 100000, currency: "gold" },
      { amount: 200000, currency: "alliance_points" },
    ]);
    expect(zaan.image_url).toBe(
      "https://eso-hub.com/storage/icons/gear_zaan_helm.png",
    );

    const ring = rot.items[1];
    expect(ring.name).toBe("Ring of Bright-Throat's Boast");
    expect(ring.category).toBe("ring");
    expect(ring.type).toBe("Ring");
    expect(ring.gold_cost).toBe(125000);
    expect(ring.ap_cost).toBe(225000);
  });

  it("dynamically parses large vendor stock (e.g. 50+ Mayhem items) without truncation", () => {
    const rotations = parseVendorPageHtml(
      MOCK_GOLDEN_MAYHEM_HTML,
      "golden_vendor",
      "https://eso-hub.com/en/golden-vendor",
    );

    expect(rotations).toHaveLength(1);
    const rot = rotations[0];
    expect(rot.rotation_id).toBe("2026-W46");
    expect(rot.items).toHaveLength(55);
    expect(rot.items[0].name).toBe("Cyrodiil Ring 1");
    expect(rot.items[54].name).toBe("Cyrodiil Ring 55");
    expect(rot.items[0].currency).toBe("alliance_points");
    expect(rot.items[0].cost).toBe(375000);
  });

  it("parses Luxury Furnisher rotations with furniture categorization", () => {
    const rotations = parseVendorPageHtml(
      MOCK_LUXURY_HTML,
      "luxury_furnisher",
      "https://eso-hub.com/en/luxury-furnisher",
    );

    expect(rotations).toHaveLength(1);
    const rot = rotations[0];
    expect(rot.vendor_id).toBe("luxury_furnisher");
    expect(rot.items).toHaveLength(1);
    expect(rot.items[0].name).toBe("Azure Plasm Cage, Hanging");
    expect(rot.items[0].category).toBe("furniture");
    expect(rot.items[0].type).toBe("Housing Furnishing");
    expect(rot.items[0].cost).toBe(100000);
    expect(rot.items[0].currency).toBe("gold");
  });

  it("parses Infinite Archive rotations with Archival Fortunes and script categorization", () => {
    const rotations = parseVendorPageHtml(
      MOCK_ARCHIVE_HTML,
      "infinite_archive",
      "https://eso-hub.com/en/merchant-ool",
    );

    expect(rotations).toHaveLength(1);
    const rot = rotations[0];
    expect(rot.vendor_id).toBe("filer_ool");
    expect(rot.items).toHaveLength(1);
    expect(rot.items[0].name).toBe("Bound Affix Script: Expedition");
    expect(rot.items[0].category).toBe("script");
    expect(rot.items[0].type).toBe("Scribing Script");
    expect(rot.items[0].cost).toBe(2000);
    expect(rot.items[0].currency).toBe("archival_fortunes");
  });

  it("fetches and parses vendor with custom fetch function", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => MOCK_LUXURY_HTML,
    } as any);

    const rotations = await fetchAndParseVendor(
      "luxury_furnisher",
      mockFetch as any,
    );
    expect(mockFetch).toHaveBeenCalledWith(
      VENDOR_URL_CONFIG.luxury_furnisher.url,
      expect.objectContaining({
        headers: expect.objectContaining({
          "User-Agent": expect.stringContaining("MundusWeeklyTracker"),
        }),
      }),
    );
    expect(rotations).toHaveLength(1);
    expect(rotations[0].items[0].name).toBe("Azure Plasm Cage, Hanging");
  });

  it("syncAllVendors writes parsed rotations to D1 with conflict resolution", async () => {
    const preparedRuns: any[] = [];
    const mockDb = {
      prepare: vi.fn().mockImplementation((sql: string) => ({
        all: vi.fn().mockResolvedValue({ results: [] }),
        first: vi.fn().mockResolvedValue(null),
        bind: vi.fn().mockImplementation((...args: any[]) => ({
          run: vi.fn().mockImplementation(async () => {
            if (sql.includes("INSERT INTO vendor_rotations")) {
              preparedRuns.push(args);
            }
            return { success: true };
          }),
        })),
      })),
    };

    const MOCK_ASSISTANT_HTML = `
      <html><body>
        <h1>The Golden&#039;s Assistant Dalvin Lindres - ESO</h1>
        <section id="items-" class="bg-surface p-4 rounded">
          <h2 class="text-white">Items sold in Cyrodiil</h2>
          <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
            <img src="/storage/icons/gear_cyrodiil_neck.png" />
            <a href="/en/sets/affliction" title="Afflicted Necklace" style="color: #E4C129">Afflicted Necklace</a>
            <span>375,000 Alliance points</span>
          </div>
          <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
            <img src="/storage/icons/gear_cyrodiil_neck.png" />
            <a href="/en/sets/alessian-order" title="Alessian Necklace" style="color: #E4C129">Alessian Necklace</a>
            <span>375,000 Alliance points</span>
          </div>
        </section>
      </body></html>
    `;

    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("dalvin-lindres")) {
        return { ok: true, status: 200, text: async () => MOCK_ASSISTANT_HTML };
      }
      if (url.includes("golden")) {
        return {
          ok: true,
          status: 200,
          text: async () => MOCK_GOLDEN_NORMAL_HTML,
        };
      }
      if (url.includes("luxury")) {
        return { ok: true, status: 200, text: async () => MOCK_LUXURY_HTML };
      }
      return { ok: true, status: 200, text: async () => MOCK_ARCHIVE_HTML };
    });

    const result = await syncAllVendors({ DB: mockDb }, mockFetch as any);
    expect(result.synced).toBe(4);
    expect(result.errors).toHaveLength(0);
    expect(preparedRuns).toHaveLength(4);

    // Verify bound args: vendor_id, rotation_id, start_time, end_time, items_json, source_url
    const goldenRun = preparedRuns.find((r) => r[0] === "golden_vendor");
    expect(goldenRun).toBeDefined();
    expect(goldenRun[1]).toBe("2026-W45");
    const items = JSON.parse(goldenRun[4]);
    expect(items).toHaveLength(2);
    expect(items[0].name).toBe("Zaan's Helm");

    const assistantRun = preparedRuns.find((r) => r[0] === "golden_assistant");
    expect(assistantRun).toBeDefined();
    const assistantItems = JSON.parse(assistantRun[4]);
    expect(assistantItems).toHaveLength(2);
    expect(assistantItems[0].name).toBe("Afflicted Necklace");
    expect(assistantItems[0].ap_cost).toBe(375000);
    expect(assistantItems[0].currency).toBe("alliance_points");
    expect(assistantItems[0].category).toBe("necklace");
  });

  it("parseItemTooltipHtml extracts set bonuses and dimensions correctly", () => {
    const mockTooltipHtml = `
      <html>
        <head>
          <meta name="description" content="Bar-Sakka is an armor set in ESO." />
        </head>
        <body>
          <h1>Bar-Sakka</h1>
          <a class="text-xl" style="color: #E4C129">Bar-Sakka</a>
          <scalabletext text="&lt;strong class=&quot;text-white&quot;&gt;(1 item)&lt;/strong&gt; Adds 1206 Maximum Health&lt;br&gt;&lt;strong class=&quot;text-white&quot;&gt;(2 items)&lt;/strong&gt; While in combat, roll dodge creates blood pool.&lt;br&gt;">
          </scalabletext>
          <div>Dimensions: 2.72 × 16.23 × 2.89 m</div>
          <img src="/storage/icons/gear_zaan_helm.png" />
        </body>
      </html>
    `;

    const details = parseItemTooltipHtml(
      mockTooltipHtml,
      "https://eso-hub.com/en/sets/bar-sakka",
    );
    expect(details.name).toBe("Bar-Sakka");
    expect(details.quality).toBe("Legendary");
    expect(details.bonuses).toBeDefined();
    expect(details.bonuses).toHaveLength(2);
    expect(details.bonuses![0]).toContain("(1 item)");
    expect(details.dimensions).toBe("2.72 × 16.23 × 2.89 m");
    expect(details.icon_url).toBe(
      "https://eso-hub.com/storage/icons/gear_zaan_helm.png",
    );
  });

  it("parseItemTooltipHtml detects release_patch and is_new_in_eso", () => {
    const mockPatchHtml = `
      <html>
        <body>
          <h1>Lucent Echoes</h1>
          <div>Introduced with Update 44</div>
        </body>
      </html>
    `;
    const details = parseItemTooltipHtml(
      mockPatchHtml,
      "https://eso-hub.com/en/sets/lucent-echoes",
    );
    expect(details.release_patch).toBe("Update 44");
    expect(details.is_new_in_eso).toBe(true);
  });

  it("computeRotationAppearances tracks debuts, counts, and last seen timestamps", () => {
    const rot1 = {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W40",
      start_time: "2026-10-01T00:00:00Z",
      end_time: "2026-10-04T00:00:00Z",
      source_url: "",
      items: [
        {
          id: "zaan",
          name: "Zaan's Helm",
          category: "Monster Set",
          prices: [],
          type: "Helm",
          currency: "gold" as const,
          cost: 100000,
        },
      ],
    };

    const rot2 = {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W45",
      start_time: "2026-11-05T00:00:00Z",
      end_time: "2026-11-08T00:00:00Z",
      source_url: "",
      items: [
        {
          id: "zaan",
          name: "Zaan's Helm",
          category: "Monster Set",
          prices: [],
          type: "Helm",
          currency: "gold" as const,
          cost: 100000,
        },
        {
          id: "iceheart",
          name: "Iceheart's Helm",
          category: "Monster Set",
          prices: [],
          type: "Helm",
          currency: "gold" as const,
          cost: 100000,
        },
      ],
    };

    const result = computeRotationAppearances([rot1, rot2], {});
    expect(result).toHaveLength(2);

    // Week 40 Zaan is debut when using empty seed catalog
    expect(result[0].items[0].is_new_to_vendor).toBe(true);
    expect(result[0].items[0].total_appearances).toBe(1);

    // Week 45 Zaan is returning
    expect(result[1].items[0].is_new_to_vendor).toBe(false);
    expect(result[1].items[0].total_appearances).toBe(2);
    expect(result[1].items[0].last_seen_at).toBe("2026-10-01T00:00:00Z");

    // Week 45 Iceheart is debut
    expect(result[1].items[1].is_new_to_vendor).toBe(true);
    expect(result[1].items[1].total_appearances).toBe(1);
  });

  it("leverages KNOWN_HISTORICAL_APPEARANCES seed catalog so only true debuts have is_new_to_vendor = true", () => {
    const currentMayhem = {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W46",
      start_time: "2026-11-13T00:00:00Z",
      end_time: "2026-11-16T12:00:00Z",
      source_url: "",
      items: [
        {
          id: "zaan",
          name: "Zaan's Helm",
          category: "Monster Set",
          prices: [],
          slot: "Head",
        },
        {
          id: "deadly-strike",
          name: "Deadly Strike Ring (Robust)",
          category: "PvP Jewelry",
          set_name: "Deadly Strike",
          prices: [],
          slot: "Ring",
        },
        {
          id: "lamp-knight",
          name: "Lamp Knight's Art Ring (Robust)",
          category: "PvP Jewelry",
          set_name: "Lamp Knight's Art",
          prices: [],
          slot: "Ring",
        },
      ],
    };

    const [annotated] = computeRotationAppearances([currentMayhem]);

    // Zaan's Helm has historical appearances
    expect(annotated.items[0].is_new_to_vendor).toBe(false);
    expect(annotated.items[0].total_appearances).toBeGreaterThan(1);
    expect(annotated.items[0].last_seen_at).toBeDefined();

    // Deadly Strike Ring has historical appearances
    expect(annotated.items[1].is_new_to_vendor).toBe(false);
    expect(annotated.items[1].total_appearances).toBeGreaterThan(1);
    expect(annotated.items[1].last_seen_at).toBeDefined();

    // Lamp Knight's Art Ring is a genuine debut
    expect(annotated.items[2].is_new_to_vendor).toBe(true);
    expect(annotated.items[2].total_appearances).toBe(1);
    expect(annotated.items[2].last_seen_at).toBeUndefined();

    // Verify returning items with leading "The", sets, and luxury grave goods
    const extendedMayhem = {
      vendor_id: "golden_vendor",
      rotation_id: "2026-W46",
      start_time: "2026-11-13T00:00:00Z",
      end_time: "2026-11-16T12:00:00Z",
      source_url: "",
      items: [
        {
          id: "morag-tong",
          name: "The Morag Tong",
          category: "PvP Jewelry",
          prices: [],
        },
        { id: "ravager", name: "Ravager", category: "PvP Jewelry", prices: [] },
        {
          id: "arch-mage",
          name: "The Arch-Mage",
          category: "PvP Jewelry",
          prices: [],
        },
      ],
    };
    const [annotatedExtended] = computeRotationAppearances([extendedMayhem]);
    expect(annotatedExtended.items[0].is_new_to_vendor).toBe(false);
    expect(annotatedExtended.items[0].total_appearances).toBeGreaterThan(1);
    expect(annotatedExtended.items[1].is_new_to_vendor).toBe(false);
    expect(annotatedExtended.items[1].total_appearances).toBeGreaterThan(1);
    expect(annotatedExtended.items[2].is_new_to_vendor).toBe(false);
    expect(annotatedExtended.items[2].total_appearances).toBeGreaterThan(1);

    const luxuryCheck = {
      vendor_id: "luxury_furnisher",
      rotation_id: "2026-W46",
      start_time: "2026-11-13T00:00:00Z",
      end_time: "2026-11-16T12:00:00Z",
      source_url: "",
      items: [
        {
          id: "coffin-lid",
          name: "Coffin Lid, Granite",
          category: "Furnishing",
          prices: [],
        },
        {
          id: "spire",
          name: "Necromancer's Spire, Compact",
          category: "Furnishing",
          prices: [],
        },
      ],
    };
    const [annotatedLuxury] = computeRotationAppearances([luxuryCheck]);
    expect(annotatedLuxury.items[0].is_new_to_vendor).toBe(false);
    expect(annotatedLuxury.items[0].total_appearances).toBeGreaterThan(1);
    expect(annotatedLuxury.items[1].is_new_to_vendor).toBe(false);
    expect(annotatedLuxury.items[1].total_appearances).toBeGreaterThan(1);
  });

  it("parseVendorPageHtml parses Dalvin Lindres (golden_assistant) section without week headers", () => {
    const dalvinHtml = `
      <html><body>
        <h1>The Golden&#039;s Assistant Dalvin Lindres - ESO</h1>
        <section id="items-" class="bg-surface p-4 rounded">
          <h2>Items sold in Cyrodiil</h2>
          <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222] shadow-md rounded watermark-bg">
            <img src="/storage/icons/gear_cyrodiil_neck.png" />
            <a href="/en/sets/amulet-of-akatoshs-law" title="Amulet of Akatosh&#039;s Law" style="color: #E4C129">Amulet of Akatosh&#039;s Law</a>
            <span>375,000 Alliance points</span>
          </div>
        </section>
      </body></html>
    `;
    const rotations = parseVendorPageHtml(
      dalvinHtml,
      "golden_assistant",
      "https://eso-hub.com/en/vendors/dalvin-lindres",
    );
    expect(rotations).toHaveLength(1);
    expect(rotations[0].vendor_id).toBe("golden_assistant");
    expect(rotations[0].rotation_id).toMatch(/^\d{4}-W\d{2}$/);
    expect(rotations[0].items).toHaveLength(1);
    expect(rotations[0].items[0].name).toBe("Amulet of Akatosh's Law");
    expect(rotations[0].items[0].ap_cost).toBe(375000);
    expect(rotations[0].items[0].category).toBe("necklace");
  });

  it("parses Tel Var Weekly Merchant rotations with Tel Var currency and categories", () => {
    const telVarHtml = `
      <html><body>
        <h2>Weekly IC Tel Var Merchant - Week 46, 2026</h2>
        <div>2026-11-10 - 2026-11-17</div>
        <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222]">
          <a href="/en/items/powerful-assault-lockbox" title="Powerful Assault Lockbox" style="color: #E4C129">Powerful Assault Lockbox</a>
          <span>10,000 Tel Var Stones</span>
        </div>
        <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222]">
          <a href="/en/antiquities/lead-siege" title="Lead: Siege-Master&#039;s Plume" style="color: #9C2EF0">Lead: Siege-Master&#039;s Plume</a>
          <span>25,000 Tel Var</span>
        </div>
      </body></html>
    `;

    const rotations = parseVendorPageHtml(
      telVarHtml,
      "tel_var_merchant",
      "https://eso-hub.com/en/weekly-ic-tel-var-merchant",
    );

    expect(rotations).toHaveLength(1);
    expect(rotations[0].vendor_id).toBe("tel_var_merchant");
    expect(rotations[0].rotation_id).toBe("2026-W46");
    expect(rotations[0].items).toHaveLength(2);
    expect(rotations[0].items[0].category).toBe("lockbox");
    expect(rotations[0].items[0].currency).toBe("tel_var");
    expect(rotations[0].items[0].cost).toBe(10000);
    expect(rotations[0].items[0].prices).toEqual([
      { amount: 10000, currency: "tel_var" },
    ]);
    expect(rotations[0].items[1].category).toBe("fragment");
    expect(rotations[0].items[1].quality).toBe("Epic");
    expect(rotations[0].items[1].prices).toEqual([
      { amount: 25000, currency: "tel_var" },
    ]);
  });

  it("parses Scholarium Vendor (Chronicler Firandil) section with scripts and grimoires", () => {
    const scholariumHtml = `
      <html><body>
        <h1>Scholarium Vendor - Chronicler Firandil</h1>
        <section id="items-">
          <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222]">
            <a href="/en/scribing/scripts/magic-damage" title="Focus Script: Magic Damage" style="color: #378BF2">Focus Script: Magic Damage</a>
            <span>10,000 Gold</span>
          </div>
          <div class="flex items-center gap-4 p-4 bg-[#101010] border border-[#222]">
            <a href="/en/scribing/grimoires/soul-touch" title="Grimoire: Soul Touch" style="color: #E4C129">Grimoire: Soul Touch</a>
            <span>50,000 Gold</span>
          </div>
        </section>
      </body></html>
    `;

    const rotations = parseVendorPageHtml(
      scholariumHtml,
      "script_vendor",
      "https://eso-hub.com/en/scholarium-vendor",
    );

    expect(rotations).toHaveLength(1);
    expect(rotations[0].vendor_id).toBe("script_vendor");
    expect(rotations[0].rotation_id).toMatch(/^\d{4}-W\d{2}$/);
    expect(rotations[0].items).toHaveLength(2);
    expect(rotations[0].items[0].category).toBe("script");
    expect(rotations[0].items[0].slot).toBe("Focus Script");
    expect(rotations[0].items[0].quality).toBe("Superior");
    expect(rotations[0].items[0].prices).toEqual([
      { amount: 10000, currency: "gold" },
    ]);
    expect(rotations[0].items[1].category).toBe("grimoire");
    expect(rotations[0].items[1].prices).toEqual([
      { amount: 50000, currency: "gold" },
    ]);
  });

  it("skips disabled pluggable sources and respects scoped sourceIds in syncAllVendors", async () => {
    const sourceRows = [
      {
        source_id: "esohub-luxury-furnisher",
        enabled: 0,
        last_run_at: null,
        last_status: null,
        last_error: null,
        last_count: 0,
      },
    ];
    const fetchedUrls: string[] = [];

    const mockDb = {
      prepare: vi.fn().mockImplementation((sql: string) => ({
        all: vi.fn().mockResolvedValue({
          results: sql.includes("FROM vendor_sources") ? sourceRows : [],
        }),
        first: vi.fn().mockResolvedValue(null),
        bind: vi.fn().mockImplementation(() => ({
          run: vi.fn().mockResolvedValue({ success: true }),
        })),
      })),
    };

    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      fetchedUrls.push(url);
      if (url.includes("golden-vendor")) {
        return {
          ok: true,
          status: 200,
          text: async () => MOCK_GOLDEN_NORMAL_HTML,
        };
      }
      return { ok: true, status: 200, text: async () => MOCK_LUXURY_HTML };
    });

    const result = await syncAllVendors({ DB: mockDb }, mockFetch as any, {
      sourceIds: ["esohub-golden-vendor", "esohub-luxury-furnisher"],
    });

    expect(fetchedUrls).toEqual(["https://eso-hub.com/en/golden-vendor"]);
    expect(result.synced).toBe(1);
    expect(result.sourceResults).toHaveLength(2);
    expect(result.sourceResults[0].status).toBe("success");
    expect(result.sourceResults[1].status).toBe("skipped");
  });

  it("computes Saturday 00:00Z to Monday 12:00Z weekend rotation windows", () => {
    // Saturday 00:00Z (arrival)
    const satStart = getWeekendRotationWindow(new Date("2026-11-14T00:00:00Z"));
    expect(satStart.rotationId).toBe("2026-W46");
    expect(satStart.startTime).toBe("2026-11-14T00:00:00Z");
    expect(satStart.endTime).toBe("2026-11-16T12:00:00Z");

    // Monday 11:59Z (still active, keeps Saturday's ISO week W46)
    const monMorning = getWeekendRotationWindow(
      new Date("2026-11-16T11:59:59Z"),
    );
    expect(monMorning.rotationId).toBe("2026-W46");
    expect(monMorning.startTime).toBe("2026-11-14T00:00:00Z");
    expect(monMorning.endTime).toBe("2026-11-16T12:00:00Z");

    // Friday 23:59Z (before Saturday arrival -> anchors to previous weekend)
    const friNight = getWeekendRotationWindow(new Date("2026-11-13T23:59:59Z"));
    expect(friNight.rotationId).toBe("2026-W45");
    expect(friNight.startTime).toBe("2026-11-07T00:00:00Z");
    expect(friNight.endTime).toBe("2026-11-09T12:00:00Z");
  });

  it("normalizes Friday-labeled weekend scraped dates to Saturday 00:00Z and Monday 12:00Z", () => {
    const fridayLabeledHtml = `
      <div>
        <h2>Luxury Vendor - Week 46, 2026</h2>
        <span>2026-11-13 - 2026-11-16</span>
        <div class="flex items-center gap-4 p-4 bg-[#101010]">
          <a href="/en/furniture/test" title="Test Furnishing">Test Furnishing</a>
          <span>50,000 Gold</span>
        </div>
      </div>
    `;
    const rotations = parseVendorPageHtml(
      fridayLabeledHtml,
      "luxury_furnisher",
      "https://eso-hub.com/en/luxury-furnisher",
    );
    expect(rotations).toHaveLength(1);
    expect(rotations[0].start_time).toBe("2026-11-14T00:00:00Z");
    expect(rotations[0].end_time).toBe("2026-11-16T12:00:00Z");
  });

  it("classifies Domihaus's Visage and expanded ESO monster helm nouns as Monster Helm", () => {
    const helmNames = [
      "Domihaus's Visage",
      "Domihaus's Helm",
      "Iceheart's Cowl",
      "Valkyn Skoria's Hood",
      "Engine Guardian's Coif",
      "Grothdarr's Cap",
      "Maw of the Infernal's Crown",
      "Slimecraw's Casque",
      "Zaan's Helmet",
      "Whispering Mask",
      "Ringmaster's Visage",
    ];

    for (const name of helmNames) {
      const result = categorizeItem(
        "golden_vendor",
        name,
        "https://eso-hub.com/storage/icons/set_icon_generic.png",
      );
      expect(result.category, `${name} category`).toBe("helm");
      expect(result.type, `${name} type`).toBe("Monster Helm");
      expect(result.slot, `${name} slot`).toBe("Head");
      expect(result.bind_type, `${name} bind_type`).toBe("Bind on Pickup");
    }
  });

  it("classifies expanded ESO monster shoulder nouns and avoids substring collisions", () => {
    const shoulderNames = [
      "Domihaus's Arm Cops",
      "Zaan's Arm-Cops",
      "Velidreth's Pauldron",
      "Shattered Pauldrons",
      "Earthgore's Spaulder",
      "Symphony of Blades' Mantle",
      "Ilambris's Epaulets",
    ];

    for (const name of shoulderNames) {
      const result = categorizeItem(
        "golden_vendor",
        name,
        "https://eso-hub.com/storage/icons/set_icon_generic.png",
      );
      expect(result.category, `${name} category`).toBe("shoulders");
      expect(result.type, `${name} type`).toBe("Monster Shoulders");
      expect(result.slot, `${name} slot`).toBe("Shoulders");
      expect(result.bind_type, `${name} bind_type`).toBe("Bind on Pickup");
    }

    // Ring of the Crown must still be classified as a Ring, not a Helm
    const ringOfCrown = categorizeItem(
      "golden_vendor",
      "Ring of the Crown",
      "https://eso-hub.com/storage/icons/gear_breton_ring_a.png",
    );
    expect(ringOfCrown.category).toBe("ring");
    expect(ringOfCrown.type).toBe("Ring");
    expect(ringOfCrown.bind_type).toBe("Bind on Equip");
  });

  it("uses structured HTML/detail context (slot, armorType, sectionHeading) when name lacks slot noun", () => {
    const bySlot = categorizeItem("golden_vendor", "Domihaus", "", {
      slot: "Head",
    });
    expect(bySlot).toEqual({
      category: "helm",
      type: "Monster Helm",
      bind_type: "Bind on Pickup",
      slot: "Head",
    });

    const byArmor = categorizeItem("golden_vendor", "Domihaus", "", {
      armorType: "Heavy",
    });
    expect(byArmor.category).toBe("helm");
    expect(byArmor.type).toBe("Monster Helm");

    const byHeading = categorizeItem("golden_vendor", "Domihaus", "", {
      sectionHeading: "Monster Helms",
    });
    expect(byHeading.category).toBe("helm");
    expect(byHeading.type).toBe("Monster Helm");
  });

  it("parses Golden Vendor HTML for Domihaus's Visage without helm icon token as Monster Helm", () => {
    const html = `
      <main>
        <h2>Golden Vendor - Week 50, 2026</h2>
        <div>2026-12-12 - 2026-12-14</div>
        <div class="flex items-center gap-4 p-4 bg-[#101010]">
          <a href="/en/sets/domihaus" title="Domihaus&#039;s Visage">
            <img src="/storage/icons/gear_domihaus_generic.png" alt="Domihaus icon" />
          </a>
          <a href="/en/sets/domihaus" title="Domihaus&#039;s Visage">Domihaus&#039;s Visage</a>
          <div>100,000 Gold</div>
          <div>200,000 AP</div>
        </div>
      </main>
    `;

    const rotations = parseVendorPageHtml(
      html,
      "golden_vendor",
      "https://eso-hub.com/en/golden-vendor",
    );
    expect(rotations).toHaveLength(1);
    expect(rotations[0].items[0].name).toBe("Domihaus's Visage");
    expect(rotations[0].items[0].category).toBe("helm");
    expect(rotations[0].items[0].type).toBe("Monster Helm");
    expect(rotations[0].items[0].slot).toBe("Head");
    expect(rotations[0].items[0].bind_type).toBe("Bind on Pickup");
  });

  it("reconciles misclassified jewelry fallback items when enriched item details arrive", () => {
    const staleItem = {
      id: "domihaus-0",
      name: "Domihaus",
      category: "jewelry",
      type: "Jewelry",
      slot: "Jewelry",
      bind_type: "Bind on Equip",
      prices: [{ amount: 100000, currency: "gold" as const }],
      item_url: "https://eso-hub.com/en/sets/domihaus",
    };

    const reconciled = reconcileVendorItemWithDetails(staleItem, {
      item_url: "https://eso-hub.com/en/sets/domihaus",
      name: "Domihaus's Visage",
      slot: "Head",
      armor_type: "Heavy",
      bind_type: "Bind on Pickup",
    });

    expect(reconciled.category).toBe("helm");
    expect(reconciled.type).toBe("Monster Helm");
    expect(reconciled.slot).toBe("Head");
    expect(reconciled.armor_type).toBe("Heavy");
    expect(reconciled.bind_type).toBe("Bind on Pickup");
  });

  it("classifies set-only Golden Vendor Domihaus card with undaunted icon and 100k/200k pricing as Monster Helm", () => {
    const liveShapeHtml = `
      <main>
        <h2>Golden Vendor - Week 50, 2026</h2>
        <div>2026-12-12 - 2026-12-14</div>
        <div class="flex items-center gap-4 p-4 bg-[#101010]">
          <a href="https://eso-hub.com/en/sets/domihaus" title="Domihaus">
            <img src="/storage/icons/gear_undauntedminotaur_a.png" alt="Domihaus" />
          </a>
          <a href="https://eso-hub.com/en/sets/domihaus" title="Domihaus">Domihaus</a>
          <div>100,000 Gold</div>
          <div>200,000 AP</div>
        </div>
      </main>
    `;

    const rotations = parseVendorPageHtml(
      liveShapeHtml,
      "golden_vendor",
      "https://eso-hub.com/en/golden-vendor",
    );
    expect(rotations).toHaveLength(1);
    expect(rotations[0].items[0].name).toBe("Domihaus");
    expect(rotations[0].items[0].category).toBe("helm");
    expect(rotations[0].items[0].type).toBe("Monster Helm");
    expect(rotations[0].items[0].slot).toBe("Head");
    expect(rotations[0].items[0].bind_type).toBe("Bind on Pickup");
  });
});
