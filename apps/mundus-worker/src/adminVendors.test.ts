import { describe, it, expect, beforeEach, vi } from "vitest";
import worker from "./index";

class VendorMockD1 {
  tables: {
    vendor_rotations: any[];
    vendor_item_details: any[];
    vendor_sources: any[];
    vendor_admin_audit: any[];
    vendor_admin_state: any[];
    users: any[];
    shares: any[];
    friendships: any[];
    blocks: any[];
    recovery_codes: any[];
  } = {
    vendor_rotations: [],
    vendor_item_details: [],
    vendor_sources: [],
    vendor_admin_audit: [],
    vendor_admin_state: [],
    users: [],
    shares: [],
    friendships: [],
    blocks: [],
    recovery_codes: [],
  };
  private auditId = 1;

  prepare(sql: string) {
    return new VendorMockStatement(this, sql);
  }
}

class VendorMockStatement {
  private params: any[] = [];
  constructor(
    private db: VendorMockD1,
    private sql: string,
  ) {}

  bind(...args: any[]) {
    this.params = args;
    return this;
  }

  async first() {
    const s = this.sql.trim();
    if (s.includes("SELECT COUNT(*) as count FROM vendor_item_details")) {
      return { count: this.db.tables.vendor_item_details.length };
    }
    if (s.includes("SELECT value FROM vendor_admin_state WHERE key = ?")) {
      const row = this.db.tables.vendor_admin_state.find(
        (r) => r.key === this.params[0],
      );
      return row ? { value: row.value } : null;
    }
    if (s.includes("FROM vendor_item_details WHERE item_url = ?")) {
      return (
        this.db.tables.vendor_item_details.find(
          (r) => r.item_url === this.params[0],
        ) || null
      );
    }
    return null;
  }

  async all() {
    const s = this.sql.trim();
    if (s.includes("FROM vendor_rotations")) {
      let rows = [...this.db.tables.vendor_rotations];
      if (s.includes("WHERE vendor_id = ?")) {
        rows = rows.filter(
          (r) =>
            r.vendor_id === this.params[0] ||
            (r.vendor_id === "infinite_archive" &&
              this.params[1] === "filer_ool"),
        );
      }
      rows.sort((a, b) => a.start_time.localeCompare(b.start_time));
      return { results: rows };
    }
    if (s.includes("FROM vendor_sources")) {
      return { results: [...this.db.tables.vendor_sources] };
    }
    if (s.includes("FROM vendor_admin_audit")) {
      const limit = Number(this.params[0] || 50);
      const rows = [...this.db.tables.vendor_admin_audit]
        .sort((a, b) => b.id - a.id)
        .slice(0, limit);
      return { results: rows };
    }
    return { results: [] };
  }

