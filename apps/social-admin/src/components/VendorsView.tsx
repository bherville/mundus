import React, { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Trash2,
  Database,
  History,
  Store,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  AlertTriangle,
  ShieldCheck,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  api,
  VendorAuditEntry,
  VendorOverviewResponse,
  VendorPurgeResponse,
  VendorPurgeScope,
  VendorRotationRecord,
  VendorSourceRecord,
} from "../api";
import { VendorPurgeModal } from "./vendors/VendorPurgeModal";
import { VendorSourcesPanel } from "./vendors/VendorSourcesPanel";

type VendorsSubTab = "current" | "history" | "sources" | "audit";

export const VendorsView: React.FC = () => {
  const [subTab, setSubTab] = useState<VendorsSubTab>("current");
  const [overview, setOverview] = useState<VendorOverviewResponse | null>(null);
  const [rotations, setRotations] = useState<VendorRotationRecord[]>([]);
  const [rotationsTotal, setRotationsTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [sources, setSources] = useState<VendorSourceRecord[]>([]);
  const [baselineRotationsCount, setBaselineRotationsCount] = useState(0);
  const [auditEntries, setAuditEntries] = useState<VendorAuditEntry[]>([]);

  const [vendorFilter, setVendorFilter] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");

  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [reseeding, setReseeding] = useState(false);
  const [togglingSourceId, setTogglingSourceId] = useState<string | null>(null);
  const [refreshingSourceId, setRefreshingSourceId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeDefaults, setPurgeDefaults] = useState<{
    scope: VendorPurgeScope;
    vendorId?: string;
    rotationId?: string;
  }>({ scope: "all" });

  const loadOverviewAndSources = useCallback(async () => {
    const [ov, srcRes, auditRes] = await Promise.all([
      api.getVendorOverview(),
      api.getVendorSources(),
      api.getVendorAudit(50),
    ]);
    setOverview(ov);
    setSources(srcRes.sources);
    setBaselineRotationsCount(srcRes.baseline_catalog_rotations);
    setAuditEntries(auditRes.entries);
  }, []);

  const loadRotations = useCallback(
    async (
      opts: {
        cursorVal?: number;
        vendor?: string;
        from?: string;
        to?: string;
      } = {},
    ) => {
      const targetCursor = opts.cursorVal ?? cursor;
      const res = await api.getVendorRotations({
        vendor_id: (opts.vendor ?? vendorFilter) || undefined,
        from: (opts.from ?? fromDate) || undefined,
        to: (opts.to ?? toDate) || undefined,
        limit: 20,
        cursor: targetCursor,
      });
      setRotations(res.rotations);
      setRotationsTotal(res.total);
      setNextCursor(res.next_cursor);
      setCursor(res.cursor);
    },
    [cursor, vendorFilter, fromDate, toDate],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        loadOverviewAndSources(),
        loadRotations({ cursorVal: 0 }),
      ]);
    } catch (err: any) {
      setError(err.message || "Failed to load weekly vendor data");
    } finally {
      setLoading(false);
    }
  }, [loadOverviewAndSources, loadRotations]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleFilterHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await loadRotations({ cursorVal: 0 });
    } catch (err: any) {
      setError(err.message || "Failed to filter rotations");
    }
  };

  const handleRefreshAll = async () => {
    setRefreshingAll(true);
    setError(null);
    setActionBanner(null);
    try {
      const res = await api.refreshVendors({});
      const errNote =
        res.errors.length > 0 ? ` (${res.errors.length} source error(s))` : "";
      setActionBanner(
        `Refreshed ${res.synced} rotation(s) from enabled sources${errNote}.`,
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message || "Failed to refresh vendors");
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleRefreshSource = async (sourceId: string) => {
    setRefreshingSourceId(sourceId);
    setError(null);
    setActionBanner(null);
    try {
      const res = await api.refreshVendors({ source_ids: [sourceId] });
      const errNote = res.errors.length > 0 ? ` — ${res.errors[0]}` : "";
      setActionBanner(
        `Source ${sourceId}: synced ${res.synced} rotation(s)${errNote}`,
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message || "Failed to refresh source");
    } finally {
      setRefreshingSourceId(null);
    }
  };

  const handleToggleSource = async (source: VendorSourceRecord) => {
    setTogglingSourceId(source.id);
    setError(null);
    setActionBanner(null);
    try {
      await api.toggleVendorSource(source.id, !source.enabled);
      setActionBanner(
        `${source.name} ${!source.enabled ? "enabled" : "disabled"}.`,
      );
      await loadOverviewAndSources();
    } catch (err: any) {
      setError(err.message || "Failed to update source status");
    } finally {
      setTogglingSourceId(null);
    }
  };

  const handleReseedBaseline = async () => {
    setReseeding(true);
    setError(null);
    setActionBanner(null);
    try {
      const res = await api.reseedVendorBaseline();
      setActionBanner(
        `Re-seeded baseline history: ${res.inserted} rotation(s) inserted (${res.total_baseline_rotations} total in catalog).`,
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message || "Failed to re-seed baseline data");
    } finally {
      setReseeding(false);
    }
  };

  const handlePurgeSuccess = async (res: VendorPurgeResponse) => {
    setActionBanner(
      `Purged ${res.deleted_count} record(s) (scope: ${res.scope}).${
        res.purge_hold_until
          ? ` Auto-refill hold active until ${new Date(res.purge_hold_until).toLocaleTimeString()}.`
          : ""
      }`,
    );
    await loadAll();
  };

  const openPurgeWith = (
    scope: VendorPurgeScope,
    vendorId?: string,
    rotationId?: string,
  ) => {
    setPurgeDefaults({ scope, vendorId, rotationId });
    setPurgeOpen(true);
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Derive latest rotation per vendor for Current tab
  const currentRotationsByVendor = new Map<string, VendorRotationRecord>();
  for (const r of rotations) {
    if (!currentRotationsByVendor.has(r.vendor_id)) {
      currentRotationsByVendor.set(r.vendor_id, r);
    }
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Global Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Store className="w-6 h-6 text-amber-400" />
            <span>Weekly Vendor Rests</span>
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Inspect current & historical ESO vendor rotations, manage pluggable
            scrapers, and control D1 storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={refreshingAll || loading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-black flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshingAll ? "animate-spin" : ""}`}
            />
            <span>
              {refreshingAll ? "Refreshing..." : "Refresh All Sources"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleReseedBaseline}
            disabled={reseeding || loading}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            <span>{reseeding ? "Re-seeding..." : "Re-seed Baseline"}</span>
          </button>

          <button
            type="button"
            onClick={() => openPurgeWith("all")}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Purge…</span>
          </button>
        </div>
      </div>

      {/* Banners */}
      {overview?.purge_hold_active && overview.purge_hold_until && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Purge Hold Active:</strong> Automatic cron and public feed
              auto-refill are paused until{" "}
              <span className="font-mono">
                {new Date(overview.purge_hold_until).toLocaleString()}
              </span>
              . Click <strong>Refresh All Sources</strong> or{" "}
              <strong>Re-seed Baseline</strong> to repopulate immediately.
            </span>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-xs text-red-200">
          {error}
        </div>
      )}

      {actionBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          {actionBanner}
        </div>
      )}

      {/* Overview Cards */}
      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {overview.vendors.map((v) => (
            <div
              key={v.vendor_id}
              className="glass rounded-2xl border border-white/10 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{v.name}</h3>
                  <p className="text-xs text-gray-400">
                    {v.title} &bull; {v.zone}
                  </p>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                    v.is_active
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-gray-500/15 text-gray-300 border-white/10"
                  }`}
                >
                  {v.is_active ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="bg-black/30 rounded-lg p-2 border border-white/5">
                  <div className="text-[10px] text-gray-500">Current</div>
                  <div className="font-mono text-gray-200 truncate">
                    {v.current_rotation_id || "—"}
                  </div>
                </div>
                <div className="bg-black/30 rounded-lg p-2 border border-white/5">
                  <div className="text-[10px] text-gray-500">Items</div>
                  <div className="font-mono text-amber-300">
                    {v.current_item_count}
                  </div>
                </div>
                <div className="bg-black/30 rounded-lg p-2 border border-white/5">
                  <div className="text-[10px] text-gray-500">Rotations</div>
                  <div className="font-mono text-gray-200">
                    {v.rotation_count}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1">
                <span>
                  Mode:{" "}
                  <strong
                    className={
                      v.source_mode === "live"
                        ? "text-cyan-300"
                        : v.source_mode === "baseline"
                          ? "text-amber-300"
                          : "text-red-300"
                    }
                  >
                    {v.source_mode}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => openPurgeWith("vendor", v.vendor_id)}
                  className="text-red-400/80 hover:text-red-300 text-[11px]"
                >
                  Purge vendor
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: "current", label: "Current Stock", icon: Sparkles },
            {
              id: "history",
              label: `Historical Rotations (${rotationsTotal})`,
              icon: History,
            },
            {
              id: "sources",
              label: `Data Sources (${sources.length})`,
              icon: Database,
            },
            {
              id: "audit",
              label: `Audit Log (${auditEntries.length})`,
              icon: ShieldCheck,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
                active
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  : "text-gray-400 hover:text-white hover:bg-white/5 border border-transparent"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {loading && !overview ? (
        <div className="p-10 text-center text-sm text-gray-400">
          Loading vendor administration data...
        </div>
      ) : subTab === "current" ? (
        <div className="space-y-4">
          {overview?.vendors.map((meta) => {
            const rot = currentRotationsByVendor.get(meta.vendor_id);
            const expandKey = `cur:${meta.vendor_id}`;
            const isExpanded = Boolean(expandedKeys[expandKey]);
            return (
              <div
                key={meta.vendor_id}
                className="glass rounded-2xl border border-white/10 overflow-hidden"
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-white text-sm">
                        {meta.name}
                      </h3>
                      <span className="font-mono text-[11px] text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                        {rot?.rotation_id || "No stored rotation"}
                      </span>
                      <span className="text-xs text-gray-400">
                        {rot ? `${rot.items.length} item(s)` : "0 items"}
                      </span>
                    </div>
                    {rot && (
                      <p className="text-[11px] text-gray-500 mt-1">
                        Window: {new Date(rot.start_time).toLocaleString()} →{" "}
                        {new Date(rot.end_time).toLocaleString()}
                      </p>
                    )}
                  </div>
                  {rot && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(expandKey)}
                      className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-200 flex items-center gap-1 self-start sm:self-center"
                    >
                      <span>{isExpanded ? "Hide Items" : "Inspect Items"}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {isExpanded && rot && (
                  <div className="border-t border-white/10 bg-black/30 p-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-gray-400 border-b border-white/10">
                        <tr>
                          <th className="py-2 pr-3">Item</th>
                          <th className="py-2 pr-3">Category</th>
                          <th className="py-2 pr-3">Prices</th>
                          <th className="py-2 pr-3">Appearances</th>
                          <th className="py-2">Link</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {rot.items.map((it) => (
                          <tr key={it.id}>
                            <td className="py-2 pr-3 font-medium text-gray-100">
                              {it.name}
                              {it.is_new_to_vendor && (
                                <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                                  Debut
                                </span>
                              )}
                            </td>
                            <td className="py-2 pr-3 text-gray-400">
                              {it.category}
                            </td>
                            <td className="py-2 pr-3 font-mono text-amber-200">
                              {it.prices
                                .map(
                                  (p) =>
                                    `${p.amount.toLocaleString()} ${p.currency}`,
                                )
                                .join(" / ")}
                            </td>
                            <td className="py-2 pr-3 text-gray-400">
                              {it.total_appearances ?? 1}
                            </td>
                            <td className="py-2">
                              {it.item_url ? (
                                <a
                                  href={it.item_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
                                >
                                  <span>ESO-Hub</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : subTab === "history" ? (
        <div className="space-y-4">
          {/* History Filters */}
          <form
            onSubmit={handleFilterHistory}
            className="glass rounded-2xl border border-white/10 p-4 flex flex-wrap items-end gap-3"
          >
            <div>
              <label
                htmlFor="history-vendor-filter"
                className="block text-[11px] text-gray-400 mb-1"
              >
                Vendor
              </label>
              <select
                id="history-vendor-filter"
                value={vendorFilter}
                onChange={(e) => setVendorFilter(e.target.value)}
                className="px-3 py-1.5 bg-black/60 border border-white/15 rounded-xl text-xs text-gray-100"
              >
                <option value="">All Vendors</option>
                {overview?.vendors.map((v) => (
                  <option key={v.vendor_id} value={v.vendor_id}>
                    {v.name} ({v.vendor_id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="history-from-date"
                className="block text-[11px] text-gray-400 mb-1"
              >
                From Date
              </label>
              <input
                id="history-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-1.5 bg-black/60 border border-white/15 rounded-xl text-xs text-gray-100"
              />
            </div>
            <div>
              <label
                htmlFor="history-to-date"
                className="block text-[11px] text-gray-400 mb-1"
              >
                To Date
              </label>
              <input
                id="history-to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-1.5 bg-black/60 border border-white/15 rounded-xl text-xs text-gray-100"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30"
            >
              Apply Filters
            </button>
          </form>

          {/* History Table */}
          <div className="glass rounded-2xl border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-gray-400 border-b border-white/10">
                  <tr>
                    <th className="p-3">Vendor</th>
                    <th className="p-3">Rotation</th>
                    <th className="p-3">Window</th>
                    <th className="p-3">Items</th>
                    <th className="p-3">Updated</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rotations.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-gray-500 text-xs"
                      >
                        No stored rotations match the current filters.
                      </td>
                    </tr>
                  ) : (
                    rotations.map((rot) => {
                      const key = `hist:${rot.vendor_id}:${rot.rotation_id}`;
                      const isOpen = Boolean(expandedKeys[key]);
                      return (
                        <React.Fragment key={key}>
                          <tr className="hover:bg-white/5">
                            <td className="p-3 font-mono text-amber-200">
                              {rot.vendor_id}
                            </td>
                            <td className="p-3 font-mono text-white">
                              {rot.rotation_id}
                            </td>
                            <td className="p-3 text-gray-400">
                              {rot.start_time.slice(0, 10)} →{" "}
                              {rot.end_time.slice(0, 10)}
                            </td>
                            <td className="p-3 text-gray-200">
                              {rot.item_count}
                            </td>
                            <td className="p-3 text-gray-400">
                              {rot.updated_at
                                ? new Date(rot.updated_at).toLocaleString()
                                : "—"}
                            </td>
                            <td className="p-3 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => toggleExpand(key)}
                                className="text-cyan-400 hover:text-cyan-300"
                              >
                                {isOpen ? "Hide" : "Items"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openPurgeWith(
                                    "rotation",
                                    rot.vendor_id,
                                    rot.rotation_id,
                                  )
                                }
                                className="text-red-400 hover:text-red-300"
                              >
                                Purge
                              </button>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="bg-black/40">
                              <td colSpan={6} className="p-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {rot.items.map((it) => (
                                    <div
                                      key={it.id}
                                      className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between gap-2"
                                    >
                                      <div>
                                        <div className="font-medium text-gray-100">
                                          {it.name}
                                        </div>
                                        <div className="text-[11px] text-gray-400">
                                          {it.category} &bull;{" "}
                                          {it.prices
                                            .map(
                                              (p) =>
                                                `${p.amount.toLocaleString()} ${p.currency}`,
                                            )
                                            .join(", ")}
                                        </div>
                                      </div>
                                      {it.is_new_to_vendor && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                                          Debut
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="p-3 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
              <span>
                Showing {rotations.length} of {rotationsTotal} rotation(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={cursor === 0}
                  onClick={() =>
                    loadRotations({ cursorVal: Math.max(0, cursor - 20) })
                  }
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={nextCursor === null}
                  onClick={() =>
                    nextCursor !== null &&
                    loadRotations({ cursorVal: nextCursor })
                  }
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : subTab === "sources" ? (
        <VendorSourcesPanel
          sources={sources}
          baselineRotationsCount={baselineRotationsCount}
          togglingId={togglingSourceId}
          refreshingSourceId={refreshingSourceId}
          onToggleSource={handleToggleSource}
          onRefreshSource={handleRefreshSource}
        />
      ) : (
        <div className="glass rounded-2xl border border-white/10 overflow-hidden">
          <div className="p-4 border-b border-white/10 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">
              Recent Vendor Admin Audit Events
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {auditEntries.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500">
                No vendor admin actions recorded yet.
              </div>
            ) : (
              auditEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/20">
                        {entry.action}
                      </span>
                      <span className="font-mono text-gray-200">
                        {entry.scope || "—"}
                      </span>
                      <span className="text-gray-500">
                        by {entry.actor || "admin"}
                      </span>
                    </div>
                    {entry.detail && (
                      <div className="text-[11px] text-gray-400 font-mono truncate max-w-2xl">
                        {JSON.stringify(entry.detail)}
                      </div>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 shrink-0">
                    {new Date(entry.created_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <VendorPurgeModal
        isOpen={purgeOpen}
        vendors={overview?.vendors || []}
        totalRotations={overview?.total_rotations || 0}
        totalItemDetails={overview?.total_item_details || 0}
        initialScope={purgeDefaults.scope}
        initialVendorId={purgeDefaults.vendorId}
        initialRotationId={purgeDefaults.rotationId}
        onClose={() => setPurgeOpen(false)}
        onSuccess={handlePurgeSuccess}
      />
    </div>
  );
};
