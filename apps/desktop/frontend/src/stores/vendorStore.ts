import { create } from "zustand";
import {
  GetWeeklyVendors,
  GetVendorHistory,
  GetVendorWatchlist,
  AddVendorWatchItem,
  RemoveVendorWatchItem,
  GetVendorItemDetails,
  ToggleManualItemOwnership,
} from "../../wailsjs/go/main/App";
import { toast } from "react-hot-toast";

export interface OwnershipStatus {
  status: "unowned" | "collected" | "in_inventory" | "learned" | "owned";
  source?: string;
  detail?: string;
}

export interface VendorItemPrice {
  amount: number;
  currency: "gold" | "alliance_points" | "tel_var" | "archival_fortunes";
}

export interface VendorViewItem {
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
  is_watched: boolean;
  watch_pattern?: string;

  // Enriched tooltip details
  description?: string;
  bonuses?: string[];
  dimensions?: string;
  source_info?: string;
  armor_type?: string;

  // Newness & Debut
  is_new_to_vendor?: boolean;
  total_appearances?: number;
  last_seen_at?: string;
  is_new_in_eso?: boolean;
  release_patch?: string;

  // Ownership
  ownership?: OwnershipStatus;
}

export interface VendorScheduleStatus {
  vendor_id: string;
  is_active: boolean;
  current_cycle_start: string;
  current_cycle_end: string;
  next_reset_time: string;
  remaining: number;
  formatted_duration: string;
}

export interface VendorMetadata {
  id: string;
  name: string;
  title: string;
  location: string;
  zone: string;
  schedule: "weekend" | "tuesday";
  currencies: string[];
  description: string;
}

export interface VendorCardData {
  metadata: VendorMetadata;
  status: VendorScheduleStatus;
  rotation?: {
    vendor_id: string;
    rotation_id: string;
    start_time: string;
    end_time: string;
    items: VendorViewItem[];
    source_url?: string;
    updated_at: string;
  };
}

export interface VendorWatchItem {
  id: string;
  pattern: string;
  vendor_id?: string;
  created_at: string;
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

interface VendorState {
  vendors: VendorCardData[];
  watchlist: VendorWatchItem[];
  watchlistMatchCount: number;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  cachedAt: string | null;
  historyByVendor: Record<string, any[]>;
  isLoadingHistory: boolean;
  itemDetailsByUrl: Record<string, VendorItemDetails>;
  loadingDetailsByUrl: Record<string, boolean>;

