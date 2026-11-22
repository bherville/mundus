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
import { TimezoneSelector } from "../components/TimezoneSelector";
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
import { SiteNavbar } from "../components/SiteNavbar";
import { SiteFooter } from "../components/SiteFooter";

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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = serializeFiltersToSearch(filters);
    const nextUrl = `${window.location.pathname}${qs}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [filters]);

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

  const totalMatchingItems = useMemo(() => {
    if (filters.view === "history") {
      return (historyByVendor[historyVendorId] || []).reduce(
        (acc, r) => acc + filterVendorItems(r.items || [], filters).length,
        0,
      );
    }
    return visibleVendors.reduce((acc, meta) => {
      const rot = currentRotations.find((r) => r.vendor_id === meta.id);
      return (
        acc + (rot ? filterVendorItems(rot.items || [], filters).length : 0)
      );
    }, 0);
  }, [
    filters,
    historyByVendor,
    historyVendorId,
    visibleVendors,
    currentRotations,
  ]);

  const selectedHistoryVendorMeta =
    CANONICAL_VENDORS.find((v) => v.id === historyVendorId) ||
    CANONICAL_VENDORS[0];

  const historyRotations = historyByVendor[historyVendorId] || [];
  const apiHost = getVendorsApiBaseUrl();

  return (
    <div className="min-h-screen flex flex-col text-neutral-100">
      <SiteNavbar />

      {/* Hero Section */}
      <section className="pt-12 pb-10 md:pt-16 md:pb-12 border-b border-white/[0.06]">
        <div className="site-container space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-4">
              <div className="badge badge-gold gap-2">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>
                  Elder Scrolls Online &bull; Live &amp; Historical Stock
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-neutral-100 tracking-tight">
                Mundus Weekly Vendor Rests
              </h1>
              <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
                Track rotating monster helms, Cyrodiil overflow jewelry, Luxury
                Furnishings, Infinite Archive wares, Tel Var lockboxes, and
                Scholarium scripts using the same live feed as Mundus Desktop.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start lg:self-end">
              <TimezoneSelector />
              <button
                type="button"
                onClick={() =>
                  filters.view === "current"
                    ? loadCurrent()
                    : loadHistory(historyVendorId, true)
                }
                disabled={loadingCurrent || loadingHistory}
                aria-label="Refresh vendor data"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass hover:bg-white/[0.08] border border-white/[0.12] text-xs sm:text-sm font-semibold text-neutral-200 transition-all disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 text-amber-400 ${
                    loadingCurrent || loadingHistory ? "animate-spin" : ""
                  }`}
                />
                <span>Refresh Feed</span>
              </button>
            </div>
          </div>

          {/* Live Reset Countdown Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="glass rounded-3xl p-5 sm:p-6 border border-white/[0.08] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      weekendStatus.isActive
                        ? "bg-emerald-400 animate-pulse"
                        : "bg-amber-400"
                    }`}
                  />
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    Weekend Vendors (Fri 00:00 &ndash; Mon 12:00 UTC)
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-neutral-100">
                  The Golden, Dalvin Lindres &amp; Zanil Theran
                </h2>
                <p className="text-xs text-neutral-400">
                  Cyrodiil Alliance Gates &amp; Hollow City, Coldharbour
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-mono">
                  {weekendStatus.isActive ? "Departs in" : "Arrives in"}
                </div>
                <div
                  className={`text-base sm:text-lg font-bold font-mono ${
                    weekendStatus.isActive
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {weekendStatus.formattedDuration}
                </div>
              </div>
            </div>

            <div className="glass rounded-3xl p-5 sm:p-6 border border-white/[0.08] flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    Weekly Tuesday Reset (10:00 UTC)
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-neutral-100">
                  Filer Ool, Tel Var &amp; Chronicler Firandil
                </h2>
                <p className="text-xs text-neutral-400">
                  Infinite Archive, Imperial City Sewers &amp; The Scholarium
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-mono">
                  Next Reset
                </div>
                <div className="text-base sm:text-lg font-bold font-mono text-cyan-300">
                  {tuesdayStatus.formattedDuration}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="flex-1 site-container py-8 md:py-10 space-y-8">
        {/* Control Bar */}
        <section className="glass rounded-3xl p-6 sm:p-7 border border-white/[0.08] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="inline-flex rounded-full bg-white/[0.03] p-1.5 border border-white/[0.06] self-start">
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, view: "current" }))
                }
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  filters.view === "current"
                    ? "bg-amber-400 text-neutral-950 shadow-[0_0_15px_rgba(212,175,55,0.25)]"
                    : "text-neutral-300 hover:text-white"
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
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  filters.view === "history"
                    ? "bg-amber-400 text-neutral-950 shadow-[0_0_15px_rgba(212,175,55,0.25)]"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Historical Rotations</span>
              </button>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="font-mono text-neutral-400">
                Showing{" "}
                <strong className="text-neutral-100">
                  {totalMatchingItems}
                </strong>{" "}
                item{totalMatchingItems === 1 ? "" : "s"}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear all filters</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search items or sets"
                value={filters.query}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, query: e.target.value }))
                }
                placeholder="Search item, set, or category..."
                className="w-full pl-10 pr-3 py-2.5 bg-[#0a0c13]/90 border border-white/[0.08] rounded-xl text-xs sm:text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50"
              />
            </div>

            {filters.view === "current" && (
              <select
                aria-label="Filter by vendor"
                value={filters.vendor}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, vendor: e.target.value }))
                }
                className="px-3 py-2.5 bg-[#0a0c13]/90 border border-white/[0.08] rounded-xl text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-amber-400/50"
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
              className="px-3 py-2.5 bg-[#0a0c13]/90 border border-white/[0.08] rounded-xl text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-amber-400/50"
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
              className="px-3 py-2.5 bg-[#0a0c13]/90 border border-white/[0.08] rounded-xl text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-amber-400/50"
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
              className="px-3 py-2.5 bg-[#0a0c13]/90 border border-white/[0.08] rounded-xl text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-amber-400/50"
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
                className="px-3 py-2.5 bg-[#0a0c13]/90 border border-white/[0.08] rounded-xl text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-amber-400/50"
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
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                filters.newOnly
                  ? "bg-cyan-400/15 text-cyan-300 border-cyan-400/40 shadow-[0_0_15px_rgba(6,182,212,0.18)]"
                  : "bg-[#0a0c13]/90 text-neutral-300 border-white/[0.08] hover:border-white/[0.2]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Debut / New Only</span>
            </button>
          </div>
        </section>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-200">
            <div className="flex items-center gap-2.5">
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
              className="px-3.5 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-white font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {/* Current Inventory View */}
        {filters.view === "current" ? (
          loadingCurrent ? (
            <div className="grid grid-cols-1 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="glass rounded-3xl border border-white/[0.08] p-8 animate-pulse h-44"
                />
              ))}
            </div>
          ) : currentRotations.length === 0 ? (
            <div className="glass rounded-3xl border border-white/[0.08] p-12 text-center space-y-2">
              <p className="text-base font-semibold text-neutral-200">
                No vendor inventory is currently published.
              </p>
              <p className="text-xs sm:text-sm text-neutral-400">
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
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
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
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer ${
                      selected
                        ? "bg-amber-400/15 text-amber-300 border-amber-400/40 shadow-[0_0_18px_rgba(212,175,55,0.16)]"
                        : "glass text-neutral-300 border-white/[0.08] hover:border-white/[0.2]"
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{v.name}</div>
                    <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                      {v.zone}
                    </div>
                  </button>
                );
              })}
            </div>

            {loadingHistory ? (
              <div className="glass rounded-3xl border border-white/[0.08] p-12 text-center text-sm text-neutral-400">
                Loading historical rotations for{" "}
                {selectedHistoryVendorMeta.name}...
              </div>
            ) : historyRotations.length === 0 ? (
              <div className="glass rounded-3xl border border-white/[0.08] p-12 text-center text-xs sm:text-sm text-neutral-400">
                No historical rotations stored for{" "}
                {selectedHistoryVendorMeta.name}.
              </div>
            ) : (
              <div className="space-y-6">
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

      <SiteFooter apiHost={apiHost} />
    </div>
  );
};
