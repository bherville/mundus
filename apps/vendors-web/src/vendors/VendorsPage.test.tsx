// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { MundusAccountProvider, MundusWebClient } from "@mundus/web-auth";
import { VendorsPage } from "./VendorsPage";
import * as vendorApi from "./vendorApi";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe("VendorsPage", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.history.replaceState(null, "", "/mundus/vendors/");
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

  it("renders current inventory, filters by search query, and switches to historical rotations", async () => {
    vi.spyOn(vendorApi, "fetchCurrentVendors").mockResolvedValue([
      {
        vendor_id: "golden_vendor",
        rotation_id: "2026-W46",
        start_time: "2026-11-13T00:00:00Z",
        end_time: "2026-11-16T12:00:00Z",
        source_url: "https://eso-hub.com/en/golden-vendor",
        items: [
          {
            id: "zaan-helm",
            name: "Zaan's Helm",
            category: "helm",
            set_name: "Zaan",
            slot: "Monster Helm",
            quality: "Legendary",
            prices: [{ amount: 100000, currency: "gold" }],
            is_new_to_vendor: false,
            total_appearances: 7,
          },
          {
            id: "iceheart-shoulders",
            name: "Iceheart's Epaulets",
            category: "shoulders",
            set_name: "Iceheart",
            slot: "Monster Shoulders",
            quality: "Legendary",
            prices: [{ amount: 200000, currency: "alliance_points" }],
            is_new_to_vendor: true,
          },
        ],
      },
    ]);

    const histSpy = vi
      .spyOn(vendorApi, "fetchVendorHistory")
      .mockResolvedValue([
        {
          vendor_id: "golden_vendor",
          rotation_id: "2026-W45",
          start_time: "2026-11-06T00:00:00Z",
          end_time: "2026-11-09T12:00:00Z",
          items: [
            {
              id: "valkyn-helm",
              name: "Valkyn Skoria's Helm",
              category: "helm",
              prices: [{ amount: 100000, currency: "gold" }],
              last_seen_at: "2025-10-01T00:00:00Z",
              total_appearances: 9,
            },
          ],
        },
      ]);

    await act(async () => {
      root.render(<VendorsPage />);
    });

    expect(container.textContent).toContain("Mundus Weekly Vendor Rests");
    expect(container.textContent).toContain("Zaan's Helm");
    expect(container.textContent).toContain("Iceheart's Epaulets");

    // Search for Iceheart
    const searchInput = container.querySelector(
      'input[aria-label="Search items or sets"]',
    ) as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      setter?.call(searchInput, "Iceheart");
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      searchInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).toContain("Iceheart's Epaulets");
    expect(container.textContent).not.toContain("Zaan's Helm");

    // Clear filters
    const clearBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Clear all filters"),
    );
    await act(async () => {
      clearBtn?.click();
    });

    // Switch to Historical Rotations
    const histBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Historical Rotations"),
    );
    await act(async () => {
      histBtn!.click();
    });

    expect(histSpy).toHaveBeenCalledWith("golden_vendor");
    expect(container.textContent).toContain("Valkyn Skoria's Helm");
  });

  it("renders empty and error states gracefully", async () => {
    vi.spyOn(vendorApi, "fetchCurrentVendors").mockRejectedValueOnce(
      new Error("Network error"),
    );

    await act(async () => {
      root.render(<VendorsPage />);
    });

    expect(container.textContent).toContain("Network error");
    expect(container.textContent).toContain("Retry");

    vi.spyOn(vendorApi, "fetchCurrentVendors").mockResolvedValueOnce([]);
    const retryBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Retry"),
    );
    await act(async () => {
      retryBtn!.click();
    });

    expect(container.textContent).toContain(
      "No vendor inventory is currently published.",
    );
  });

  it("displays signed-in account handle and syncs timezone preferences", async () => {
    vi.spyOn(vendorApi, "fetchCurrentVendors").mockResolvedValueOnce([]);
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/mundus/api/v1/account/session")) {
          return new Response(
            JSON.stringify({
              authenticated: true,
              account: { userId: "u-1", handle: "vestige" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (
          url.endsWith("/mundus/api/v1/account/preferences") &&
          init?.method === "PATCH"
        ) {
          const body = JSON.parse(String(init.body));
          return new Response(
            JSON.stringify({
              timezone:
                body.preferences?.vendors?.timezone ?? "America/New_York",
              time_format: "12h",
              preferences: {
                vendors: {
                  timezone:
                    body.preferences?.vendors?.timezone ?? "America/New_York",
                  timeFormat: "12h",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            timezone: "Europe/Berlin",
            time_format: "24h",
            preferences: {
              vendors: { timezone: "Europe/Berlin", timeFormat: "24h" },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    );

    const client = new MundusWebClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await act(async () => {
      root.render(
        <MundusAccountProvider client={client}>
          <VendorsPage />
        </MundusAccountProvider>,
      );
    });

    expect(container.textContent).toContain("@vestige");
    expect(container.textContent).toContain("Synced");

    const select = container.querySelector(
      "#vendors-timezone-select",
    ) as HTMLSelectElement;
    expect(select.value).toBe("Europe/Berlin");

    await act(async () => {
      select.value = "America/New_York";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/mundus/api/v1/account/preferences",
      expect.objectContaining({ method: "PATCH" }),
    );
  });
});
