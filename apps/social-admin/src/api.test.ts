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
});
