import React, { useState, useEffect, useMemo, useRef } from "react";
import { useAddonStore } from "../stores/addonStore";
import {
  Compass,
  Loader2,
  Search,
  Download,
  ChevronDown,
  Grid,
  Heart,
  RefreshCw,
  X,
} from "lucide-react";
import { AppContextMenu } from "../components/ContextMenu";
import { ErrorBox } from "../components/UIComponents";
import { AddonUrlInput } from "../components/AddonUrlInput";
import { AddonCard } from "../components/AddonCard";
import { AutocompleteSearch } from "../components/AutocompleteSearch";
import { domain } from "../../wailsjs/go/models";
import { filterCatalogAddons } from "../utils/searchQuery";
import { HelpButton } from "../components/help/HelpButton";

export function BrowseView() {
  const [localError, setLocalError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isResolvingDeps, setIsResolvingDeps] = useState(false);
  const [resolvingAddonId, setResolvingAddonId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("updated-desc");
  const [showDirectInstall, setShowDirectInstall] = useState(false);
  const [filterFollowing, setFilterFollowing] = useState(false);

  const {
    catalog,
    browsedAddons,
    installed,
    isLoading,
    searchQuery,
    setSearchQuery,
    fetchCatalog,
    browseCatalog,
    isInstalling,
    openDependencyModal,
    setActiveAddonDetails,
    categories,
    fetchCategories,
    providers,
    selectedProvider,
    setSelectedProvider,
    fetchProviders,
    isFollowingAuthor,
    openShareLink,
  } = useAddonStore();

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  useEffect(() => {
    if (selectedProvider) {
      fetchCategories();
      browseCatalog("");
    }
  }, [selectedProvider, fetchCategories, browseCatalog]);

  // Live debounced search as the user types
  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      return;
    }
    const timer = setTimeout(() => {
      setLocalError(null);
      fetchCatalog(query).catch((err: any) => {
        setLocalError(err.message || String(err));
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, fetchCatalog]);

  // Handle category selection
  const handleCategoryClick = async (categoryName: string) => {
    setSelectedCategory(categoryName);
    setSearchQuery(""); // Clear search query when picking category to focus on browsing
    setLocalError(null);
    try {
      await browseCatalog(categoryName);
    } catch (err: any) {
      setLocalError(err.message || String(err));
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLocalError(null);
    try {
      await fetchCatalog(searchQuery);
    } catch (err: any) {
      setLocalError(err.message || String(err));
    }
  };

  const handleInstallFlow = async (
    urlOrId: string,
    searchAddon?: domain.AddonMetadata,
  ) => {
    setLocalError(null);
    const trimmed = (urlOrId || "").trim();

    if (
      !searchAddon &&
      (trimmed.startsWith("mundus:") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://"))
    ) {
      setIsResolvingDeps(true);
      try {
        await openShareLink(trimmed);
        return;
      } catch (err: any) {
        // Fall back to direct modal resolution
      } finally {
        setIsResolvingDeps(false);
      }
    }

    if (searchAddon) {
      setResolvingAddonId(urlOrId);
    } else {
      setIsResolvingDeps(true);
    }

    try {
      await openDependencyModal(urlOrId, searchAddon);
    } catch (err: any) {
      setLocalError(err.message || String(err));
    } finally {
      setResolvingAddonId(null);
      setIsResolvingDeps(false);
    }
  };

  // Unify and filter the displayed addons
  const displayAddons = useMemo(() => {
    let list: domain.AddonMetadata[] = [];
    let baseList: domain.AddonMetadata[] = [];
    if (searchQuery.trim()) {
      const map = new Map<string, domain.AddonMetadata>();
      for (const addon of browsedAddons) {
        const key = addon.id || addon.name || "";
        if (key) map.set(key, addon);
      }
      for (const addon of catalog) {
        const key = addon.id || addon.name || "";
        if (key) map.set(key, addon);
      }
      baseList = Array.from(map.values());
    } else {
      baseList = browsedAddons;
    }

    const base = baseList;
    if (searchQuery.trim()) {
      list = filterCatalogAddons(base, searchQuery, {
        isFollowingAuthor,
        selectedProvider,
      });
    } else {
      list = base;
    }

    if (filterFollowing) {
      list = list.filter((addon) =>
        addon.author && isFollowingAuthor(addon.provider_name || selectedProvider, addon.author)
      );
    }

    if (selectedCategory) {
      list = list.filter((addon) => addon.category === selectedCategory);
    }
    return list;
  }, [
    catalog,
    browsedAddons,
    searchQuery,
    selectedCategory,
    filterFollowing,
    isFollowingAuthor,
    selectedProvider,
  ]);

  // Sort displayed addons
  const sortedAddons = useMemo(() => {
    const list = [...displayAddons];
    if (sortBy === "name-asc") {
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else if (sortBy === "name-desc") {
      list.sort((a, b) => (b.name || "").localeCompare(a.name || ""));
    } else if (sortBy === "updated-desc") {
      list.sort((a, b) => (b.last_updated || 0) - (a.last_updated || 0));
    } else if (sortBy === "author-asc") {
      list.sort((a, b) => (a.author || "").localeCompare(b.author || ""));
    } else if (sortBy === "author-desc") {
      list.sort((a, b) => (b.author || "").localeCompare(a.author || ""));
    }
    return list;
  }, [displayAddons, sortBy]);

  // Infinite Scroll setup
  const [visibleCount, setVisibleCount] = useState(30);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(30);
  }, [selectedCategory, searchQuery, sortBy, catalog, browsedAddons]);

  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => prev + 30);
        }
      },
      { threshold: 0.1 },
    );

    if (sentinelRef.current) {
      observerRef.current.observe(sentinelRef.current);
    }

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
    };
  }, [sortedAddons.length]);

  const visibleAddons = useMemo(() => {
    return sortedAddons.slice(0, visibleCount);
  }, [sortedAddons, visibleCount]);

  return (
    <AppContextMenu
      getSections={() => [
        {
          id: "browse-view-actions",
          items: [
            {
              id: "browse-refresh-catalog",
              label: "Refresh Catalog",
              icon: RefreshCw,
              onSelect: () => {
                void fetchCatalog(searchQuery);
              },
            },
            ...(searchQuery || selectedCategory
              ? [
                  {
                    id: "browse-clear-filters",
                    label: "Clear Search / Filters",
                    icon: X,
                    onSelect: () => {
                      setSearchQuery("");
                      setSelectedCategory("");
                    },
                  },
                ]
              : []),
          ],
        },
      ]}
    >
      <div className="space-y-6 w-full max-w-[1600px] mx-auto pt-10 px-4">
      <div>
        <h1 className="text-3xl font-display text-eso-light mb-2 flex items-center gap-3">
          <Compass className="w-8 h-8 text-eso-gold" />
          <span>Browse Addons</span>
          <HelpButton topicId="managing-addons#browsing-catalogs" />
        </h1>
        <p className="text-eso-stone">
          Explore categories or search the global ESOUI catalog to discover and
          install addons.
        </p>
      </div>

      {/* Search and Category Pills section */}
      <div className="bg-eso-navy/50 p-6 rounded-xl border border-eso-charcoal space-y-6">
        <form onSubmit={handleSearch} className="flex gap-2">
          {providers && providers.length > 0 && (
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="bg-eso-charcoal text-eso-light border border-eso-charcoal-light rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-eso-gold shrink-0 cursor-pointer"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <AutocompleteSearch
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            installed={installed}
            showSyntaxes={true}
            enableAutocomplete={true}
          />
          <button
            type="submit"
            disabled={isLoading || !searchQuery.trim()}
            className="px-6 py-2 bg-eso-gold text-eso-navy font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Search className="w-5 h-5" />
            )}
            <span>Search</span>
          </button>
        </form>

        {/* Category Pills */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-eso-stone mb-3">
            Browse by Category
          </label>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
            <button
              onClick={() => setFilterFollowing(!filterFollowing)}
              className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                filterFollowing
                  ? "bg-red-500 text-white shadow-lg font-bold border border-transparent"
                  : "bg-eso-charcoal hover:bg-eso-charcoal-light text-red-400 hover:text-red-300 border border-transparent"
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${filterFollowing ? "fill-white" : ""}`}
              />
              <span>Following</span>
            </button>
            <button
              onClick={() => handleCategoryClick("")}
              className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
                !selectedCategory
                  ? "bg-eso-gold text-eso-navy shadow-lg font-bold"
                  : "bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-stone hover:text-eso-light border border-transparent"
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => handleCategoryClick(cat.name)}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-all ${
                  selectedCategory === cat.name
                    ? "bg-eso-gold text-eso-navy shadow-lg font-bold"
                    : "bg-eso-charcoal hover:bg-eso-charcoal-light text-eso-stone hover:text-eso-light border border-transparent"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Header with Sorting */}
      {sortedAddons.length > 0 && (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-eso-navy/35 px-4 py-3 rounded-lg border border-eso-charcoal/50">
          <div>
            <h3 className="text-sm font-semibold text-eso-light">
              {searchQuery ? (
                <>Search results for "{searchQuery}"</>
              ) : selectedCategory ? (
                <>
                  Browsing category:{" "}
                  <span className="text-eso-gold">{selectedCategory}</span>
                </>
              ) : (
                <>
                  Browsing <span className="text-eso-gold">All Categories</span>
                </>
              )}
              <span className="text-eso-stone ml-2">
                ({sortedAddons.length} found)
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-eso-stone whitespace-nowrap">
              Sort by
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-eso-charcoal text-eso-light border border-eso-charcoal-light rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-eso-gold"
            >
              <option value="updated-desc">Recently Updated</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="author-asc">Author (A-Z)</option>
              <option value="author-desc">Author (Z-A)</option>
            </select>
          </div>
        </div>
      )}

      {/* Main Browse list/grid area */}
      <div className="min-h-[250px]">
        {isLoading && visibleAddons.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-eso-gold" />
            <p className="text-eso-stone text-sm">
              Fetching catalog from ESOUI...
            </p>
          </div>
        ) : sortedAddons.length === 0 ? (
          // Empty State
          <div className="bg-eso-navy/30 border border-dashed border-eso-charcoal rounded-xl py-16 px-4 text-center">
            <Grid className="w-12 h-12 text-eso-charcoal-light mx-auto mb-4" />
            <h3 className="text-lg font-medium text-eso-light mb-1">
              No addons found
            </h3>
            <p className="text-eso-stone text-sm max-w-md mx-auto">
              Try adjusting your search terms or picking another category.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleAddons.map((addon) => {
                const installedMatch = installed.find(
                  (a) => a.metadata.id === addon.id,
                );
                const isInstalled = !!installedMatch;
                const isResolving = resolvingAddonId === addon.id;
                const folderName = installedMatch?.installed_path
                  ? installedMatch.installed_path.split(/[\\/]/).pop() || ""
                  : "";
                return (
                  <AddonCard
                    key={addon.id}
                    addon={addon}
                    status={isInstalled ? "installed" : "available"}
                    folderName={folderName || addon.name || addon.id}
                    isEnabled={
                      installedMatch
                        ? (installedMatch.is_enabled ?? true)
                        : true
                    }
                    isInstalling={isInstalling[addon.id] || isResolving}
                    onInstall={
                      isInstalled
                        ? undefined
                        : () => handleInstallFlow(addon.id, addon)
                    }
                    onClick={() => setActiveAddonDetails(addon)}
                  />
                );
              })}
            </div>

            {/* Sentinel for Infinite Scroll */}
            <div
              ref={sentinelRef}
              className="h-10 flex items-center justify-center"
            >
              {visibleCount < sortedAddons.length && (
                <div className="flex items-center gap-2 text-xs text-eso-stone">
                  <Loader2 className="w-4 h-4 animate-spin text-eso-gold" />
                  <span>Loading more addons...</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Direct install via URL or ID (Collapsible) */}
      <div className="bg-eso-navy/50 rounded-xl border border-eso-charcoal overflow-hidden">
        <button
          onClick={() => setShowDirectInstall(!showDirectInstall)}
          className="w-full flex items-center justify-between p-4 text-sm font-medium text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/20 transition-all focus:outline-none"
        >
          <span className="flex items-center gap-2">
            <Download className="w-4 h-4 text-eso-gold" />
            Direct Install via URL or ID
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${showDirectInstall ? "rotate-180" : ""}`}
          />
        </button>
        {showDirectInstall && (
          <div className="p-6 pt-2 border-t border-eso-charcoal space-y-4 bg-eso-navy/20">
            <p className="text-xs text-eso-stone">
              Find an addon on <strong>ESOUI.com</strong>, copy its URL or ID,
              and paste it here to download directly.
            </p>
            <AddonUrlInput
              onSubmit={(url) => handleInstallFlow(url)}
              isProcessing={isProcessing || isResolvingDeps}
              placeholder="e.g. https://www.esoui.com/downloads/info477... or 477"
              buttonText={
                isProcessing || isResolvingDeps
                  ? "Processing..."
                  : "Download & Install"
              }
              buttonIcon={
                isProcessing || isResolvingDeps ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Download className="w-5 h-5" />
                )
              }
            />
            {localError && <ErrorBox error={localError} />}
          </div>
        )}
      </div>
    </div>
    </AppContextMenu>
  );
}
