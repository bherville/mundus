import { describe, it, expect } from "vitest";
import {
  DEFAULT_FILTER_STATE,
  extractFilterFacets,
  filterVendorItems,
  parseFiltersFromSearch,
  serializeFiltersToSearch,
} from "./filters";
import type { VendorItem, VendorRotation } from "./types";

const SAMPLE_ITEMS: VendorItem[] = [
  {
    id: "zaan-helm",
    name: "Zaan's Helm",
    category: "helm",
    set_name: "Zaan",
    slot: "Monster Helm",
    quality: "Legendary",
    prices: [
      { amount: 100000, currency: "gold" },
      { amount: 200000, currency: "alliance_points" },
    ],
    is_new_to_vendor: false,
  },
  {
    id: "pa-box",
    name: "Powerful Assault Lockbox",
    category: "lockbox",
    set_name: "Powerful Assault",
    slot: "Set Lockbox",
    quality: "Epic",
    prices: [{ amount: 10000, currency: "tel_var" }],
    is_new_to_vendor: true,
  },
  {
    id: "script-magic",
    name: "Focus Script: Magic Damage",
    category: "script",
    slot: "Focus Script",
    quality: "Superior",
    prices: [{ amount: 10000, currency: "gold" }],
    is_new_in_eso: true,
  },
];

describe("vendors-web filters", () => {
  it("filters by query, category, quality, currency, slot, and newOnly", () => {
    expect(
      filterVendorItems(SAMPLE_ITEMS, {
        ...DEFAULT_FILTER_STATE,
        query: "zaan",
      }).map((i) => i.id),
    ).toEqual(["zaan-helm"]);

    expect(
      filterVendorItems(SAMPLE_ITEMS, {
        ...DEFAULT_FILTER_STATE,
        currency: "tel_var",
      }).map((i) => i.id),
    ).toEqual(["pa-box"]);

    expect(
      filterVendorItems(SAMPLE_ITEMS, {
        ...DEFAULT_FILTER_STATE,
        quality: "Superior",
      }).map((i) => i.id),
    ).toEqual(["script-magic"]);

    expect(
      filterVendorItems(SAMPLE_ITEMS, {
        ...DEFAULT_FILTER_STATE,
        slotOrArmor: "Focus Script",
      }).map((i) => i.id),
    ).toEqual(["script-magic"]);

    expect(
      filterVendorItems(SAMPLE_ITEMS, {
        ...DEFAULT_FILTER_STATE,
        newOnly: true,
      }).map((i) => i.id),
    ).toEqual(["pa-box", "script-magic"]);
  });

  it("round-trips filter state through URL query strings", () => {
    const state = {
      view: "history" as const,
      vendor: "tel_var_merchant",
      query: "assault",
      category: "lockbox",
      quality: "Epic",
      currency: "tel_var",
      slotOrArmor: "Set Lockbox",
      newOnly: true,
    };
    const qs = serializeFiltersToSearch(state);
    expect(qs).toContain("view=history");
    expect(qs).toContain("vendor=tel_var_merchant");
    expect(qs).toContain("new=1");
    expect(parseFiltersFromSearch(qs)).toEqual(state);
    expect(parseFiltersFromSearch("")).toEqual(DEFAULT_FILTER_STATE);
  });

  it("extracts dynamic facets from rotations", () => {
    const rots: VendorRotation[] = [
      {
        vendor_id: "golden_vendor",
        rotation_id: "2026-W46",
        start_time: "2026-11-13T00:00:00Z",
        end_time: "2026-11-16T12:00:00Z",
        items: SAMPLE_ITEMS,
      },
    ];
    const facets = extractFilterFacets(rots);
    expect(facets.categories).toEqual(["helm", "lockbox", "script"]);
    expect(facets.qualities).toEqual(["Epic", "Legendary", "Superior"]);
    expect(facets.currencies).toEqual(["alliance_points", "gold", "tel_var"]);
    expect(facets.slotsAndArmor).toContain("Focus Script");
  });
});
