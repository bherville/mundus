import { getBaselineVendorRotations } from "../vendorData";
import type { VendorSource } from "./types";

export const baselineCatalogSource: VendorSource = {
  id: "mundus-baseline-catalog",
  name: "Mundus Baseline Catalog",
  description:
    "Curated offline baseline and fallback catalog covering all six weekly ESO vendors.",
  url: "baseline://mundus-catalog",
  vendorIds: [
    "golden_vendor",
    "golden_assistant",
    "luxury_furnisher",
    "filer_ool",
    "tel_var_merchant",
    "script_vendor",
  ],
  kind: "baseline",
  schedule: "all",
  async fetchRotations() {
    return getBaselineVendorRotations();
  },
};