  fetchVendors: (forceRefresh?: boolean) => Promise<void>;
  fetchVendorHistory: (vendorId: string, page?: number) => Promise<void>;
  fetchItemDetails: (itemUrl: string) => Promise<VendorItemDetails | null>;
  addWatchItem: (pattern: string, vendorId?: string) => Promise<void>;
  removeWatchItem: (idOrPattern: string) => Promise<void>;
  toggleManualOwnership: (itemName: string, owned: boolean) => Promise<void>;
}

export const useVendorStore = create<VendorState>((set, get) => ({
  vendors: [],
  watchlist: [],
  watchlistMatchCount: 0,
  isLoading: false,
  isRefreshing: false,
  error: null,
  cachedAt: null,
  historyByVendor: {},
  isLoadingHistory: false,
  itemDetailsByUrl: {},
  loadingDetailsByUrl: {},

  fetchVendors: async (forceRefresh = false) => {
    if (forceRefresh) {
      set({ isRefreshing: true, error: null });
    } else {
      set({ isLoading: true, error: null });
    }

    try {
      const resp = await GetWeeklyVendors(forceRefresh);
      if (resp) {
        set({
          vendors: resp.vendors || [],
          watchlist: resp.watchlist || [],
          watchlistMatchCount: resp.watchlist_match_count || 0,
          cachedAt: resp.cached_at || null,
          isLoading: false,
          isRefreshing: false,
        });
      }
    } catch (err: any) {
      set({
        error: err?.message || String(err),
        isLoading: false,
        isRefreshing: false,
      });
    }
  },

  fetchVendorHistory: async (vendorId: string, page = 1) => {
    set({ isLoadingHistory: true });
    try {
      const history = await GetVendorHistory(vendorId, page);
      set((state) => ({
        historyByVendor: {
          ...state.historyByVendor,
          [vendorId]: history || [],
        },
        isLoadingHistory: false,
      }));
    } catch (err: any) {
      set({ isLoadingHistory: false });
      const msg = err?.message || String(err);
      if (msg.includes("404") || msg.includes("not found")) {
        set((state) => ({
          historyByVendor: {
            ...state.historyByVendor,
            [vendorId]: [],
          },
        }));
      } else {
        toast.error(`Failed to load vendor history: ${msg}`);
      }
    }
  },

  fetchItemDetails: async (itemUrl: string) => {
    if (!itemUrl) return null;
    const existing = get().itemDetailsByUrl[itemUrl];
    if (existing) return existing;
    if (get().loadingDetailsByUrl[itemUrl]) return null;

    set((state) => ({
      loadingDetailsByUrl: { ...state.loadingDetailsByUrl, [itemUrl]: true },
    }));

    try {
      const details = await GetVendorItemDetails(itemUrl);
      if (details) {
        set((state) => ({
          itemDetailsByUrl: { ...state.itemDetailsByUrl, [itemUrl]: details },
          loadingDetailsByUrl: { ...state.loadingDetailsByUrl, [itemUrl]: false },
        }));
        return details;
      }
    } catch {
      // Graceful fallback
    }

    set((state) => ({
      loadingDetailsByUrl: { ...state.loadingDetailsByUrl, [itemUrl]: false },
    }));
    return null;
  },

  addWatchItem: async (pattern: string, vendorId = "") => {
    try {
      const updated = await AddVendorWatchItem(pattern, vendorId);
      set({ watchlist: updated });

      // Immediate optimistic update on history items
      const cleanP = pattern.toLowerCase();
      set((state) => {
        const nextHist = { ...state.historyByVendor };
        for (const vKey of Object.keys(nextHist)) {
          nextHist[vKey] = (nextHist[vKey] || []).map((rot: any) => ({
            ...rot,
            items: (rot.items || []).map((it: any) => {
              const matches =
                it.name?.toLowerCase().includes(cleanP) ||
                it.set_name?.toLowerCase().includes(cleanP) ||
                it.category?.toLowerCase().includes(cleanP);
              return matches ? { ...it, is_watched: true, watch_pattern: pattern } : it;
            }),
          }));
        }
        return { historyByVendor: nextHist };
      });

      toast.success(`Watching "${pattern}" for weekly resets`);
      get().fetchVendors(false);
    } catch (err: any) {
      toast.error(`Failed to add watch item: ${err?.message || err}`);
    }
  },

  removeWatchItem: async (idOrPattern: string) => {
    try {
      const updated = await RemoveVendorWatchItem(idOrPattern);
      set({ watchlist: updated });

      // Immediate optimistic update on history items
      const cleanP = idOrPattern.toLowerCase();
      set((state) => {
        const nextHist = { ...state.historyByVendor };
        for (const vKey of Object.keys(nextHist)) {
          nextHist[vKey] = (nextHist[vKey] || []).map((rot: any) => ({
            ...rot,
            items: (rot.items || []).map((it: any) => {
              if (
                it.watch_pattern?.toLowerCase() === cleanP ||
                it.name?.toLowerCase() === cleanP
              ) {
                return { ...it, is_watched: false, watch_pattern: undefined };
              }
              return it;
            }),
          }));
        }
        return { historyByVendor: nextHist };
      });

      toast.success("Watchlist updated");
      get().fetchVendors(false);
    } catch (err: any) {
      toast.error(`Failed to remove watch item: ${err?.message || err}`);
    }
  },

  toggleManualOwnership: async (itemName: string, owned: boolean) => {
    try {
      await ToggleManualItemOwnership(itemName, owned);

      // Optimistically update item ownership in memory
      const norm = itemName.trim().toLowerCase();
      const updatedStatus: OwnershipStatus = owned
        ? { status: "owned", source: "Manual", detail: "Manually marked as owned" }
        : { status: "unowned" };

      set((state) => {
        const nextVendors = state.vendors.map((card) => {
          if (!card.rotation) return card;
          return {
            ...card,
            rotation: {
              ...card.rotation,
              items: card.rotation.items.map((it) => {
                if (it.name?.trim().toLowerCase() === norm || it.set_name?.trim().toLowerCase() === norm) {
                  return { ...it, ownership: updatedStatus };
                }
                return it;
              }),
            },
          };
        });

        const nextHist = { ...state.historyByVendor };
        for (const vKey of Object.keys(nextHist)) {
          nextHist[vKey] = (nextHist[vKey] || []).map((rot: any) => ({
            ...rot,
            items: (rot.items || []).map((it: any) => {
              if (it.name?.trim().toLowerCase() === norm || it.set_name?.trim().toLowerCase() === norm) {
                return { ...it, ownership: updatedStatus };
              }
              return it;
            }),
          }));
        }

        return { vendors: nextVendors, historyByVendor: nextHist };
      });

      toast.success(owned ? `Marked "${itemName}" as owned` : `Marked "${itemName}" as unowned`);
      get().fetchVendors(false);
    } catch (err: any) {
      toast.error(`Failed to update ownership: ${err?.message || err}`);
    }
  },
}));
