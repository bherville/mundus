import React, { useEffect, useRef, useState } from "react";
import {
  X,
  BookOpen,
  ArrowLeft,
  Search,
  ExternalLink,
  ChevronRight,
  Terminal,
} from "lucide-react";
import { useHelpStore } from "../../stores/helpStore";
import {
  getHelpArticleById,
  HELP_CATEGORIES,
} from "../../help/registry";
import { searchHelpArticles } from "../../help/search";
import { HelpMarkdown } from "./HelpMarkdown";

export function HelpDrawer() {
  const {
    isDrawerOpen,
    activeTopicId,
    activeArticleId,
    activeAnchor,
    searchQuery,
    setSearchQuery,
    closeHelpDrawer,
    navigateArticle,
    goBack,
    history,
  } = useHelpStore();

  const [localSearch, setLocalSearch] = useState("");
  const contentContainerRef = useRef<HTMLDivElement>(null);

  const article = getHelpArticleById(activeArticleId);
  const category = HELP_CATEGORIES.find((c) => c.id === article?.category);

  // Smooth scroll to activeAnchor when article or anchor changes
  useEffect(() => {
    if (!isDrawerOpen || !activeAnchor || !contentContainerRef.current) return;
    const timer = setTimeout(() => {
      const el = contentContainerRef.current?.querySelector(`#${activeAnchor}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [isDrawerOpen, activeArticleId, activeAnchor]);

  if (!isDrawerOpen) return null;

  const searchResults = localSearch.trim()
    ? searchHelpArticles(localSearch)
    : [];

  const handleOpenFullHelp = () => {
    closeHelpDrawer();
    window.location.hash = `#/help/${activeArticleId}${activeAnchor ? `#${activeAnchor}` : ""}`;
  };

  return (
    <div className="fixed inset-0 z-[150] overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={closeHelpDrawer}
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <aside
          aria-label="Help & User Guide Drawer"
          className="w-screen max-w-xl bg-eso-navy border-l border-eso-charcoal shadow-2xl flex flex-col transform transition-transform ease-out duration-300 animate-in slide-in-from-right"
        >
          {/* Header */}
          <div className="p-4 border-b border-eso-charcoal bg-eso-navy flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={goBack}
                  className="p-1.5 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50 rounded-lg transition-colors cursor-pointer mr-1"
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="p-2 bg-eso-charcoal rounded-lg">
                <BookOpen className="w-5 h-5 text-eso-gold" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-eso-gold">
                  {category?.defaultTitle || "Help & Guides"}
                </div>
                <h3 className="font-bold text-eso-light text-base leading-tight">
                  {article?.title || "User Guide"}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenFullHelp}
                className="p-1.5 text-eso-stone hover:text-eso-gold hover:bg-eso-charcoal/50 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
                title="Open in Help Center"
              >
                <ExternalLink className="w-4 h-4" />
                <span className="hidden sm:inline">Help Center</span>
              </button>
              <button
                type="button"
                onClick={closeHelpDrawer}
                className="p-1.5 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal/50 rounded-lg transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Search */}
          <div className="p-3 border-b border-eso-charcoal bg-eso-charcoal/20 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-eso-stone" />
              <input
                type="text"
                placeholder="Search user guide (e.g., copy-from, backups, tag:cli)..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 bg-eso-charcoal/80 border border-eso-charcoal rounded-lg text-xs sm:text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold/60"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch("")}
                  className="absolute right-2.5 top-2.5 text-eso-stone hover:text-eso-light"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* In-drawer Search Results */}
            {localSearch.trim() && (
              <div className="mt-2 max-h-56 overflow-y-auto space-y-1 bg-eso-navy border border-eso-charcoal rounded-lg p-2 shadow-xl">
                {searchResults.length === 0 ? (
                  <div className="text-xs text-eso-stone/70 p-2 text-center">
                    No help topics found for "{localSearch}".
                  </div>
                ) : (
                  searchResults.map(({ article: resArt, snippet }) => (
                    <button
                      key={resArt.id}
                      type="button"
                      onClick={() => {
                        navigateArticle(resArt.id);
                        setLocalSearch("");
                      }}
                      className="w-full text-left p-2 rounded hover:bg-eso-charcoal/60 transition-colors block text-xs"
                    >
                      <div className="font-semibold text-eso-gold flex items-center justify-between">
                        <span>{resArt.title}</span>
                        <span className="text-[10px] text-eso-stone capitalize">
                          {resArt.category}
                        </span>
                      </div>
                      <div className="text-eso-stone truncate mt-0.5">
                        {snippet || resArt.summary}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Table of Contents Pills */}
          {article && article.headings.length > 0 && !localSearch && (
            <div className="px-4 py-2 border-b border-eso-charcoal/50 bg-eso-charcoal/10 overflow-x-auto flex gap-1.5 shrink-0 scrollbar-none">
              {article.headings.map((h) => {
                const isActive = activeAnchor === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      navigateArticle(`${article.id}#${h.id}`);
                      const el = contentContainerRef.current?.querySelector(`#${h.id}`);
                      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? "bg-eso-gold text-eso-navy font-bold shadow-xs"
                        : "bg-eso-charcoal/60 text-eso-stone hover:text-eso-light hover:bg-eso-charcoal"
                    }`}
                  >
                    {h.text}
                  </button>
                );
              })}
            </div>
          )}

          {/* Main Article Content */}
          <div
            ref={contentContainerRef}
            className="flex-1 overflow-y-auto p-6 space-y-4"
          >
            {article ? (
              <div>
                <HelpMarkdown content={article.content} />

                {article.cliCommand && (
                  <div className="mt-8 p-4 bg-eso-charcoal/30 border border-eso-charcoal rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-eso-gold" />
                      <span className="text-xs text-eso-stone">CLI Command:</span>
                      <code className="text-xs font-mono text-eso-light bg-eso-navy px-2 py-1 rounded border border-eso-charcoal">
                        {article.cliCommand}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateArticle("cli-reference")}
                      className="text-xs text-eso-gold hover:underline"
                    >
                      CLI Reference &rarr;
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-eso-stone">
                <p>Help topic not found.</p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
