import {
  listSourcesWithState,
  getSourceById,
  setSourceEnabled,
  syncAllVendors,
  computeRotationAppearances,
} from "./scraper";
import { getAllBaselineHistoryRotations } from "./vendorData";

export const PURGE_HOLD_DURATION_MS = 5 * 60 * 1000;

export interface CanonicalVendorMeta {
  vendor_id: string;
  name: string;
  title: string;
  location: string;
  zone: string;
  schedule: "weekend" | "tuesday";
}

export const CANONICAL_VENDORS: CanonicalVendorMeta[] = [
  {
    vendor_id: "golden_vendor",
    name: "Adhazabi Aba-daro",
    title: "The Golden",
    location: "Alliance Border Gates",
    zone: "Cyrodiil",
    schedule: "weekend",
  },
  {
    vendor_id: "golden_assistant",
    name: "Dalvin Lindres",
    title: "The Golden's Assistant",
    location: "Alliance Border Gates",
    zone: "Cyrodiil",
    schedule: "weekend",
  },
  {
    vendor_id: "luxury_furnisher",
    name: "Zanil Theran",
    title: "Luxury Furnisher",
    location: "Cicero's Food & General Goods, Hollow City",
    zone: "Coldharbour",
    schedule: "weekend",
  },
  {
    vendor_id: "filer_ool",
    name: "Filer Ool",
    title: "Archival Fortune Merchant",
    location: "Infinite Archive Index",
    zone: "Apocrypha",
    schedule: "tuesday",
  },
  {
    vendor_id: "tel_var_merchant",
    name: "Tel Var Equipment Merchant",
    title: "Tel Var Merchant",
    location: "Alliance Sewer Bases",
    zone: "Imperial City Sewers",
    schedule: "tuesday",
  },
  {
    vendor_id: "script_vendor",
    name: "Chronicler Firandil",
    title: "Scholarium Script Merchant",
    location: "The Scholarium",
    zone: "Eyevea",
    schedule: "tuesday",
  },
];

function canonicalizeVendorId(vId: string): string {
  return vId === "infinite_archive" ? "filer_ool" : vId;
}

