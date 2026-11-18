// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  api,
  getStoredToken,
  setStoredToken,
  getApiBaseUrl,
  setApiBaseUrl,
} from "./api";

describe("Admin API Client", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("stores and retrieves admin token from sessionStorage", () => {
    expect(getStoredToken()).toBe("");
    setStoredToken("test-admin-token-xyz");
    expect(getStoredToken()).toBe("test-admin-token-xyz");
    setStoredToken("");
    expect(getStoredToken()).toBe("");
  });

  it("allows setting and reading custom API base URL", () => {
    setApiBaseUrl("http://localhost:8787");
    expect(getApiBaseUrl()).toBe("http://localhost:8787");
    setApiBaseUrl("");
    expect(getApiBaseUrl()).toBe(
      "https://apps.bherville.com/mundus/admin/api/v1",
    );
  });

  it("sends Authorization, X-Admin-Token headers, and credentials: 'include' with requests", async () => {
    setStoredToken("secret-token");
    setApiBaseUrl("https://apps.bherville.com/mundus/admin/api");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: {
        get: (h: string) =>
          h.toLowerCase() === "content-type" ? "application/json" : null,
      },
      json: async () => ({ stats: { total_users: 42, total_shares: 10 } }),
    });
    global.fetch = mockFetch;

    const res = await api.getStats();
    expect(res.stats.total_users).toBe(42);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [calledUrl, options] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe(
      "https://apps.bherville.com/mundus/admin/api/admin/stats",
    );
    expect(options.credentials).toBe("include");
    expect(options.headers["Authorization"]).toBe("Bearer secret-token");
    expect(options.headers["X-Admin-Token"]).toBe("secret-token");
  });

  it("formats user query parameters properly", async () => {
    setStoredToken("secret-token");
    setApiBaseUrl("https://apps.bherville.com/mundus/admin/api");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: {
        get: () => "application/json",
      },
      json: async () => ({ users: [], total: 0 }),
    });
    global.fetch = mockFetch;

    await api.getUsers({ q: "alice", limit: 25, offset: 50 });
    const [calledUrl] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe(
      "https://apps.bherville.com/mundus/admin/api/admin/users?q=alice&limit=25&offset=50",
    );
  });

  it("throws descriptive error when API returns non-200", async () => {
    setStoredToken("bad-token");
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: {
        get: () => "application/json",
      },
      json: async () => ({ error: "Unauthorized: Invalid Admin token" }),
    });
    global.fetch = mockFetch;

    await expect(api.getStats()).rejects.toThrow(
      "Unauthorized: Invalid Admin token",
    );
  });

  it("calls vendor admin endpoints with proper paths, methods, and query params", async () => {
    setStoredToken("secret-token");
    setApiBaseUrl("https://apps.bherville.com/mundus/admin/api/v1");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ success: true, rotations: [], total: 0 }),
    });
    global.fetch = mockFetch;

    await api.getVendorOverview();
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://apps.bherville.com/mundus/admin/api/v1/admin/vendors/overview",
    );

    await api.getVendorRotations({
      vendor_id: "tel_var_merchant",
      from: "2026-11-01",
      limit: 20,
      cursor: 20,
    });
    expect(mockFetch.mock.calls[1][0]).toBe(
      "https://apps.bherville.com/mundus/admin/api/v1/admin/vendors/rotations?vendor_id=tel_var_merchant&from=2026-11-01&limit=20&cursor=20",
    );

    await api.toggleVendorSource("esohub-script-vendor", false);
    expect(mockFetch.mock.calls[2][0]).toBe(
      "https://apps.bherville.com/mundus/admin/api/v1/admin/vendors/sources/esohub-script-vendor",
    );
    expect(mockFetch.mock.calls[2][1].method).toBe("PATCH");
    expect(mockFetch.mock.calls[2][1].body).toBe(
      JSON.stringify({ enabled: false }),
    );

    await api.purgeVendors({
      scope: "rotation",
      vendor_id: "golden_vendor",
      rotation_id: "2026-W46",
      confirm: "golden_vendor:2026-W46",
    });
    expect(mockFetch.mock.calls[3][0]).toBe(
      "https://apps.bherville.com/mundus/admin/api/v1/admin/vendors/purge",
    );
    expect(mockFetch.mock.calls[3][1].method).toBe("POST");
  });
});
