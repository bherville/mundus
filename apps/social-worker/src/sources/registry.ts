import type { VendorRotation } from "../scraperCore";
import { ESOHUB_SOURCES } from "./esohub";
import { baselineCatalogSource } from "./baseline";
import type {
  SourceSyncOutcome,
  VendorSource,
  VendorSourceState,
  VendorSourceSummary,
} from "./types";

export const SOURCE_REGISTRY: VendorSource[] = [
  ...ESOHUB_SOURCES,
  baselineCatalogSource,
];

export function getSourceById(sourceId: string): VendorSource | undefined {
  return SOURCE_REGISTRY.find((s) => s.id === sourceId);
}

export async function getSourceStateMap(
  db: any,
): Promise<Map<string, VendorSourceState>> {
  const map = new Map<string, VendorSourceState>();
  if (!db) return map;

  try {
    const res = await db
      .prepare(
        "SELECT source_id, enabled, last_run_at, last_status, last_error, last_count FROM vendor_sources",
      )
      .all();
    for (const row of res?.results || []) {
      map.set(row.source_id, {
        source_id: row.source_id,
        enabled: Number(row.enabled) !== 0,
        last_run_at: row.last_run_at || null,
        last_status: row.last_status || null,
        last_error: row.last_error || null,
        last_count: Number(row.last_count || 0),
      });
    }
  } catch {
    // Table may not exist in older unit-test DB mocks; fall back to defaults
  }

  return map;
}

export async function listSourcesWithState(
  db: any,
): Promise<VendorSourceSummary[]> {
  const stateMap = await getSourceStateMap(db);
  return SOURCE_REGISTRY.map((src) => {
    const st = stateMap.get(src.id);
    return {
      id: src.id,
      source_id: src.id,
      name: src.name,
      description: src.description,
      url: src.url,
      vendor_ids: src.vendorIds,
      kind: src.kind,
      schedule: src.schedule,
      enabled: st ? st.enabled : true,
      last_run_at: st ? st.last_run_at : null,
      last_status: st ? st.last_status : null,
      last_error: st ? st.last_error : null,
      last_count: st ? st.last_count : 0,
    };
  });
}

export async function setSourceEnabled(
  db: any,
  sourceId: string,
  enabled: boolean,
): Promise<void> {
  if (!db) return;
  await db
    .prepare(
      `INSERT INTO vendor_sources (source_id, enabled, last_count)
       VALUES (?, ?, 0)
       ON CONFLICT (source_id) DO UPDATE SET
         enabled = excluded.enabled`,
    )
    .bind(sourceId, enabled ? 1 : 0)
    .run();
}

export async function isBaselineSourceEnabled(db: any): Promise<boolean> {
  const stateMap = await getSourceStateMap(db);
  const st = stateMap.get(baselineCatalogSource.id);
  return st ? st.enabled : true;
}

async function recordSourceRunState(
  db: any,
  sourceId: string,
  enabled: boolean,
  status: string,
  error: string | null,
  count: number,
  runAt: string,
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        `INSERT INTO vendor_sources (
          source_id, enabled, last_run_at, last_status, last_error, last_count
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (source_id) DO UPDATE SET
          last_run_at = excluded.last_run_at,
          last_status = excluded.last_status,
          last_error = excluded.last_error,
          last_count = excluded.last_count`,
      )
      .bind(sourceId, enabled ? 1 : 0, runAt, status, error, count)
      .run();
  } catch {
    // Ignore when mock DB does not implement vendor_sources
  }
}

export interface SyncVendorsOptions {
  vendorIds?: string[];
  sourceIds?: string[];
}

export interface SyncVendorsResult {
  synced: number;
  rotations: VendorRotation[];
  errors: string[];
  sourceResults: SourceSyncOutcome[];
}

/**
 * Synchronizes enabled weekly vendor sources into Cloudflare D1.
 */
