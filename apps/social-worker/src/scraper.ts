/**
 * Dynamic Weekly Vendor Scraper & Synchronizer for Mundus
 */

export * from "./scraperCore";
export {
  syncAllVendors,
  SOURCE_REGISTRY,
  getSourceById,
  listSourcesWithState,
  setSourceEnabled,
  isBaselineSourceEnabled,
  type SyncVendorsOptions,
  type SyncVendorsResult,
} from "./sources/registry";
export type {
  VendorSource,
  VendorSourceKind,
  VendorSchedule,
  VendorSourceState,
  VendorSourceSummary,
  SourceSyncOutcome,
} from "./sources/types";
