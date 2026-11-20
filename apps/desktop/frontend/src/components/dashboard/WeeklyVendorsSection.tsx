import React, { useState, useEffect, useMemo } from "react";
import {
  CalendarClock,
  RefreshCw,
  Search,
  Star,
  MapPin,
  Clock,
  Sparkles,
  ExternalLink,
  History,
  Shield,
  Coins,
  Gem,
  Swords,
  Scroll,
  CheckCircle2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useVendorStore, VendorViewItem, VendorCardData } from "../../stores/vendorStore";
import { formatUtcDateRange } from "../../utils/date";
import { HelpButton } from "../help/HelpButton";
import { VendorItemCard } from "./VendorItemCard";

export function WeeklyVendorsSection() {
  const { t } = useTranslation();
  const {
    vendors,
    watchlist,
    watchlistMatchCount,
    isLoading,
    isRefreshing,
    fetchVendors,
    addWatchItem,
    removeWatchItem,
    historyByVendor,
    fetchVendorHistory,
    isLoadingHistory,
  } = useVendorStore();

  const [activeTab, setActiveTab] = useState<"current" | "history" | "watchlist">("current");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVendorFilter, setSelectedVendorFilter] = useState<string>("all");
  const [selectedCurrencyFilter, setSelectedCurrencyFilter] = useState<string>("all");
  const [onlyUnowned, setOnlyUnowned] = useState(false);
  const [newWatchPattern, setNewWatchPattern] = useState("");
  const [historyVendorId, setHistoryVendorId] = useState<string>("golden_vendor");

  useEffect(() => {
    fetchVendors(false);
  }, [fetchVendors]);

  // Live timer tick every 30 seconds
  const [, setTicker] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTicker((prev) => prev + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const weekendStatus = useMemo(() => {
    const g = vendors.find((v) => v.metadata.id === "golden_vendor");
    return g?.status;
  }, [vendors]);

  const tuesdayStatus = useMemo(() => {
    const f = vendors.find((v) => v.metadata.id === "filer_ool");
    return f?.status;
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      if (selectedVendorFilter !== "all" && v.metadata.id !== selectedVendorFilter) {
        return false;
      }
      return true;
    });
  }, [vendors, selectedVendorFilter]);

  const handleToggleWatch = (item: VendorViewItem, vendorId: string) => {
    if (item.is_watched) {
      removeWatchItem(item.watch_pattern || item.name);
    } else {
      addWatchItem(item.name, vendorId);
    }
  };

  const handleAddCustomWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWatchPattern.trim()) return;
    addWatchItem(newWatchPattern.trim());
    setNewWatchPattern("");
  };

  // Sync active vendor in archive with filter toolbar if specific vendor chosen
  useEffect(() => {
    if (selectedVendorFilter !== "all") {
      setHistoryVendorId(selectedVendorFilter);
      if (!historyByVendor[selectedVendorFilter]) {
        fetchVendorHistory(selectedVendorFilter, 1);
      }
    }
  }, [selectedVendorFilter, historyByVendor, fetchVendorHistory]);

  // Compute matched items for Watchlist Tab
  const { availableWatchedItems, pendingWatchItems } = useMemo(() => {
    const currentItemsMap = new Map<string, { item: VendorViewItem; vendor: VendorCardData }>();
    for (const v of vendors) {
      for (const it of v.rotation?.items || []) {
        currentItemsMap.set(it.name.toLowerCase(), { item: it, vendor: v });
      }
    }

    const available: { item: VendorViewItem; vendor: VendorCardData; watchPattern: string }[] = [];
    const pending: { watch: typeof watchlist[0]; previewItem?: VendorViewItem }[] = [];

    for (const w of watchlist) {
      const p = w.pattern.toLowerCase();
      let foundInCurrent = false;

      for (const [name, entry] of currentItemsMap.entries()) {
        if (
          name.includes(p) ||
          entry.item.set_name?.toLowerCase().includes(p) ||
          entry.item.category?.toLowerCase().includes(p)
        ) {
          if (!w.vendor_id || w.vendor_id === entry.vendor.metadata.id) {
            available.push({
              item: entry.item,
              vendor: entry.vendor,
              watchPattern: w.pattern,
            });
            foundInCurrent = true;
          }
        }
      }

      if (!foundInCurrent) {
        pending.push({ watch: w });
      }
    }

    return { availableWatchedItems: available, pendingWatchItems: pending };
  }, [vendors, watchlist]);

  return (
    <div className="bg-eso-navy/40 border border-eso-charcoal rounded-xl overflow-hidden space-y-6 p-6">
      {/* Header and Countdown Banners */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-eso-charcoal/50 pb-5">
        <div>
          <h2 className="text-xl font-display text-eso-light flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-eso-gold" />
            <span>{t("vendors.title", "Weekly Reset Tracker")}</span>
            <HelpButton topicId="dashboard-and-vendors#weekly-reset-tracker" />
          </h2>
          <p className="text-xs text-eso-stone mt-1">
            {t(
              "vendors.subtitle",
              "Track rotating monster sets, luxury furniture, antiquity leads, Tel Var caches, and Scholarium scripts.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Weekend Vendor Timer Pill */}
          {weekendStatus && (
            <div
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                weekendStatus.is_active
                  ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-400"
                  : "bg-amber-950/30 border-amber-500/30 text-amber-400"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${weekendStatus.is_active ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
              <span>
                <strong>Cyrodiil & Luxury:</strong>{" "}
                {weekendStatus.is_active
                  ? `Departs in ${weekendStatus.formatted_duration}`
                  : `Arrives in ${weekendStatus.formatted_duration}`}
              </span>
            </div>
          )}

          {/* Tuesday Weekly Timer Pill */}
          {tuesdayStatus && (
            <div className="px-3 py-1.5 rounded-lg border border-eso-charcoal bg-eso-charcoal/40 text-eso-light text-xs font-medium flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-eso-gold" />
              <span>
                <strong>Tuesday Reset:</strong> {tuesdayStatus.formatted_duration}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => fetchVendors(true)}
            disabled={isRefreshing || isLoading}
            className="p-2 bg-eso-charcoal text-eso-stone hover:text-eso-light rounded-lg hover:bg-eso-charcoal/80 transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh vendor inventory"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-eso-gold" : ""}`} />
          </button>
        </div>
      </div>

      {/* Persistent Controls Bar: Tabs on Left, Filter Controls on Right */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-eso-charcoal/40 pb-2 lg:border-b-0 lg:pb-0 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("current")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "current"
                ? "bg-eso-gold text-eso-navy shadow-sm"
                : "text-eso-stone hover:bg-eso-charcoal/40 hover:text-eso-light"
            }`}
          >
            {t("vendors.tabs.current", "Current Inventory")}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("history");
              const targetVendor = selectedVendorFilter !== "all" ? selectedVendorFilter : historyVendorId;
              if (!historyByVendor[targetVendor]) {
                fetchVendorHistory(targetVendor, 1);
              }
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "history"
                ? "bg-eso-gold text-eso-navy shadow-sm"
                : "text-eso-stone hover:bg-eso-charcoal/40 hover:text-eso-light"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>{t("vendors.tabs.history", "Archive")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("watchlist")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "watchlist"
                ? "bg-eso-gold text-eso-navy shadow-sm"
                : "text-eso-stone hover:bg-eso-charcoal/40 hover:text-eso-light"
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>{t("vendors.tabs.watchlist", "Watchlist")}</span>
            {watchlistMatchCount > 0 && (
              <span className="ml-1 bg-eso-gold text-eso-navy px-1.5 py-0.2 rounded-full font-bold text-[10px]">
                {watchlistMatchCount}
              </span>
            )}
          </button>
        </div>

        {/* Unified Search & Filter Toolbar across all tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-eso-stone absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={t("vendors.searchPlaceholder", "Search items, sets, or scripts...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-3 py-1.5 bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light placeholder-eso-stone focus:outline-none focus:border-eso-gold min-w-[200px]"
            />
          </div>

          <select
            value={selectedVendorFilter}
            onChange={(e) => {
              setSelectedVendorFilter(e.target.value);
              if (e.target.value !== "all") {
                setHistoryVendorId(e.target.value);
                if (!historyByVendor[e.target.value]) {
                  fetchVendorHistory(e.target.value, 1);
                }
              }
            }}
            className="bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light px-2.5 py-1.5 focus:outline-none focus:border-eso-gold"
          >
            <option value="all">All Vendors</option>
            <option value="golden_vendor">Golden Vendor (Adhazabi Aba-daro)</option>
            <option value="golden_assistant">Golden's Assistant (Dalvin Lindres)</option>
            <option value="luxury_furnisher">Luxury Furnisher (Zanil Theran)</option>
            <option value="filer_ool">Filer Ool (Infinite Archive)</option>
            <option value="tel_var_merchant">Tel Var Merchant</option>
            <option value="script_vendor">Script Vendor (Scholarium)</option>
          </select>

          <select
            value={selectedCurrencyFilter}
            onChange={(e) => setSelectedCurrencyFilter(e.target.value)}
            className="bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light px-2.5 py-1.5 focus:outline-none focus:border-eso-gold"
          >
            <option value="all">All Currencies</option>
            <option value="gold">Gold</option>
            <option value="alliance_points">Alliance Points</option>
            <option value="tel_var">Tel Var</option>
            <option value="archival_fortunes">Archival Fortunes</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyUnowned((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
              onlyUnowned
                ? "bg-emerald-950/80 border-emerald-500/60 text-emerald-300 shadow-sm"
                : "bg-eso-charcoal/40 border-eso-charcoal text-eso-stone hover:text-eso-light hover:border-eso-charcoal-light"
            }`}
            title="Show only items not yet owned or collected"
          >
            <CheckCircle2 className={`w-3.5 h-3.5 ${onlyUnowned ? "text-emerald-400" : "text-eso-stone"}`} />
            <span>Unowned Only</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Current Inventory View */}
      {activeTab === "current" && (
        <div className="space-y-6">
          {filteredVendors.map((vendor) => (
            <CurrentVendorCard
              key={vendor.metadata.id}
              vendor={vendor}
              searchQuery={searchQuery}
              currencyFilter={selectedCurrencyFilter}
              onlyUnowned={onlyUnowned}
              onToggleWatch={handleToggleWatch}
            />
          ))}
        </div>
      )}

      {/* Tab 2: Historical Archive (Unified Grouping & Style Parity) */}
      {activeTab === "history" && (
        <div className="space-y-6">
          {filteredVendors.map((vendor) => {
            const historyRotations = historyByVendor[vendor.metadata.id] || [];
            return (
              <ArchiveVendorCard
                key={vendor.metadata.id}
                vendor={vendor}
                rotations={historyRotations}
                isLoading={isLoadingHistory}
                searchQuery={searchQuery}
                currencyFilter={selectedCurrencyFilter}
                onlyUnowned={onlyUnowned}
                onToggleWatch={handleToggleWatch}
                onLoadHistory={() => fetchVendorHistory(vendor.metadata.id, 1)}
              />
            );
          })}
        </div>
      )}

      {/* Tab 3: Watchlist View (Unified Grouping & Style Parity) */}
      {activeTab === "watchlist" && (
        <div className="space-y-6">
          {/* Add Pattern Form */}
          <form onSubmit={handleAddCustomWatch} className="flex gap-2">
            <input
              type="text"
              placeholder="Add monster set, script, lead, or furnishing name to watchlist..."
              value={newWatchPattern}
              onChange={(e) => setNewWatchPattern(e.target.value)}
              className="flex-1 bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light px-3 py-2 placeholder-eso-stone focus:outline-none focus:border-eso-gold"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
            >
              Add to Watchlist
            </button>
          </form>

          {/* Section 1: Available This Week (In Stock) */}
          {availableWatchedItems.length > 0 && (
            <div className="bg-eso-charcoal/25 border border-eso-charcoal/80 rounded-xl p-4.5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-eso-charcoal/40 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-base font-semibold text-eso-light">Available This Week (In Stock)</h3>
                  <span className="text-xs bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                    {availableWatchedItems.length}
                  </span>
                </div>
                <div className="text-xs text-eso-stone">Visit vendor to purchase</div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {availableWatchedItems.map(({ item, vendor }) => (
                  <VendorItemCard
                    key={`${vendor.metadata.id}-${item.id || item.name}`}
                    item={item}
                    vendorId={vendor.metadata.id}
                    vendorName={vendor.metadata.name}
                    vendorLocation={`${vendor.metadata.zone} — ${vendor.metadata.location}`}
                    variant="watchlist"
                    isAvailableNow={true}
                    onToggleWatch={handleToggleWatch}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Section 2: Waiting for Rotation */}
          <div className="bg-eso-charcoal/25 border border-eso-charcoal/80 rounded-xl p-4.5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-eso-charcoal/40 pb-3">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-eso-gold fill-eso-gold" />
                <h3 className="text-base font-semibold text-eso-light">Waiting for Rotation</h3>
                <span className="text-xs bg-eso-charcoal text-eso-stone px-2 py-0.5 rounded-full">
                  {pendingWatchItems.length}
                </span>
              </div>
            </div>

            {pendingWatchItems.length === 0 ? (
              <div className="py-6 text-center text-xs text-eso-stone italic">
                {watchlist.length === 0
                  ? "Your watchlist is currently empty. Star items in Current Inventory or Archive, or add custom names above."
                  : "All your watched items are currently available in vendor inventories!"}
              </div>
            ) : (
              <div className="divide-y divide-eso-charcoal/40 bg-eso-charcoal/20 border border-eso-charcoal/60 rounded-xl overflow-hidden">
                {pendingWatchItems.map(({ watch }) => (
                  <div key={watch.id} className="p-3.5 flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2.5">
                      <Star className="w-4 h-4 text-eso-gold fill-eso-gold shrink-0" />
                      <span className="font-semibold text-eso-light">{watch.pattern}</span>
                      {watch.vendor_id && (
                        <span className="text-[10px] font-mono text-eso-stone px-1.5 py-0.5 rounded bg-eso-charcoal">
                          {watch.vendor_id}
                        </span>
                      )}
                      <span className="text-[10px] text-eso-stone/60">
                        Added {new Date(watch.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeWatchItem(watch.id)}
                      className="text-xs text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface CurrentVendorCardProps {
  vendor: VendorCardData;
  searchQuery: string;
  currencyFilter: string;
  onlyUnowned: boolean;
  onToggleWatch: (item: VendorViewItem, vendorId: string) => void;
}

function CurrentVendorCard({ vendor, searchQuery, currencyFilter, onlyUnowned, onToggleWatch }: CurrentVendorCardProps) {
  const items = useMemo(() => {
    if (!vendor.rotation?.items) return [];
    return vendor.rotation.items.filter((it) => {
      if (onlyUnowned) {
        const isOwned = it.ownership && it.ownership.status !== "unowned";
        if (isOwned) return false;
      }
      if (currencyFilter !== "all") {
        const matchesCurr = (it.prices || []).some((p) => p.currency === currencyFilter);
        if (!matchesCurr) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const mName = it.name.toLowerCase().includes(q);
        const mSet = it.set_name?.toLowerCase().includes(q);
        const mCat = (it.category || "").toLowerCase().includes(q);
        if (!mName && !mSet && !mCat) return false;
      }
      return true;
    });
  }, [vendor.rotation?.items, currencyFilter, searchQuery, onlyUnowned]);

  return (
    <div className="bg-eso-charcoal/25 border border-eso-charcoal/80 rounded-xl p-4.5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-eso-charcoal/40 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-eso-light">{vendor.metadata.name}</h3>
            <span className="text-xs text-eso-gold">({vendor.metadata.title})</span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                vendor.status.is_active
                  ? "bg-emerald-950/60 text-emerald-400 border border-emerald-500/30"
                  : "bg-amber-950/60 text-amber-400 border border-amber-500/30"
              }`}
            >
              {vendor.status.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-eso-stone mt-0.5">
            <MapPin className="w-3.5 h-3.5 text-eso-gold/80" />
            <span>
              {vendor.metadata.zone} — {vendor.metadata.location}
            </span>
          </div>
        </div>

        <div className="text-xs text-eso-stone text-right">
          <div>
            Next Reset: <strong className="text-eso-light">{vendor.status.formatted_duration}</strong>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-6 text-center text-xs text-eso-stone italic">
          {searchQuery || onlyUnowned
            ? "No matching items for this vendor."
            : "Inventory updating or currently unavailable."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {items.map((it) => (
            <VendorItemCard
              key={it.id || it.name}
              item={it}
              vendorId={vendor.metadata.id}
              vendorName={vendor.metadata.name}
              vendorLocation={`${vendor.metadata.zone} — ${vendor.metadata.location}`}
              variant="current"
              onToggleWatch={onToggleWatch}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface ArchiveVendorCardProps {
  vendor: VendorCardData;
  rotations: any[];
  isLoading: boolean;
  searchQuery: string;
  currencyFilter: string;
  onlyUnowned: boolean;
  onToggleWatch: (item: VendorViewItem, vendorId: string) => void;
  onLoadHistory: () => void;
}

function ArchiveVendorCard({
  vendor,
  rotations,
  isLoading,
  searchQuery,
  currencyFilter,
  onlyUnowned,
  onToggleWatch,
  onLoadHistory,
}: ArchiveVendorCardProps) {
  useEffect(() => {
    if (rotations.length === 0 && !isLoading) {
      onLoadHistory();
    }
  }, [rotations.length, isLoading, onLoadHistory]);

  const filteredRotations = useMemo(() => {
    return rotations
      .map((rot) => {
        const filteredItems = (rot.items || []).filter((it: VendorViewItem) => {
          if (onlyUnowned) {
            const isOwned = it.ownership && it.ownership.status !== "unowned";
            if (isOwned) return false;
          }
          if (currencyFilter !== "all") {
            const matchesCurr = (it.prices || []).some((p) => p.currency === currencyFilter);
            if (!matchesCurr) return false;
          }
          if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            const mName = it.name.toLowerCase().includes(q);
            const mSet = it.set_name?.toLowerCase().includes(q);
            const mCat = (it.category || "").toLowerCase().includes(q);
            if (!mName && !mSet && !mCat) return false;
          }
          return true;
        });
        return { ...rot, items: filteredItems };
      })
      .filter((rot) => rot.items.length > 0);
  }, [rotations, currencyFilter, searchQuery, onlyUnowned]);

  return (
    <div className="bg-eso-charcoal/25 border border-eso-charcoal/80 rounded-xl p-4.5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-eso-charcoal/40 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-eso-light">{vendor.metadata.name}</h3>
            <span className="text-xs text-eso-gold">({vendor.metadata.title})</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-eso-stone mt-0.5">
            <MapPin className="w-3.5 h-3.5 text-eso-gold/80" />
            <span>
              {vendor.metadata.zone} — {vendor.metadata.location}
            </span>
          </div>
        </div>

        <div className="text-xs text-eso-stone">
          Archive Cycles Recorded: <strong className="text-eso-light">{rotations.length}</strong>
        </div>
      </div>

      {isLoading && rotations.length === 0 ? (
        <div className="py-6 text-center text-xs text-eso-stone">Loading historical cycles...</div>
      ) : filteredRotations.length === 0 ? (
        <div className="py-6 text-center text-xs text-eso-stone italic">
          {searchQuery ? "No matching historical items for this vendor." : "No previous rotation records available."}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRotations.map((rot) => (
            <div key={rot.rotation_id} className="space-y-2">
              <div className="flex justify-between items-center text-xs bg-eso-charcoal/40 px-3 py-1.5 rounded-lg border border-eso-charcoal/50">
                <span className="font-semibold text-eso-gold">Rotation {rot.rotation_id}</span>
                <span
                  className="text-eso-stone font-mono"
                  title={`Local time: ${new Date(rot.start_time).toLocaleString()} – ${new Date(rot.end_time).toLocaleString()}`}
                >
                  {formatUtcDateRange(rot.start_time, rot.end_time)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {rot.items.map((it: VendorViewItem) => (
                  <VendorItemCard
                    key={`${rot.rotation_id}-${it.id || it.name}`}
                    item={it}
                    vendorId={vendor.metadata.id}
                    vendorName={vendor.metadata.name}
                    vendorLocation={`${vendor.metadata.zone} — ${vendor.metadata.location}`}
                    variant="archive"
                    cycleLabel={`Cycle ${rot.rotation_id}`}
                    onToggleWatch={onToggleWatch}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
