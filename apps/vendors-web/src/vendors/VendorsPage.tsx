import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Clock,
  History,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  X,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import {
  CANONICAL_VENDORS,
  VendorItemDetails,
  VendorRotation,
  getScheduleStatus,
} from "./types";
import {
  fetchCurrentVendors,
  fetchItemDetails,
  fetchVendorHistory,
  getVendorsApiBaseUrl,
} from "./vendorApi";
import {
  DEFAULT_FILTER_STATE,
  VendorFilterState,
  extractFilterFacets,
  filterVendorItems,
  parseFiltersFromSearch,
  serializeFiltersToSearch,
} from "./filters";
import { VendorCard } from "./VendorCard";
import { formatCurrencyLabel } from "./ItemTable";

export const VendorsPage: React.FC = () => {
  const [filters, setFilters] = useState<VendorFilterState>(() =>
    typeof window !== "undefined"
      ? parseFiltersFromSearch(window.location.search)
      : DEFAULT_FILTER_STATE,
  );
  const [historyVendorId, setHistoryVendorId] = useState<string>(() =>
    filters.vendor !== "all" ? filters.vendor : "golden_vendor",
  );

  const [currentRotations, setCurrentRotations] = useState<VendorRotation[]>(
    [],
  );
  const [historyByVendor, setHistoryByVendor] = useState<
    Record<string, VendorRotation[]>
  >({});
  const [detailsByUrl, setDetailsByUrl] = useState<
    Record<string, VendorItemDetails>
  >({});
  const [loadingDetailsByUrl, setLoadingDetailsByUrl] = useState<
    Record<string, boolean>
  >({});

  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Sync URL query params cleanly without reloading
  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = serializeFiltersToSearch(filters);
    const nextUrl = `${window.location.pathname}${qs}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [filters]);

  // Refresh countdowns every 30s
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const loadCurrent = useCallback(async () => {
    setLoadingCurrent(true);
    setError(null);
    try {
      const data = await fetchCurrentVendors();
      setCurrentRotations(data);
    } catch (err: any) {
      setError(err.message || "Unable to load weekly vendor rotations.");
    } finally {
      setLoadingCurrent(false);
    }
  }, []);

  const loadHistory = useCallback(
    async (vendorId: string, force = false) => {
      if (!force && historyByVendor[vendorId]) return;
      setLoadingHistory(true);
      setError(null);
      try {
        const data = await fetchVendorHistory(vendorId);
        setHistoryByVendor((prev) => ({ ...prev, [vendorId]: data }));
      } catch (err: any) {
        setError(err.message || `Unable to load history for ${vendorId}.`);
      } finally {
        setLoadingHistory(false);
      }
    },
    [historyByVendor],
  );

  useEffect(() => {
    loadCurrent();
  }, [loadCurrent]);

  useEffect(() => {
    if (filters.view === "history") {
      loadHistory(historyVendorId);
    }
  }, [filters.view, historyVendorId, loadHistory]);

  const handleLoadItemDetails = useCallback(
    async (itemUrl: string) => {
      if (detailsByUrl[itemUrl] || loadingDetailsByUrl[itemUrl]) return;
      setLoadingDetailsByUrl((prev) => ({ ...prev, [itemUrl]: true }));
      try {
        const details = await fetchItemDetails(itemUrl);
        setDetailsByUrl((prev) => ({ ...prev, [itemUrl]: details }));
      } catch {
        // Silently degrade if tooltip details fetch fails
      } finally {
        setLoadingDetailsByUrl((prev) => ({ ...prev, [itemUrl]: false }));
      }
    },
    [detailsByUrl, loadingDetailsByUrl],
  );

  const weekendStatus = getScheduleStatus("weekend");
  const tuesdayStatus = getScheduleStatus("tuesday");

  const activeRotationsForFacets = useMemo(() => {
    if (filters.view === "history") {
      return historyByVendor[historyVendorId] || [];
    }
    return currentRotations;
  }, [filters.view, historyByVendor, historyVendorId, currentRotations]);

  const facets = useMemo(
    () => extractFilterFacets(activeRotationsForFacets),
    [activeRotationsForFacets],
  );

  const hasActiveFilters = Boolean(
    filters.query.trim() ||
    filters.vendor !== "all" ||
    filters.category !== "all" ||
    filters.quality !== "all" ||
    filters.currency !== "all" ||
    filters.slotOrArmor !== "all" ||
    filters.newOnly,
  );

  const clearFilters = () => {
    setFilters((prev) => ({
      ...DEFAULT_FILTER_STATE,
      view: prev.view,
    }));
  };

  const visibleVendors = useMemo(() => {
    if (filters.vendor === "all") return CANONICAL_VENDORS;
    return CANONICAL_VENDORS.filter((v) => v.id === filters.vendor);
  }, [filters.vendor]);

  const selectedHistoryVendorMeta =
    CANONICAL_VENDORS.find((v) => v.id === historyVendorId) ||
    CANONICAL_VENDORS[0];

  const historyRotations = historyByVendor[historyVendorId] || [];
  const apiHost = getVendorsApiBaseUrl();

  return (
    <div className="min-h-screen flex flex-col text-gray-100">
      {/* Header */}
      <header className="glass sticky top-0 z-40 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="https://apps.bherville.com/"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition-colors"
              title="Back to Mundus"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/35 border border-amber-500/30 flex items-center justify-center">
              <CalendarClock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1
                className="text-lg sm:text-xl font-bold tracking-tight text-white"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Mundus Weekly Vendor Rests
              </h1>
              <p className="text-xs text-gray-400">
                Current &amp; historical ESO rotating vendor stock
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 ${
                weekendStatus.isActive
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-300"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                <strong>Weekend:</strong>{" "}
                {weekendStatus.isActive
                  ? `Departs ${weekendStatus.formattedDuration}`
                  : `Arrives ${weekendStatus.formattedDuration}`}
              </span>
            </div>

            <div className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/5 text-gray-200 text-xs font-medium flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>
                <strong>Tuesday Reset:</strong>{" "}
                {tuesdayStatus.formattedDuration}
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                filters.view === "current"
                  ? loadCurrent()
                  : loadHistory(historyVendorId, true)
              }
              disabled={loadingCurrent || loadingHistory}
              aria-label="Refresh vendor data"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  loadingCurrent || loadingHistory ? "animate-spin" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* View Switcher + Filter Toolbar */}
        <section className="glass rounded-2xl border border-white/10 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-black/40 p-1 border border-white/10 self-start">
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, view: "current" }))
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  filters.view === "current"
                    ? "bg-amber-500 text-black"
                    : "text-gray-300 hover:text-white"
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Current Inventory</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, view: "history" }))
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  filters.view === "history"
                    ? "bg-amber-500 text-black"
                    : "text-gray-300 hover:text-white"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Historical Rotations</span>
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 self-start sm:self-center"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear all filters</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            {/* Search Input */}
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search items or sets"
                value={filters.query}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, query: e.target.value }))
                }
                placeholder="Search item, set, or category..."
                className="w-full pl-9 pr-3 py-2 bg-black/50 border border-white/15 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {filters.view === "current" && (
              <select
                aria-label="Filter by vendor"
                value={filters.vendor}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, vendor: e.target.value }))
                }
                className="px-3 py-2 bg-black/50 border border-white/15 rounded-xl text-xs text-gray-100"
              >
                <option value="all">All Vendors</option>
                {CANONICAL_VENDORS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by category"
              value={filters.category}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, category: e.target.value }))
              }
              className="px-3 py-2 bg-black/50 border border-white/15 rounded-xl text-xs text-gray-100"
            >
              <option value="all">All Categories</option>
              {facets.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by currency"
              value={filters.currency}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, currency: e.target.value }))
              }
              className="px-3 py-2 bg-black/50 border border-white/15 rounded-xl text-xs text-gray-100"
            >
              <option value="all">All Currencies</option>
              {(
                [
                  "gold",
                  "alliance_points",
                  "tel_var",
                  "archival_fortunes",
                ] as const
              ).map((c) => (
                <option key={c} value={c}>
                  {formatCurrencyLabel(c)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by quality"
              value={filters.quality}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, quality: e.target.value }))
              }
              className="px-3 py-2 bg-black/50 border border-white/15 rounded-xl text-xs text-gray-100"
            >
              <option value="all">All Qualities</option>
              {facets.qualities.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>

            {facets.slotsAndArmor.length > 0 && (
              <select
                aria-label="Filter by slot or armor type"
                value={filters.slotOrArmor}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    slotOrArmor: e.target.value,
                  }))
                }
                className="px-3 py-2 bg-black/50 border border-white/15 rounded-xl text-xs text-gray-100"
              >
                <option value="all">All Slots / Types</option>
                {facets.slotsAndArmor.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({ ...prev, newOnly: !prev.newOnly }))
              }
              aria-pressed={filters.newOnly}
              className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors ${
                filters.newOnly
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/40"
                  : "bg-black/40 text-gray-300 border-white/15 hover:bg-white/5"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Debut / New Only</span>
            </button>
          </div>
        </section>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-between gap-3 text-xs text-red-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                filters.view === "current"
                  ? loadCurrent()
                  : loadHistory(historyVendorId, true)
              }
              className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-white font-medium"
            >
              Retry
            </button>
          </div>
        )}

        {/* Current Inventory View */}
        {filters.view === "current" ? (
          loadingCurrent ? (
            <div className="grid grid-cols-1 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="glass rounded-2xl border border-white/10 p-6 animate-pulse h-40"
                />
              ))}
            </div>
          ) : currentRotations.length === 0 ? (
            <div className="glass rounded-2xl border border-white/10 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-gray-200">
                No vendor inventory is currently published.
              </p>
              <p className="text-xs text-gray-400">
                The vendor cache may be refreshing or temporarily cleared by an
                administrator.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {visibleVendors.map((meta) => {
                const rot = currentRotations.find(
                  (r) => r.vendor_id === meta.id,
                );
                const filteredItems = rot
                  ? filterVendorItems(rot.items || [], filters)
                  : [];

                // If user has active filters and this vendor has no matching items, hide empty cards unless explicitly selected
                if (
                  hasActiveFilters &&
                  filters.vendor === "all" &&
                  filteredItems.length === 0
                ) {
                  return null;
                }

                return (
                  <VendorCard
                    key={meta.id}
                    metadata={meta}
                    rotation={rot}
                    filteredItems={filteredItems}
                    variant="current"
                    detailsByUrl={detailsByUrl}
                    loadingDetailsByUrl={loadingDetailsByUrl}
                    onLoadItemDetails={handleLoadItemDetails}
                  />
                );
              })}
            </div>
          )
        ) : (
          /* Historical Rotations View */
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {CANONICAL_VENDORS.map((v) => {
                const selected = v.id === historyVendorId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setHistoryVendorId(v.id);
                      setFilters((prev) => ({ ...prev, vendor: v.id }));
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      selected
                        ? "bg-amber-500/20 text-amber-200 border-amber-500/40"
                        : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
                    }`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>

            {loadingHistory ? (
              <div className="glass rounded-2xl border border-white/10 p-10 text-center text-sm text-gray-400">
                Loading historical rotations for{" "}
                {selectedHistoryVendorMeta.name}...
              </div>
            ) : historyRotations.length === 0 ? (
              <div className="glass rounded-2xl border border-white/10 p-10 text-center text-xs text-gray-400">
                No historical rotations stored for{" "}
                {selectedHistoryVendorMeta.name}.
              </div>
            ) : (
              <div className="space-y-4">
                {historyRotations.map((rot) => {
                  const filteredItems = filterVendorItems(
                    rot.items || [],
                    filters,
                  );
                  return (
                    <VendorCard
                      key={`${rot.vendor_id}:${rot.rotation_id}`}
                      metadata={selectedHistoryVendorMeta}
                      rotation={rot}
                      filteredItems={filteredItems}
                      variant="history"
                      detailsByUrl={detailsByUrl}
                      loadingDetailsByUrl={loadingDetailsByUrl}
                      onLoadItemDetails={handleLoadItemDetails}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer with Data Source Disclosure */}
      <footer className="border-t border-white/10 py-6 mt-8 bg-black/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <p>
            Weekly vendor data served from{" "}
            <code className="text-amber-300/90">{apiHost}</code> &bull;{" "}
            Inventory sourced from{" "}
            <a
              href="https://eso-hub.com/en/weekly-vendors"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-400 hover:text-cyan-300"
            >
              ESO-Hub
            </a>
            .
          </p>
          <a
            href="https://gitlab.com/bherville/apps/mundus/-/releases"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 hover:text-amber-200 font-medium"
          >
            Get Mundus Desktop for Owned Item Tracking &amp; Watchlists &rarr;
          </a>
        </div>
      </footer>
    </div>
  );
};