  async run() {
    const s = this.sql.trim();

    if (s.includes("INSERT OR IGNORE INTO vendor_rotations")) {
      const [
        vendor_id,
        rotation_id,
        start_time,
        end_time,
        items_json,
        source_url,
        updated_at,
      ] = this.params;
      const exists = this.db.tables.vendor_rotations.some(
        (r) => r.vendor_id === vendor_id && r.rotation_id === rotation_id,
      );
      if (exists) {
        return { success: true, meta: { changes: 0 } };
      }
      this.db.tables.vendor_rotations.push({
        vendor_id,
        rotation_id,
        start_time,
        end_time,
        items_json,
        source_url,
        updated_at,
      });
      return { success: true, meta: { changes: 1 } };
    }

    if (s.includes("INSERT INTO vendor_rotations")) {
      const [
        vendor_id,
        rotation_id,
        start_time,
        end_time,
        items_json,
        source_url,
        updated_at,
      ] = this.params;
      const idx = this.db.tables.vendor_rotations.findIndex(
        (r) => r.vendor_id === vendor_id && r.rotation_id === rotation_id,
      );
      const row = {
        vendor_id,
        rotation_id,
        start_time,
        end_time,
        items_json,
        source_url,
        updated_at,
      };
      if (idx >= 0) {
        this.db.tables.vendor_rotations[idx] = row;
      } else {
        this.db.tables.vendor_rotations.push(row);
      }
      return { success: true, meta: { changes: 1 } };
    }

    if (s.startsWith("DELETE FROM vendor_rotations")) {
      if (s.includes("AND rotation_id = ?")) {
        const [v1, v2, rotId] = this.params;
        const before = this.db.tables.vendor_rotations.length;
        this.db.tables.vendor_rotations =
          this.db.tables.vendor_rotations.filter(
            (r) =>
              !(
                (r.vendor_id === v1 ||
                  (r.vendor_id === "infinite_archive" && v2 === "filer_ool")) &&
                r.rotation_id === rotId
              ),
          );
        return {
          success: true,
          meta: { changes: before - this.db.tables.vendor_rotations.length },
        };
      }
      if (s.includes("WHERE vendor_id = ?")) {
        const [v1, v2] = this.params;
        const before = this.db.tables.vendor_rotations.length;
        this.db.tables.vendor_rotations =
          this.db.tables.vendor_rotations.filter(
            (r) =>
              !(
                r.vendor_id === v1 ||
                (r.vendor_id === "infinite_archive" && v2 === "filer_ool")
              ),
          );
        return {
          success: true,
          meta: { changes: before - this.db.tables.vendor_rotations.length },
        };
      }
      const before = this.db.tables.vendor_rotations.length;
      this.db.tables.vendor_rotations = [];
      return { success: true, meta: { changes: before } };
    }

    if (s.startsWith("DELETE FROM vendor_item_details")) {
      const before = this.db.tables.vendor_item_details.length;
      this.db.tables.vendor_item_details = [];
      return { success: true, meta: { changes: before } };
    }

    if (s.includes("INSERT INTO vendor_sources")) {
      if (s.includes("last_run_at")) {
        const [
          source_id,
          enabled,
          last_run_at,
          last_status,
          last_error,
          last_count,
        ] = this.params;
        const idx = this.db.tables.vendor_sources.findIndex(
          (r) => r.source_id === source_id,
        );
        if (idx >= 0) {
          this.db.tables.vendor_sources[idx] = {
            ...this.db.tables.vendor_sources[idx],
            last_run_at,
            last_status,
            last_error,
            last_count,
          };
        } else {
          this.db.tables.vendor_sources.push({
            source_id,
            enabled,
            last_run_at,
            last_status,
            last_error,
            last_count,
          });
        }
      } else {
        const [source_id, enabled] = this.params;
        const idx = this.db.tables.vendor_sources.findIndex(
          (r) => r.source_id === source_id,
        );
        if (idx >= 0) {
          this.db.tables.vendor_sources[idx].enabled = enabled;
        } else {
          this.db.tables.vendor_sources.push({
            source_id,
            enabled,
            last_run_at: null,
            last_status: null,
            last_error: null,
            last_count: 0,
          });
        }
      }
      return { success: true, meta: { changes: 1 } };
    }

    if (s.includes("INSERT INTO vendor_admin_state")) {
      const [key, value] = this.params;
      const idx = this.db.tables.vendor_admin_state.findIndex(
        (r) => r.key === key,
      );
      if (idx >= 0) {
        this.db.tables.vendor_admin_state[idx].value = value;
      } else {
        this.db.tables.vendor_admin_state.push({ key, value });
      }
      return { success: true, meta: { changes: 1 } };
    }

    if (s.startsWith("DELETE FROM vendor_admin_state WHERE key = ?")) {
      const before = this.db.tables.vendor_admin_state.length;
      this.db.tables.vendor_admin_state =
        this.db.tables.vendor_admin_state.filter(
          (r) => r.key !== this.params[0],
        );
      return {
        success: true,
        meta: { changes: before - this.db.tables.vendor_admin_state.length },
      };
    }

    if (s.includes("INSERT INTO vendor_admin_audit")) {
      const [action, scope, detail_json, actor, created_at] = this.params;
      this.db.tables.vendor_admin_audit.push({
        id: this.auditId++,
        action,
        scope,
        detail_json,
        actor,
        created_at,
      });
      return { success: true, meta: { changes: 1 } };
    }

    return { success: true, meta: { changes: 0 } };
  }
}

