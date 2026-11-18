import { fetchAndParseVendor, VENDOR_URL_CONFIG } from "../scraperCore";
import type { VendorSchedule, VendorSource } from "./types";

interface EsoHubSourceSpec {
  id: string;
  name: string;
  description: string;
  vendorId: string;
  schedule: VendorSchedule;
}

function createEsoHubSource(spec: EsoHubSourceSpec): VendorSource {
  const url = VENDOR_URL_CONFIG[spec.vendorId]?.url || "https://eso-hub.com/";
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    url,
    vendorIds: [spec.vendorId],
    kind: "scrape",
    schedule: spec.schedule,
    fetchRotations: (fetchFn: typeof fetch) =>
      fetchAndParseVendor(spec.vendorId, fetchFn, url),
  };
}

export const ESOHUB_SOURCES: VendorSource[] = [
  createEsoHubSource({
    id: "esohub-golden-vendor",
    name: "ESO-Hub Golden Vendor",
    description:
      "Scrapes Adhazabi Aba-daro's weekend monster helm/shoulder and PvP jewelry rotations.",
    vendorId: "golden_vendor",
    schedule: "weekend",
  }),
  createEsoHubSource({
    id: "esohub-golden-assistant",
    name: "ESO-Hub The Golden's Assistant",
    description:
      "Scrapes Dalvin Lindres's weekend Cyrodiil overflow gold jewelry inventory.",
    vendorId: "golden_assistant",
    schedule: "weekend",
  }),
  createEsoHubSource({
    id: "esohub-luxury-furnisher",
    name: "ESO-Hub Luxury Furnisher",
    description:
      "Scrapes Zanil Theran's weekend Hollow City luxury furnishing rotations.",
    vendorId: "luxury_furnisher",
    schedule: "weekend",
  }),
  createEsoHubSource({
    id: "esohub-filer-ool",
    name: "ESO-Hub Filer Ool (Infinite Archive)",
    description:
      "Scrapes Filer Ool's Tuesday Infinite Archive rotation (leads, scripts, style pages).",
    vendorId: "filer_ool",
    schedule: "tuesday",
  }),
  createEsoHubSource({
    id: "esohub-tel-var-merchant",
    name: "ESO-Hub IC Tel Var Weekly Merchant",
    description:
      "Scrapes Imperial City Sewers weekly rotating Tel Var Merchant stock.",
    vendorId: "tel_var_merchant",
    schedule: "tuesday",
  }),
  createEsoHubSource({
    id: "esohub-script-vendor",
    name: "ESO-Hub Scholarium Vendor (Chronicler Firandil)",
    description:
      "Scrapes Chronicler Firandil's weekly rotating Scribing scripts and Grimoires.",
    vendorId: "script_vendor",
    schedule: "tuesday",
  }),
];
