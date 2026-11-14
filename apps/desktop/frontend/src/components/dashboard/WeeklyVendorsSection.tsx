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
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useVendorStore, VendorViewItem, VendorCardData } from "../../stores/vendorStore";
import { HelpButton } from "../help/HelpButton";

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

      {/* Tabs & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 border-b border-eso-charcoal/40 pb-2 md:border-b-0 md:pb-0">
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
              if (!historyByVendor[historyVendorId]) {
                fetchVendorHistory(historyVendorId, 1);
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

        {/* Search & Filter Bar */}
        {activeTab === "current" && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-eso-stone absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={t("vendors.searchPlaceholder", "Search items or sets...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-1.5 bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light placeholder-eso-stone focus:outline-none focus:border-eso-gold"
              />
            </div>

            <select
              value={selectedVendorFilter}
              onChange={(e) => setSelectedVendorFilter(e.target.value)}
              className="bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light px-2.5 py-1.5 focus:outline-none focus:border-eso-gold"
            >
              <option value="all">All Vendors</option>
              <option value="golden_vendor">Golden Vendor</option>
              <option value="luxury_furnisher">Luxury Furnisher</option>
              <option value="filer_ool">Filer Ool</option>
              <option value="tel_var_merchant">Tel Var Merchant</option>
              <option value="script_vendor">Script Vendor</option>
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
          </div>
        )}
      </div>

      {/* Tab 1: Current Inventory View */}
      {activeTab === "current" && (
        <div className="space-y-6">
          {filteredVendors.map((vendor) => (
            <VendorCard
              key={vendor.metadata.id}
              vendor={vendor}
              searchQuery={searchQuery}
              currencyFilter={selectedCurrencyFilter}
              onToggleWatch={handleToggleWatch}
            />
          ))}
        </div>
      )}

      {/* Tab 2: Historical Archive */}
      {activeTab === "history" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs text-eso-stone">Select Vendor:</span>
            <select
              value={historyVendorId}
              onChange={(e) => {
                setHistoryVendorId(e.target.value);
                fetchVendorHistory(e.target.value, 1);
              }}
              className="bg-eso-charcoal/60 border border-eso-charcoal rounded-lg text-xs text-eso-light px-3 py-1.5"
            >
              <option value="golden_vendor">Golden Vendor (Adhazabi Aba-daro)</option>
              <option value="luxury_furnisher">Luxury Furnisher (Zanil Theran)</option>
              <option value="filer_ool">Filer Ool (Infinite Archive)</option>
              <option value="tel_var_merchant">Tel Var Merchant</option>
              <option value="script_vendor">Script Vendor (Scholarium)</option>
            </select>
          </div>

          {isLoadingHistory ? (
            <div className="py-12 text-center text-xs text-eso-stone">Loading vendor archives...</div>
          ) : (historyByVendor[historyVendorId] || []).length === 0 ? (
            <div className="py-8 text-center text-xs text-eso-stone bg-eso-charcoal/20 rounded-xl border border-eso-charcoal/40">
              No previous rotation records available yet.
            </div>
          ) : (
            <div className="space-y-3">
              {(historyByVendor[historyVendorId] || []).map((rot: any) => (
                <div key={rot.rotation_id} className="p-4 bg-eso-charcoal/30 border border-eso-charcoal rounded-lg space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-eso-gold">Cycle {rot.rotation_id}</span>
                    <span className="text-eso-stone">{new Date(rot.start_time).toLocaleDateString()}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {(rot.items || []).map((it: any) => (
                      <div key={it.id || it.name} className="p-2 bg-eso-charcoal/50 rounded border border-eso-charcoal/60 text-xs">
                        <div className="text-eso-light font-medium">{it.name}</div>
                        <div className="text-[11px] text-eso-stone">{it.category}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Watchlist Management */}
      {activeTab === "watchlist" && (
        <div className="space-y-4">
          <form onSubmit={handleAddCustomWatch} className="flex gap-2">
            <input
              type="text"
              placeholder="Add monster set, script, or furnishing name to watchlist..."
              value={newWatchPattern}
              onChange={(e) => setNewWatchPattern(e.target.value)}
              className="flex-1 bg-eso-charcoal/40 border border-eso-charcoal rounded-lg text-xs text-eso-light px-3 py-2 placeholder-eso-stone focus:outline-none focus:border-eso-gold"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors"
            >
              Add to Watchlist
            </button>
          </form>

          {watchlist.length === 0 ? (
            <div className="py-8 text-center text-xs text-eso-stone bg-eso-charcoal/20 rounded-xl border border-eso-charcoal/40">
              Your watchlist is currently empty. Star items in the inventory or type a search pattern above to get notified when desired sets or items appear!
            </div>
          ) : (
            <div className="divide-y divide-eso-charcoal/40 bg-eso-charcoal/20 border border-eso-charcoal/60 rounded-xl overflow-hidden">
              {watchlist.map((w) => (
                <div key={w.id} className="p-3.5 flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-eso-gold fill-eso-gold" />
                    <span className="font-semibold text-eso-light">{w.pattern}</span>
                    {w.vendor_id && (
                      <span className="text-[10px] font-mono text-eso-stone px-1.5 py-0.5 rounded bg-eso-charcoal">
                        {w.vendor_id}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeWatchItem(w.id)}
                    className="text-xs text-rose-400 hover:text-rose-300 transition-colors"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface VendorCardProps {
  vendor: VendorCardData;
  searchQuery: string;
  currencyFilter: string;
  onToggleWatch: (item: VendorViewItem, vendorId: string) => void;
}

function VendorCard({ vendor, searchQuery, currencyFilter, onToggleWatch }: VendorCardProps) {
  const items = useMemo(() => {
    if (!vendor.rotation?.items) return [];
    return vendor.rotation.items.filter((it) => {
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
  }, [vendor.rotation?.items, currencyFilter, searchQuery]);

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
          <div>Next Reset: <strong className="text-eso-light">{vendor.status.formatted_duration}</strong></div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-6 text-center text-xs text-eso-stone italic">
          {searchQuery ? "No matching items for this vendor." : "Inventory updating or currently unavailable."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {items.map((it) => (
            <div
              key={it.id || it.name}
              className={`p-3 rounded-lg border flex items-start justify-between gap-3 transition-colors ${
                it.is_watched
                  ? "bg-eso-gold/5 border-eso-gold/40 shadow-sm"
                  : "bg-eso-charcoal/40 border-eso-charcoal/60 hover:border-eso-charcoal"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs text-eso-light">{it.name}</span>
                  {it.slot && (
                    <span className="text-[10px] font-mono text-eso-stone px-1.5 py-0.2 rounded bg-eso-charcoal/80">
                      {it.slot}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-eso-stone flex items-center gap-2">
                  <span>{it.category}</span>
                  {it.set_name && <span className="text-eso-gold/80">• {it.set_name}</span>}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(it.prices || []).map((p, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-eso-navy/60 border border-eso-charcoal text-eso-light"
                    >
                      <CurrencyIcon currency={p.currency} />
                      <span>{p.amount.toLocaleString()}</span>
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleWatch(it, vendor.metadata.id)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                  it.is_watched
                    ? "text-eso-gold hover:bg-eso-gold/10"
                    : "text-eso-stone/60 hover:text-eso-light hover:bg-eso-charcoal"
                }`}
                title={it.is_watched ? "Remove from watchlist" : "Add to watchlist"}
              >
                <Star className={`w-4 h-4 ${it.is_watched ? "fill-eso-gold" : ""}`} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CurrencyIcon({ currency }: { currency: string }) {
  switch (currency) {
    case "alliance_points":
      return <Swords className="w-3 h-3 text-emerald-400" />;
    case "tel_var":
      return <Gem className="w-3 h-3 text-cyan-400" />;
    case "archival_fortunes":
      return <Scroll className="w-3 h-3 text-purple-400" />;
    default:
      return <Coins className="w-3 h-3 text-amber-400" />;
  }
}
