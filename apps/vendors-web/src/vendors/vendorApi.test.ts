// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  fetchCurrentVendors,
  fetchItemDetails,
  fetchVendorHistory,
} from "./vendorApi";

describe("vendors-web API client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches current vendors, history, and item details from the Mundus API", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { vendor_id: "golden_vendor", rotation_id: "2026-W46", items: [] },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { vendor_id: "tel_var_merchant", rotation_id: "2026-W45", items: [] },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          item_url: "https://eso-hub.com/en/sets/zaans",
          name: "Zaan",
          updated_at: "2026-11-14T00:00:00Z",
        }),
      });
    global.fetch = mockFetch as any;

    const base = "https://apps.bherville.com/mundus/api/v1/vendors";
    const cur = await fetchCurrentVendors(base);
    expect(cur).toHaveLength(1);
    expect(mockFetch.mock.calls[0][0]).toBe(`${base}/current`);

    const hist = await fetchVendorHistory("tel_var_merchant", base);
    expect(hist).toHaveLength(1);
    expect(mockFetch.mock.calls[1][0]).toBe(`${base}/history/tel_var_merchant`);

    const details = await fetchItemDetails(
      "https://eso-hub.com/en/sets/zaans",
      base,
    );
    expect(details.name).toBe("Zaan");
    expect(mockFetch.mock.calls[2][0]).toBe(
      `${base}/item-details?url=${encodeURIComponent("https://eso-hub.com/en/sets/zaans")}`,
    );
  });

  it("throws descriptive error when API responds with failure status", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: "Upstream unavailable" }),
    }) as any;

    await expect(
      fetchCurrentVendors("https://apps.bherville.com/mundus/api/v1/vendors"),
    ).rejects.toThrow("Upstream unavailable");
  });
});