export async function getAdminStateValue(
  db: any,
  key: string,
): Promise<string | null> {
  if (!db) return null;
  try {
    const row = await db
      .prepare("SELECT value FROM vendor_admin_state WHERE key = ?")
      .bind(key)
      .first();
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function setAdminStateValue(
  db: any,
  key: string,
  value: string,
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        `INSERT INTO vendor_admin_state (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      )
      .bind(key, value)
      .run();
  } catch {
    // Ignore when table is unavailable in unit test mock
  }
}

export async function deleteAdminStateValue(
  db: any,
  key: string,
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare("DELETE FROM vendor_admin_state WHERE key = ?")
      .bind(key)
      .run();
  } catch {
    // Ignore when table is unavailable in unit test mock
  }
}

export async function getPurgeHoldUntil(db: any): Promise<string | null> {
  const raw = await getAdminStateValue(db, "purge_hold_until");
  if (!raw) return null;
  const ms = new Date(raw).getTime();
  if (!Number.isFinite(ms) || ms <= Date.now()) {
    return null;
  }
  return raw;
}

export async function isPurgeHoldActive(db: any): Promise<boolean> {
  return (await getPurgeHoldUntil(db)) !== null;
}

export async function writeVendorAuditLog(
  db: any,
  action: string,
  scope: string,
  detail: Record<string, unknown>,
  actor: string,
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        `INSERT INTO vendor_admin_audit (action, scope, detail_json, actor, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(
        action,
        scope,
        JSON.stringify(detail),
        actor || "admin",
        new Date().toISOString(),
      )
      .run();
  } catch {
    // Ignore if audit table does not exist in mock DB
  }
}

function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errResp(error: string, status = 400, code?: string): Response {
  return jsonResp({ error, ...(code ? { code } : {}) }, status);
}

export async function handleVendorAdminRequest(
  request: Request,
  env: { DB: any; FETCH?: typeof fetch },
  rawSubPath: string,
  actor: string,
): Promise<Response> {
  // Normalize both "admin/vendors/..." and "vendors/..." to "vendors/..."
  const subPath = rawSubPath.startsWith("admin/")
    ? rawSubPath.slice("admin/".length)
    : rawSubPath;
  const url = new URL(request.url);

  // 1. GET vendors/overview
  if (subPath === "vendors/overview" && request.method === "GET") {
    const [rotRows, detailsCountRow, sources, purgeHoldUntil, lastSyncRaw] =
      await Promise.all([
        env.DB.prepare(
          "SELECT vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at FROM vendor_rotations ORDER BY start_time ASC",
        ).all(),
        env.DB.prepare("SELECT COUNT(*) as count FROM vendor_item_details")
          .first()
          .catch(() => ({ count: 0 })),
        listSourcesWithState(env.DB),
        getPurgeHoldUntil(env.DB),
        getAdminStateValue(env.DB, "last_sync_result"),
      ]);

    const rows = rotRows?.results || [];
    const perVendorRotations = new Map<string, any[]>();
    for (const r of rows) {
      const vId = canonicalizeVendorId(r.vendor_id);
      let items: any[] = [];
      try {
        items = JSON.parse(r.items_json);
      } catch {}
      const list = perVendorRotations.get(vId) || [];
      list.push({
        vendor_id: vId,
        rotation_id: r.rotation_id,
        start_time: r.start_time,
        end_time: r.end_time,
        items,
        source_url: r.source_url,
        updated_at: r.updated_at,
      });
      perVendorRotations.set(vId, list);
    }

    const nowMs = Date.now();
    const vendors = CANONICAL_VENDORS.map((meta) => {
      const vRots = perVendorRotations.get(meta.vendor_id) || [];
      const latest = vRots.length > 0 ? vRots[vRots.length - 1] : null;
      const vendorSources = sources.filter(
        (s) => s.kind === "scrape" && s.vendor_ids.includes(meta.vendor_id),
      );
      const enabledScrapeCount = vendorSources.filter((s) => s.enabled).length;
      const isBaselineOnly =
        !latest || (latest.source_url || "").startsWith("baseline://");
      const startMs = latest ? new Date(latest.start_time).getTime() : 0;
      const endMs = latest ? new Date(latest.end_time).getTime() : 0;
      const isActive =
        Boolean(latest) &&
        Number.isFinite(startMs) &&
        Number.isFinite(endMs) &&
        nowMs >= startMs &&
        nowMs <= endMs;

      return {
        ...meta,
        rotation_count: vRots.length,
        current_rotation_id: latest?.rotation_id || null,
        current_item_count: latest?.items?.length || 0,
        current_start_time: latest?.start_time || null,
        current_end_time: latest?.end_time || null,
        last_updated_at: latest?.updated_at || null,
        source_url: latest?.source_url || null,
        source_mode: !latest ? "empty" : isBaselineOnly ? "baseline" : "live",
        is_active: isActive,
        enabled_sources_count: enabledScrapeCount,
      };
    });

    let lastSyncResult: unknown = null;
    if (lastSyncRaw) {
      try {
        lastSyncResult = JSON.parse(lastSyncRaw);
      } catch {}
    }

    return jsonResp({
      total_rotations: rows.length,
      total_item_details: Number(detailsCountRow?.count || 0),
      purge_hold_until: purgeHoldUntil,
      purge_hold_active: purgeHoldUntil !== null,
      last_sync_result: lastSyncResult,
      vendors,
    });
  }

  // 2. GET vendors/rotations
  if (subPath === "vendors/rotations" && request.method === "GET") {
    const vendorParam = url.searchParams.get("vendor_id")?.trim() || "";
    const fromParam = url.searchParams.get("from")?.trim() || "";
    const toParam = url.searchParams.get("to")?.trim() || "";
    const limitParam = parseInt(url.searchParams.get("limit") || "25", 10);
    const cursorParam = parseInt(url.searchParams.get("cursor") || "0", 10);

    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(1, limitParam), 100)
      : 25;
    const cursor = Number.isFinite(cursorParam) ? Math.max(0, cursorParam) : 0;

    const res = await env.DB.prepare(
      "SELECT vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at FROM vendor_rotations ORDER BY start_time ASC",
    ).all();

    let allRotations = (res?.results || []).map((r: any) => {
      let items: any[] = [];
      try {
        items = JSON.parse(r.items_json);
      } catch {}
      return {
        vendor_id: canonicalizeVendorId(r.vendor_id),
        rotation_id: r.rotation_id,
        start_time: r.start_time,
        end_time: r.end_time,
        items,
        item_count: items.length,
        source_url: r.source_url,
        updated_at: r.updated_at,
      };
    });

    // Compute appearances chronologically before filtering/reversing
    allRotations = computeRotationAppearances(allRotations);

    if (vendorParam) {
      const target = canonicalizeVendorId(vendorParam);
      allRotations = allRotations.filter((r: any) => r.vendor_id === target);
    }
    if (fromParam) {
      const fromMs = new Date(fromParam).getTime();
      if (Number.isFinite(fromMs)) {
        allRotations = allRotations.filter(
          (r: any) => new Date(r.start_time).getTime() >= fromMs,
        );
      }
    }
    if (toParam) {
      const toMs = new Date(toParam).getTime();
      if (Number.isFinite(toMs)) {
        allRotations = allRotations.filter(
          (r: any) => new Date(r.start_time).getTime() <= toMs,
        );
      }
    }

    // Sort newest first
    allRotations.sort((a: any, b: any) => {
      const cmp =
        new Date(b.start_time).getTime() - new Date(a.start_time).getTime();
      if (cmp !== 0) return cmp;
      return a.vendor_id.localeCompare(b.vendor_id);
    });

    const total = allRotations.length;
    const page = allRotations.slice(cursor, cursor + limit);
    const nextCursor =
      cursor + page.length < total ? cursor + page.length : null;

    return jsonResp({
      rotations: page,
      total,
      limit,
      cursor,
      next_cursor: nextCursor,
    });
  }

  // 3. GET vendors/sources
  if (subPath === "vendors/sources" && request.method === "GET") {
    const [sources, lastSyncRaw, purgeHoldUntil] = await Promise.all([
      listSourcesWithState(env.DB),
      getAdminStateValue(env.DB, "last_sync_result"),
      getPurgeHoldUntil(env.DB),
    ]);

    let lastSyncResult: unknown = null;
    if (lastSyncRaw) {
      try {
        lastSyncResult = JSON.parse(lastSyncRaw);
      } catch {}
    }

    return jsonResp({
      sources,
      baseline_catalog_rotations: getAllBaselineHistoryRotations().length,
      purge_hold_until: purgeHoldUntil,
      last_sync_result: lastSyncResult,
    });
  }

  // 4. PATCH vendors/sources/:id
  if (subPath.startsWith("vendors/sources/") && request.method === "PATCH") {
    const sourceId = decodeURIComponent(
      subPath.slice("vendors/sources/".length),
    );
    const source = getSourceById(sourceId);
    if (!source) {
      return errResp(`Unknown vendor source: ${sourceId}`, 404, "NOT_FOUND");
    }

    const body: any = await request.json().catch(() => null);
    if (!body || typeof body.enabled !== "boolean") {
      return errResp(
        "Request body must include boolean 'enabled'",
        400,
        "INVALID_BODY",
      );
    }

    await setSourceEnabled(env.DB, sourceId, body.enabled);
    await writeVendorAuditLog(
      env.DB,
      "source_toggle",
      sourceId,
      { enabled: body.enabled, source_name: source.name },
      actor,
    );

    const updated = (await listSourcesWithState(env.DB)).find(
      (s) => s.id === sourceId,
    );
    return jsonResp({
      success: true,
      source: updated,
    });
  }

  // 5. POST vendors/refresh
  if (subPath === "vendors/refresh" && request.method === "POST") {
    const body: any = await request.json().catch(() => ({}));
    const vendorIds = Array.isArray(body?.vendor_ids)
      ? body.vendor_ids.filter(
          (v: unknown) => typeof v === "string" && v.trim(),
        )
      : undefined;
    const sourceIds = Array.isArray(body?.source_ids)
      ? body.source_ids.filter(
          (s: unknown) => typeof s === "string" && s.trim(),
        )
      : undefined;

    if (sourceIds && sourceIds.length > 0) {
      const unknown = sourceIds.filter((id: string) => !getSourceById(id));
      if (unknown.length > 0) {
        return errResp(
          `Unknown source ID(s): ${unknown.join(", ")}`,
          400,
          "INVALID_SOURCE_ID",
        );
      }
    }

    const result = await syncAllVendors(env, env.FETCH || fetch, {
      vendorIds,
      sourceIds,
    });

    if (result.synced > 0) {
      await deleteAdminStateValue(env.DB, "purge_hold_until");
    }

    const scope = sourceIds?.join(",") || vendorIds?.join(",") || "all";
    await writeVendorAuditLog(
      env.DB,
      "refresh",
      scope,
      {
        synced: result.synced,
        errors: result.errors,
        source_results: result.sourceResults,
      },
      actor,
    );

    return jsonResp({
      success: true,
      synced: result.synced,
      errors: result.errors,
      source_results: result.sourceResults,
      timestamp: new Date().toISOString(),
    });
  }

  // 6. POST vendors/reseed-baseline
  if (subPath === "vendors/reseed-baseline" && request.method === "POST") {
    const baselineRotations = getAllBaselineHistoryRotations();
    let inserted = 0;

    for (const rot of baselineRotations) {
      const res: any = await env.DB.prepare(
        `INSERT OR IGNORE INTO vendor_rotations (
          vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          rot.vendor_id,
          rot.rotation_id,
          rot.start_time,
          rot.end_time,
          JSON.stringify(rot.items),
          rot.source_url || "baseline://mundus-catalog",
          rot.updated_at || new Date().toISOString(),
        )
        .run();

      if (typeof res?.meta?.changes === "number") {
        inserted += res.meta.changes;
      } else {
        inserted += 1;
      }
    }

    await deleteAdminStateValue(env.DB, "purge_hold_until");
    await writeVendorAuditLog(
      env.DB,
      "reseed",
      "baseline",
      {
        inserted,
        total_baseline_rotations: baselineRotations.length,
      },
      actor,
    );

    return jsonResp({
      success: true,
      inserted,
      total_baseline_rotations: baselineRotations.length,
      timestamp: new Date().toISOString(),
    });
  }

  // 7. POST vendors/purge
  if (subPath === "vendors/purge" && request.method === "POST") {
    const body: any = await request.json().catch(() => ({}));
    const scope = body?.scope;
    const vendorId =
      typeof body?.vendor_id === "string"
        ? canonicalizeVendorId(body.vendor_id.trim())
        : "";
    const rotationId =
      typeof body?.rotation_id === "string" ? body.rotation_id.trim() : "";
    const confirm =
      typeof body?.confirm === "string" ? body.confirm.trim() : "";

    let deletedCount = 0;
    let auditScope = scope || "unknown";
    let setHold = false;

    if (scope === "all") {
      if (confirm !== "PURGE_VENDORS") {
        return errResp(
          "Confirmation keyword PURGE_VENDORS is required to purge all vendor rotations",
          400,
          "INVALID_CONFIRMATION",
        );
      }
      const res: any = await env.DB.prepare(
        "DELETE FROM vendor_rotations",
      ).run();
      deletedCount =
        typeof res?.meta?.changes === "number" ? res.meta.changes : 0;
      setHold = true;
    } else if (scope === "vendor") {
      if (!vendorId) {
        return errResp("vendor_id is required for vendor purge", 400);
      }
      if (confirm !== vendorId) {
        return errResp(
          `Confirmation must match vendor_id '${vendorId}'`,
          400,
          "INVALID_CONFIRMATION",
        );
      }
      const res: any = await env.DB.prepare(
        "DELETE FROM vendor_rotations WHERE vendor_id = ? OR (vendor_id = 'infinite_archive' AND ? = 'filer_ool')",
      )
        .bind(vendorId, vendorId)
        .run();
      deletedCount =
        typeof res?.meta?.changes === "number" ? res.meta.changes : 0;
      auditScope = vendorId;
      setHold = true;
    } else if (scope === "rotation") {
      if (!vendorId || !rotationId) {
        return errResp(
          "vendor_id and rotation_id are required for rotation purge",
          400,
        );
      }
      const expectedConfirm = `${vendorId}:${rotationId}`;
      if (confirm !== expectedConfirm && confirm !== rotationId) {
        return errResp(
          `Confirmation must match '${expectedConfirm}'`,
          400,
          "INVALID_CONFIRMATION",
        );
      }
      const res: any = await env.DB.prepare(
        "DELETE FROM vendor_rotations WHERE (vendor_id = ? OR (vendor_id = 'infinite_archive' AND ? = 'filer_ool')) AND rotation_id = ?",
      )
        .bind(vendorId, vendorId, rotationId)
        .run();
      deletedCount =
        typeof res?.meta?.changes === "number" ? res.meta.changes : 0;
      auditScope = expectedConfirm;
    } else if (scope === "item_details") {
      if (confirm !== "PURGE_ITEM_DETAILS") {
        return errResp(
          "Confirmation keyword PURGE_ITEM_DETAILS is required to purge cached item details",
          400,
          "INVALID_CONFIRMATION",
        );
      }
      const res: any = await env.DB.prepare(
        "DELETE FROM vendor_item_details",
      ).run();
      deletedCount =
        typeof res?.meta?.changes === "number" ? res.meta.changes : 0;
    } else {
      return errResp(
        "Invalid purge scope; expected one of: all, vendor, rotation, item_details",
        400,
        "INVALID_SCOPE",
      );
    }

    let holdUntil: string | null = null;
    if (setHold) {
      holdUntil = new Date(Date.now() + PURGE_HOLD_DURATION_MS).toISOString();
      await setAdminStateValue(env.DB, "purge_hold_until", holdUntil);
    } else {
      holdUntil = await getPurgeHoldUntil(env.DB);
    }

    await writeVendorAuditLog(
      env.DB,
      "purge",
      auditScope,
      {
        scope,
        vendor_id: vendorId || undefined,
        rotation_id: rotationId || undefined,
        deleted_count: deletedCount,
        purge_hold_until: holdUntil,
      },
      actor,
    );

    return jsonResp({
      success: true,
      scope,
      deleted_count: deletedCount,
      purge_hold_until: holdUntil,
      timestamp: new Date().toISOString(),
    });
  }

  // 8. GET vendors/audit
  if (subPath === "vendors/audit" && request.method === "GET") {
    const limitParam = parseInt(url.searchParams.get("limit") || "50", 10);
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(1, limitParam), 200)
      : 50;

    let rows: any[] = [];
    try {
      const res = await env.DB.prepare(
        "SELECT id, action, scope, detail_json, actor, created_at FROM vendor_admin_audit ORDER BY id DESC LIMIT ?",
      )
        .bind(limit)
        .all();
      rows = (res?.results || []).map((r: any) => {
        let detail: unknown = null;
        try {
          if (r.detail_json) detail = JSON.parse(r.detail_json);
        } catch {}
        return {
          id: r.id,
          action: r.action,
          scope: r.scope,
          detail,
          actor: r.actor,
          created_at: r.created_at,
        };
      });
    } catch {
      rows = [];
    }

    return jsonResp({ entries: rows, total: rows.length });
  }

  return errResp(
    `Vendor admin endpoint not found: ${subPath}`,
    404,
    "NOT_FOUND",
  );
}