describe("Vendor Admin API, Pluggable Sources, and Public UI Proxy", () => {
  let db: VendorMockD1;
  let env: any;
  const adminToken = "test-vendor-admin-token-xyz";

  const authHeaders = {
    Authorization: `Bearer ${adminToken}`,
    "Content-Type": "application/json",
  };

  beforeEach(() => {
    db = new VendorMockD1();
    env = {
      DB: db,
      ADMIN_API_TOKEN: adminToken,
      FETCH: vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => "<html><body></body></html>",
      }),
    };
  });

  it("enforces admin auth and /admin/api/ path prefix for vendor admin endpoints", async () => {
    const unauth = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/overview",
      ),
      env,
      {},
    );
    expect(unauth.status).toBe(401);

    const wrongPrefix = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/vendors/overview", {
        headers: authHeaders,
      }),
      env,
      {},
    );
    expect(wrongPrefix.status).toBe(403);
    const wrongJson = await wrongPrefix.json();
    expect(wrongJson.code).toBe("INVALID_ADMIN_PATH");
  });

  it("returns overview for all 6 canonical vendors and supports paginated rotation inspection", async () => {
    db.tables.vendor_rotations.push(
      {
        vendor_id: "golden_vendor",
        rotation_id: "2026-W45",
        start_time: "2026-11-06T00:00:00Z",
        end_time: "2026-11-09T12:00:00Z",
        items_json: JSON.stringify([
          { id: "i1", name: "Item 1", category: "helm", prices: [] },
        ]),
        source_url: "https://eso-hub.com/en/golden-vendor",
        updated_at: "2026-11-07T00:00:00Z",
      },
      {
        vendor_id: "golden_vendor",
        rotation_id: "2026-W46",
        start_time: "2026-11-13T00:00:00Z",
        end_time: "2026-11-16T12:00:00Z",
        items_json: JSON.stringify([
          { id: "i2", name: "Item 2", category: "ring", prices: [] },
        ]),
        source_url: "https://eso-hub.com/en/golden-vendor",
        updated_at: "2026-11-14T00:00:00Z",
      },
      {
        vendor_id: "tel_var_merchant",
        rotation_id: "2026-W46",
        start_time: "2026-11-10T10:00:00Z",
        end_time: "2026-11-17T10:00:00Z",
        items_json: JSON.stringify([
          {
            id: "tv1",
            name: "Powerful Assault Lockbox",
            category: "lockbox",
            prices: [{ amount: 10000, currency: "tel_var" }],
          },
        ]),
        source_url: "https://eso-hub.com/en/weekly-ic-tel-var-merchant",
        updated_at: "2026-11-14T00:00:00Z",
      },
    );

    const ovRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/overview",
        {
          headers: authHeaders,
        },
      ),
      env,
      {},
    );
    expect(ovRes.status).toBe(200);
    const ov = await ovRes.json();
    expect(ov.total_rotations).toBe(3);
    expect(ov.vendors).toHaveLength(6);
    const golden = ov.vendors.find((v: any) => v.vendor_id === "golden_vendor");
    expect(golden.rotation_count).toBe(2);
    expect(golden.current_rotation_id).toBe("2026-W46");
    expect(golden.source_mode).toBe("live");

    const rotRes1 = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/rotations?vendor_id=golden_vendor&limit=1&cursor=0",
        { headers: authHeaders },
      ),
      env,
      {},
    );
    expect(rotRes1.status).toBe(200);
    const page1 = await rotRes1.json();
    expect(page1.total).toBe(2);
    expect(page1.rotations).toHaveLength(1);
    expect(page1.rotations[0].rotation_id).toBe("2026-W46");
    expect(page1.next_cursor).toBe(1);

    const rotRes2 = await worker.fetch(
      new Request(
        `https://apps.bherville.com/mundus/admin/api/v1/vendors/rotations?vendor_id=golden_vendor&limit=1&cursor=${page1.next_cursor}`,
        { headers: authHeaders },
      ),
      env,
      {},
    );
    const page2 = await rotRes2.json();
    expect(page2.rotations[0].rotation_id).toBe("2026-W45");
    expect(page2.next_cursor).toBeNull();
  });

  it("lists, toggles, and refreshes pluggable data sources with audit logging", async () => {
    const srcRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/sources",
        {
          headers: authHeaders,
        },
      ),
      env,
      {},
    );
    expect(srcRes.status).toBe(200);
    const srcData = await srcRes.json();
    expect(srcData.sources.length).toBe(7);
    expect(
      srcData.sources.some((s: any) => s.id === "esohub-tel-var-merchant"),
    ).toBe(true);
    expect(
      srcData.sources.some((s: any) => s.id === "esohub-script-vendor"),
    ).toBe(true);

    // Toggle Tel Var source off
    const patchRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/sources/esohub-tel-var-merchant",
        {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({ enabled: false }),
        },
      ),
      env,
      {},
    );
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.source.enabled).toBe(false);

    // Refresh only that disabled source -> skipped, fetch not called for it
    env.FETCH = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "<html></html>",
    });

    const refDisabled = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/refresh",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ source_ids: ["esohub-tel-var-merchant"] }),
        },
      ),
      env,
      {},
    );
    expect(refDisabled.status).toBe(200);
    const refDisabledData = await refDisabled.json();
    expect(refDisabledData.synced).toBe(0);
    expect(refDisabledData.source_results[0].status).toBe("skipped");
    expect(env.FETCH).not.toHaveBeenCalled();

    // Re-enable and refresh with realistic HTML
    await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/sources/esohub-tel-var-merchant",
        {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({ enabled: true }),
        },
      ),
      env,
      {},
    );

    env.FETCH = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => `
        <h2>Weekly IC Tel Var Merchant - Week 46, 2026</h2>
        <div>2026-11-10 - 2026-11-17</div>
        <div class="flex items-center gap-4 p-4 bg-[#101010]">
          <a href="/en/items/pa-box" title="Powerful Assault Lockbox">Powerful Assault Lockbox</a>
          <span>10,000 Tel Var</span>
        </div>
      `,
    });

    const refEnabled = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/refresh",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ source_ids: ["esohub-tel-var-merchant"] }),
        },
      ),
      env,
      {},
    );
    expect(refEnabled.status).toBe(200);
    const refEnabledData = await refEnabled.json();
    expect(refEnabledData.synced).toBe(1);
    expect(refEnabledData.source_results[0].status).toBe("success");

    // Audit log recorded toggle + refresh calls
    const auditRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/audit",
        {
          headers: authHeaders,
        },
      ),
      env,
      {},
    );
    expect(auditRes.status).toBe(200);
    const auditData = await auditRes.json();
    expect(auditData.entries.length).toBeGreaterThanOrEqual(3);
    expect(auditData.entries[0].actor).toBe("admin-token");
  });

  it("validates scoped purge confirmation, enforces purge hold against auto-refill, and supports reseed-baseline", async () => {
    // Seed baseline first
    const reseed1 = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/reseed-baseline",
        { method: "POST", headers: authHeaders },
      ),
      env,
      {},
    );
    expect(reseed1.status).toBe(200);
    const reseedData = await reseed1.json();
    expect(reseedData.inserted).toBeGreaterThan(6);

    // Reject wrong confirmation keyword
    const badPurge = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/purge",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ scope: "all", confirm: "WRONG" }),
        },
      ),
      env,
      {},
    );
    expect(badPurge.status).toBe(400);

    // Purge single rotation
    const rotPurge = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/purge",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            scope: "rotation",
            vendor_id: "golden_vendor",
            rotation_id: "2026-W40",
            confirm: "golden_vendor:2026-W40",
          }),
        },
      ),
      env,
      {},
    );
    expect(rotPurge.status).toBe(200);
    expect((await rotPurge.json()).deleted_count).toBe(1);

    // Purge single vendor
    const vendorPurge = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/purge",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            scope: "vendor",
            vendor_id: "luxury_furnisher",
            confirm: "luxury_furnisher",
          }),
        },
      ),
      env,
      {},
    );
    expect(vendorPurge.status).toBe(200);
    expect((await vendorPurge.json()).deleted_count).toBeGreaterThanOrEqual(2);

    // Purge all -> activates 5-minute purge hold
    const allPurge = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/purge",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ scope: "all", confirm: "PURGE_VENDORS" }),
        },
      ),
      env,
      {},
    );
    expect(allPurge.status).toBe(200);
    const allPurgeJson = await allPurge.json();
    expect(allPurgeJson.purge_hold_until).toBeTruthy();

    // During purge hold, public /current stays empty and does NOT trigger auto-sync or baseline refill
    env.FETCH = vi.fn();
    const curDuringHold = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/vendors/current"),
      env,
      {},
    );
    expect(curDuringHold.status).toBe(200);
    expect(await curDuringHold.json()).toEqual([]);
    expect(env.FETCH).not.toHaveBeenCalled();

    // Scheduled cron also skips vendor sync during purge hold
    await worker.scheduled({}, env, {});
    expect(env.FETCH).not.toHaveBeenCalled();

    // Re-seed baseline clears the purge hold and restores history
    const reseed2 = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/admin/api/v1/vendors/reseed-baseline",
        { method: "POST", headers: authHeaders },
      ),
      env,
      {},
    );
    expect(reseed2.status).toBe(200);

    const curAfterReseed = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/vendors/current"),
      env,
      {},
    );
    const curRotations = await curAfterReseed.json();
    expect(curRotations.length).toBe(6);
  });

  it("proxies /mundus/vendors UI paths without shadowing reserved JSON API endpoints", async () => {
    // 1. /mundus/vendors -> 302 redirect to /mundus/vendors/ preserving query string
    const redirRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/vendors?vendor=golden_vendor",
      ),
      env,
      {},
    );
    expect(redirRes.status).toBe(302);
    expect(redirRes.headers.get("Location")).toBe(
      "https://apps.bherville.com/mundus/vendors/?vendor=golden_vendor",
    );

    // 2. /mundus/vendors/ -> proxies to Pages and strips sensitive headers
    let capturedHeaders: Headers | null = null;
    env.FETCH = vi.fn().mockImplementation(async (url: string, init: any) => {
      capturedHeaders = new Headers(init?.headers);
      if (url.endsWith("/mundus/vendors/missing-subpath")) {
        return new Response("Not found", { status: 404 });
      }
      return new Response("<html><body>Vendors App</body></html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      });
    });

    const uiRes = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/vendors/", {
        headers: {
          Accept: "text/html",
          Authorization: "Bearer should-not-leak",
          "X-Admin-Token": "should-not-leak",
        },
      }),
      env,
      {},
    );
    expect(uiRes.status).toBe(200);
    expect(await uiRes.text()).toContain("Vendors App");
    expect(capturedHeaders?.get("Authorization")).toBeNull();
    expect(capturedHeaders?.get("X-Admin-Token")).toBeNull();

    // 3. SPA fallback on 404 without extension
    const spaFallback = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/vendors/missing-subpath"),
      env,
      {},
    );
    expect(spaFallback.status).toBe(200);
    expect(await spaFallback.text()).toContain("Vendors App");

    // 4. POST to /mundus/vendors/ returns 405
    const postUi = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/vendors/", {
        method: "POST",
      }),
      env,
      {},
    );
    expect(postUi.status).toBe(405);

    // 5. Reserved legacy feed paths remain handled by worker JSON API
    const legacyCurrent = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/vendors/current.json"),
      env,
      {},
    );
    expect(legacyCurrent.status).toBe(200);
    expect(legacyCurrent.headers.get("Content-Type")).toContain(
      "application/json",
    );
  });
});
