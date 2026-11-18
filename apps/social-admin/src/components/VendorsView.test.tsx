// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { VendorsView } from "./VendorsView";
import { VendorPurgeModal } from "./vendors/VendorPurgeModal";
import { api, VendorOverviewSummary } from "../api";

// Silence React 18 act() environment warning in jsdom
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const MOCK_VENDORS: VendorOverviewSummary[] = [
  {
    vendor_id: "golden_vendor",
    name: "Adhazabi Aba-daro",
    title: "The Golden",
    location: "Alliance Border Gates",
    zone: "Cyrodiil",
    schedule: "weekend",
    rotation_count: 3,
    current_rotation_id: "2026-W46",
    current_item_count: 2,
    current_start_time: "2026-11-13T00:00:00Z",
    current_end_time: "2026-11-16T12:00:00Z",
    last_updated_at: "2026-11-14T00:00:00Z",
    source_url: "https://eso-hub.com/en/golden-vendor",
    source_mode: "live",
    is_active: true,
    enabled_sources_count: 1,
  },
  {
    vendor_id: "tel_var_merchant",
    name: "Tel Var Equipment Merchant",
    title: "Tel Var Merchant",
    location: "Alliance Sewer Bases",
    zone: "Imperial City Sewers",
    schedule: "tuesday",
    rotation_count: 1,
    current_rotation_id: "2026-W46",
    current_item_count: 1,
    current_start_time: "2026-11-10T10:00:00Z",
    current_end_time: "2026-11-17T10:00:00Z",
    last_updated_at: "2026-11-14T00:00:00Z",
    source_url: "https://eso-hub.com/en/weekly-ic-tel-var-merchant",
    source_mode: "live",
    is_active: true,
    enabled_sources_count: 1,
  },
];

describe("VendorsView & VendorPurgeModal", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders vendor overview, sources toggle, and triggers refresh", async () => {
    vi.spyOn(api, "getVendorOverview").mockResolvedValue({
      total_rotations: 4,
      total_item_details: 12,
      purge_hold_until: "2099-01-01T00:05:00Z",
      purge_hold_active: true,
      last_sync_result: null,
      vendors: MOCK_VENDORS,
    });
    vi.spyOn(api, "getVendorRotations").mockResolvedValue({
      rotations: [
        {
          vendor_id: "golden_vendor",
          rotation_id: "2026-W46",
          start_time: "2026-11-13T00:00:00Z",
          end_time: "2026-11-16T12:00:00Z",
          items: [
            {
              id: "zaan-helm",
              name: "Zaan's Helm",
              category: "helm",
              prices: [{ amount: 100000, currency: "gold" }],
              is_new_to_vendor: false,
              total_appearances: 7,
            },
          ],
          item_count: 1,
          source_url: "https://eso-hub.com/en/golden-vendor",
          updated_at: "2026-11-14T00:00:00Z",
        },
      ],
      total: 1,
      limit: 20,
      cursor: 0,
      next_cursor: null,
    });
    vi.spyOn(api, "getVendorSources").mockResolvedValue({
      sources: [
        {
          id: "esohub-tel-var-merchant",
          source_id: "esohub-tel-var-merchant",
          name: "ESO-Hub IC Tel Var Weekly Merchant",
          description: "Scrapes Imperial City Sewers Tel Var stock.",
          url: "https://eso-hub.com/en/weekly-ic-tel-var-merchant",
          vendor_ids: ["tel_var_merchant"],
          kind: "scrape",
          schedule: "tuesday",
          enabled: true,
          last_run_at: "2026-11-14T00:00:00Z",
          last_status: "success",
          last_error: null,
          last_count: 1,
        },
      ],
      baseline_catalog_rotations: 10,
      purge_hold_until: null,
      last_sync_result: null,
    });
    vi.spyOn(api, "getVendorAudit").mockResolvedValue({
      entries: [
        {
          id: 1,
          action: "refresh",
          scope: "all",
          detail: { synced: 4 },
          actor: "admin-token",
          created_at: "2026-11-14T00:00:00Z",
        },
      ],
      total: 1,
    });
    const toggleSpy = vi.spyOn(api, "toggleVendorSource").mockResolvedValue({
      success: true,
      source: {
        id: "esohub-tel-var-merchant",
        source_id: "esohub-tel-var-merchant",
        name: "ESO-Hub IC Tel Var Weekly Merchant",
        description: "Scrapes Imperial City Sewers Tel Var stock.",
        url: "https://eso-hub.com/en/weekly-ic-tel-var-merchant",
        vendor_ids: ["tel_var_merchant"],
        kind: "scrape",
        schedule: "tuesday",
        enabled: false,
        last_run_at: null,
        last_status: null,
        last_error: null,
        last_count: 0,
      },
    });

    await act(async () => {
      root.render(<VendorsView />);
    });

    expect(container.textContent).toContain("Weekly Vendor Rests");
    expect(container.textContent).toContain("Purge Hold Active");
    expect(container.textContent).toContain("Adhazabi Aba-daro");
    expect(container.textContent).toContain("Tel Var Equipment Merchant");

    // Switch to Data Sources tab and toggle source
    const sourcesBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Data Sources"),
    );
    expect(sourcesBtn).toBeDefined();
    await act(async () => {
      sourcesBtn!.click();
    });

    expect(container.textContent).toContain(
      "ESO-Hub IC Tel Var Weekly Merchant",
    );
    const toggleBtn = container.querySelector(
      'button[aria-label="Disable ESO-Hub IC Tel Var Weekly Merchant"]',
    ) as HTMLButtonElement | null;
    expect(toggleBtn).not.toBeNull();

    await act(async () => {
      toggleBtn!.click();
    });
    expect(toggleSpy).toHaveBeenCalledWith("esohub-tel-var-merchant", false);
  });

  it("gates VendorPurgeModal submit button behind exact confirmation string", async () => {
    const purgeSpy = vi.spyOn(api, "purgeVendors").mockResolvedValue({
      success: true,
      scope: "all",
      deleted_count: 5,
      purge_hold_until: "2099-01-01T00:05:00Z",
      timestamp: "2099-01-01T00:00:00Z",
    });
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <VendorPurgeModal
          isOpen={true}
          vendors={MOCK_VENDORS}
          totalRotations={4}
          totalItemDetails={12}
          onClose={onClose}
          onSuccess={onSuccess}
        />,
      );
    });

    const submitBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Confirm Purge"),
    ) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const input = container.querySelector(
      "#purge-confirm-input",
    ) as HTMLInputElement;

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      setter?.call(input, "PURGE_VENDORS");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(submitBtn.disabled).toBe(false);

    const form = container.querySelector("form") as HTMLFormElement;
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

    expect(purgeSpy).toHaveBeenCalledWith({
      scope: "all",
      confirm: "PURGE_VENDORS",
    });
    expect(onSuccess).toHaveBeenCalled();
  });
});