export async function syncAllVendors(
  env: { DB: any },
  fetchFn: typeof fetch = fetch,
  options: SyncVendorsOptions = {},
): Promise<SyncVendorsResult> {
  const stateMap = await getSourceStateMap(env.DB);
  const requestedVendors =
    options.vendorIds && options.vendorIds.length > 0
      ? new Set(options.vendorIds)
      : null;
  const requestedSources =
    options.sourceIds && options.sourceIds.length > 0
      ? new Set(options.sourceIds)
      : null;

  const candidateSources = SOURCE_REGISTRY.filter((src) => {
    if (requestedSources) {
      return requestedSources.has(src.id);
    }
    if (src.kind !== "scrape") {
      return false;
    }
    if (requestedVendors) {
      return src.vendorIds.some((v) => requestedVendors.has(v));
    }
    return true;
  });

  const allRotations: VendorRotation[] = [];
  const errors: string[] = [];
  const sourceResults: SourceSyncOutcome[] = [];
  let synced = 0;

  for (const src of candidateSources) {
    const state = stateMap.get(src.id);
    const isEnabled = state ? state.enabled : true;

    if (!isEnabled) {
      sourceResults.push({
        source_id: src.id,
        name: src.name,
        kind: src.kind,
        vendor_ids: src.vendorIds,
        status: "skipped",
        rotations_fetched: 0,
        rotations_saved: 0,
        error: "Source is disabled",
      });
      continue;
    }

    const runAt = new Date().toISOString();
    let fetched: VendorRotation[] = [];
    try {
      fetched = await src.fetchRotations(fetchFn);
      if (requestedVendors) {
        fetched = fetched.filter((r) => requestedVendors.has(r.vendor_id));
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      errors.push(`[${src.id}] ${msg}`);
      await recordSourceRunState(env.DB, src.id, true, "error", msg, 0, runAt);
      sourceResults.push({
        source_id: src.id,
        name: src.name,
        kind: src.kind,
        vendor_ids: src.vendorIds,
        status: "error",
        rotations_fetched: 0,
        rotations_saved: 0,
        error: msg,
      });
      continue;
    }

    allRotations.push(...fetched);
    let savedForSource = 0;
    const dbErrors: string[] = [];

    for (const rot of fetched) {
      try {
        await env.DB.prepare(
          `INSERT INTO vendor_rotations (
            vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (vendor_id, rotation_id) DO UPDATE SET
            start_time = excluded.start_time,
            end_time = excluded.end_time,
            items_json = excluded.items_json,
            source_url = excluded.source_url,
            updated_at = excluded.updated_at`,
        )
          .bind(
            rot.vendor_id,
            rot.rotation_id,
            rot.start_time,
            rot.end_time,
            JSON.stringify(rot.items),
            rot.source_url || src.url,
            runAt,
          )
          .run();
        synced++;
        savedForSource++;
      } catch (err: any) {
        const dbMsg = `[DB ${rot.vendor_id} ${rot.rotation_id}] ${err?.message || String(err)}`;
        errors.push(dbMsg);
        dbErrors.push(dbMsg);
      }
    }

    const status =
      dbErrors.length > 0
        ? "error"
        : fetched.length > 0
          ? "success"
          : "empty";
    const errText = dbErrors.length > 0 ? dbErrors.join("; ") : null;

    await recordSourceRunState(
      env.DB,
      src.id,
      true,
      status,
      errText,
      savedForSource,
      runAt,
    );

    sourceResults.push({
      source_id: src.id,
      name: src.name,
      kind: src.kind,
      vendor_ids: src.vendorIds,
      status,
      rotations_fetched: fetched.length,
      rotations_saved: savedForSource,
      ...(errText ? { error: errText } : {}),
    });
  }

  // Persist last sync summary for Admin Sources view
  if (env.DB) {
    try {
      const summary = JSON.stringify({
        timestamp: new Date().toISOString(),
        synced,
        errors,
        source_results: sourceResults,
      });
      await env.DB.prepare(
        `INSERT INTO vendor_admin_state (key, value) VALUES ('last_sync_result', ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      )
        .bind(summary)
        .run();
    } catch {
      // Ignore if vendor_admin_state table is absent in mock DB
    }
  }

  return {
    synced,
    rotations: allRotations,
    errors,
    sourceResults,
  };
}
