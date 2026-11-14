import { create } from "zustand";
import {
  GetWeeklyVendors,
  GetVendorHistory,
  GetVendorWatchlist,
  AddVendorWatchItem,
  RemoveVendorWatchItem,
} from "../../wailsjs/go/main/App";
import { toast } from "react-hot-toast";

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
  prices: VendorItemPrice[];
  icon_url?: string;
  item_url?: string;
  notes?: string;
  is_watched: boolean;
  watch_pattern?: string;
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

  fetchVendors: (forceRefresh?: boolean) => Promise<void>;
  fetchVendorHistory: (vendorId: string, page?: number) => Promise<void>;
  addWatchItem: (pattern: string, vendorId?: string) => Promise<void>;
  removeWatchItem: (idOrPattern: string) => Promise<void>;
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

  addWatchItem: async (pattern: string, vendorId = "") => {
    try {
      const updated = await AddVendorWatchItem(pattern, vendorId);
      set({ watchlist: updated });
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
      toast.success("Watchlist updated");
      get().fetchVendors(false);
    } catch (err: any) {
      toast.error(`Failed to remove watch item: ${err?.message || err}`);
    }
  },
}));
