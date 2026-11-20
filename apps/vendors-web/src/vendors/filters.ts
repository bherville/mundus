import type { VendorItem, VendorRotation } from "./types";

export interface VendorFilterState {
  view: "current" | "history";
  vendor: string;
  query: string;
  category: string;
  quality: string;
  currency: string;
  slotOrArmor: string;
  newOnly: boolean;
}

export const DEFAULT_FILTER_STATE: VendorFilterState = {
  view: "current",
  vendor: "all",
  query: "",
  category: "all",
  quality: "all",
  currency: "all",
  slotOrArmor: "all",
  newOnly: false,
};

export function parseFiltersFromSearch(search: string): VendorFilterState {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const viewParam = params.get("view");
  return {
    view: viewParam === "history" ? "history" : "current",
    vendor: params.get("vendor") || "all",
    query: params.get("q") || "",
    category: params.get("category") || "all",
    quality: params.get("quality") || "all",
    currency: params.get("currency") || "all",
    slotOrArmor: params.get("slot") || "all",
    newOnly: params.get("new") === "1" || params.get("new") === "true",
  };
}

export function serializeFiltersToSearch(state: VendorFilterState): string {
  const params = new URLSearchParams();
  if (state.view !== "current") params.set("view", state.view);
  if (state.vendor !== "all") params.set("vendor", state.vendor);
  if (state.query.trim()) params.set("q", state.query.trim());
  if (state.category !== "all") params.set("category", state.category);
  if (state.quality !== "all") params.set("quality", state.quality);
  if (state.currency !== "all") params.set("currency", state.currency);
  if (state.slotOrArmor !== "all") params.set("slot", state.slotOrArmor);
  if (state.newOnly) params.set("new", "1");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function detectItemQuality(name: string, category?: string): string {
  const lower = name.toLowerCase();
  const cat = (category || "").toLowerCase();
  if (lower.includes("recipe") || cat.includes("recipe")) return "Epic";
  if (cat.includes("script") || lower.includes("script:")) return "Superior";
  return "Legendary";
}

export function filterVendorItems(
  items: VendorItem[],
  state: VendorFilterState,
): VendorItem[] {
  const q = state.query.trim().toLowerCase();

  return items.filter((item) => {
    if (q) {
      const hay = [
        item.name,
        item.set_name || "",
        item.category || "",
        item.slot || "",
        item.description || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (state.category !== "all") {
      if (
        (item.category || "").toLowerCase() !== state.category.toLowerCase()
      ) {
        return false;
      }
    }

    if (state.quality !== "all") {
      const qVal = item.quality || detectItemQuality(item.name, item.category);
      if (qVal.toLowerCase() !== state.quality.toLowerCase()) {
        return false;
      }
    }

    if (state.currency !== "all") {
      const matchesCurrency = (item.prices || []).some(
        (p) => p.currency.toLowerCase() === state.currency.toLowerCase(),
      );
      if (!matchesCurrency) return false;
    }

    if (state.slotOrArmor !== "all") {
      const target = state.slotOrArmor.toLowerCase();
      const slot = (item.slot || "").toLowerCase();
      const armor = (item.armor_type || "").toLowerCase();
      if (slot !== target && armor !== target) {
        return false;
      }
    }

    if (state.newOnly) {
      if (!item.is_new_to_vendor && !item.is_new_in_eso) {
        return false;
      }
    }

    return true;
  });
}

export interface FilterFacets {
  categories: string[];
  qualities: string[];
  currencies: string[];
  slotsAndArmor: string[];
}

export function extractFilterFacets(rotations: VendorRotation[]): FilterFacets {
  const categories = new Set<string>();
  const qualities = new Set<string>();
  const currencies = new Set<string>();
  const slotsAndArmor = new Set<string>();

  for (const rot of rotations) {
    for (const item of rot.items || []) {
      if (item.category) categories.add(item.category);
      qualities.add(
        item.quality || detectItemQuality(item.name, item.category),
      );
      for (const p of item.prices || []) {
        currencies.add(p.currency);
      }
      if (item.slot) slotsAndArmor.add(item.slot);
      if (item.armor_type) slotsAndArmor.add(item.armor_type);
    }
  }

  return {
    categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    qualities: Array.from(qualities).sort((a, b) => a.localeCompare(b)),
    currencies: Array.from(currencies).sort((a, b) => a.localeCompare(b)),
    slotsAndArmor: Array.from(slotsAndArmor).sort((a, b) => a.localeCompare(b)),
  };
}
