import type { VendorRotation } from "../scraper";

export type VendorSourceKind = "scrape" | "baseline";
export type VendorSchedule = "weekend" | "tuesday" | "all";

/**
 * Pluggable vendor data source adapter interface.
 * Each source provides rotating vendor inventories for one or more canonical vendor IDs.
 */
export interface VendorSource {
  id: string;
  name: string;
  description: string;
  url: string;
  vendorIds: string[];
  kind: VendorSourceKind;
  schedule: VendorSchedule;
  fetchRotations(fetchFn: typeof fetch): Promise<VendorRotation[]>;
}

export interface VendorSourceState {
  source_id: string;
  enabled: boolean;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  last_count: number;
}

export interface VendorSourceSummary extends VendorSourceState {
  id: string;
  name: string;
  description: string;
  url: string;
  vendor_ids: string[];
  kind: VendorSourceKind;
  schedule: VendorSchedule;
}

export interface SourceSyncOutcome {
  source_id: string;
  name: string;
  kind: VendorSourceKind;
  vendor_ids: string[];
  status: "success" | "empty" | "error" | "skipped";
  rotations_fetched: number;
  rotations_saved: number;
  error?: string;
}
