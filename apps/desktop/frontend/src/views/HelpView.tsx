import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BookOpen,
  Search,
  X,
  ChevronRight,
  Terminal,
  Bookmark,
  Share2,
  ArrowRight,
  ArrowLeft,
  Tag,
  Hash,
  MessageSquarePlus,
} from "lucide-react";
import {
  getAllHelpArticles,
  HELP_CATEGORIES,
  getHelpArticleById,
} from "../help/registry";
import { searchHelpArticles } from "../help/search";
import { HelpMarkdown } from "../components/help/HelpMarkdown";
import { HelpArticle, HelpCategoryId } from "../help/types";

interface HelpViewProps {
  subView?: string;
  onNavigateView?: (view: string, subView?: string) => void;
}

export function HelpView({ subView, onNavigateView }: HelpViewProps) {
  const articles = useMemo(() => getAllHelpArticles(), []);
  const [selectedArticleId, setSelectedArticleId] = useState<string>(() => {
    if (subView) {
      const [id] = subView.split("#");
      if (getHelpArticleById(id)) return id;
    }
    return articles[0]?.id || "getting-started";
  });

  const [activeAnchor, setActiveAnchor] = useState<string | null>(() => {
    if (subView && subView.includes("#")) {
      return subView.split("#")[1] || null;
    }
    return null;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const contentContainerRef = useRef<HTMLDivElement>(null);

  // Sync subView changes if URL hash changes
  useEffect(() => {
    if (subView) {
      const [id, anchor] = subView.split("#");
      if (getHelpArticleById(id)) {
        setSelectedArticleId(id);
        setActiveAnchor(anchor || null);
      }
    }
  }, [subView]);

  // Smooth scroll to activeAnchor
  useEffect(() => {
    if (!activeAnchor || !contentContainerRef.current) return;
    const timer = setTimeout(() => {
      const el = contentContainerRef.current?.querySelector(`#${activeAnchor}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [selectedArticleId, activeAnchor]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchHelpArticles(searchQuery, articles);
  }, [searchQuery, articles]);

  const activeArticle = useMemo(() => {
    return getHelpArticleById(selectedArticleId) || articles[0];
  }, [selectedArticleId, articles]);

  const categoryArticles = useMemo(() => {
    const map = new Map<HelpCategoryId, HelpArticle[]>();
    for (const cat of HELP_CATEGORIES) {
      map.set(cat.id, []);
    }
    for (const art of articles) {
      const list = map.get(art.category) || [];
      list.push(art);
      map.set(art.category, list);
    }
    return map;
  }, [articles]);

  const currentIndex = articles.findIndex((a) => a.id === activeArticle?.id);
  const prevArticle = currentIndex > 0 ? articles[currentIndex - 1] : null;
  const nextArticle = currentIndex < articles.length - 1 ? articles[currentIndex + 1] : null;

  return (
    <div className="h-full flex flex-col w-full max-w-[1600px] mx-auto space-y-4 pt-2">
      {/* Top Header & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-eso-charcoal">
        <div>
          <h1 className="text-3xl font-display text-eso-light flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-eso-gold" />
            Help & User Guides
          </h1>
          <p className="text-eso-stone text-sm">
            Search documentation, explore feature guides, and master Mundus workflows.
          </p>
        </div>

        {/* Search input with quick tags & feedback action */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="w-full md:w-96 relative">
            <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-eso-stone" />
            <input
              type="text"
              placeholder="Search guides (e.g. tag:profiles, backups)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2 bg-eso-charcoal/40 border border-eso-charcoal rounded-xl text-sm text-eso-light placeholder-eso-stone/60 focus:outline-none focus:border-eso-gold"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-2.5 text-eso-stone hover:text-eso-light"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (onNavigateView) {
                onNavigateView("feedback");
              } else {
                window.location.hash = "#/feedback";
              }
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-eso-charcoal hover:bg-eso-charcoal-light border border-eso-charcoal-light/40 hover:border-eso-gold/50 text-xs font-semibold text-eso-light transition-colors shrink-0 cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4 text-eso-gold" />
            <span>Submit Feedback</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Sidebar + Reading Pane */}
      <div className="flex-1 min-h-0 flex gap-6 overflow-hidden">
        {/* Left Navigation Sidebar */}
        <aside
          aria-label="Help Categories Sidebar"
          className="w-72 bg-eso-navy/50 border border-eso-charcoal rounded-xl flex flex-col overflow-hidden shrink-0"
        >
          <div className="p-3.5 border-b border-eso-charcoal bg-eso-navy font-bold text-xs uppercase tracking-wider text-eso-stone flex justify-between items-center">
            <span>Documentation Topics</span>
            <span className="text-[11px] font-mono text-eso-gold">{articles.length} Guides</span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {HELP_CATEGORIES.map((cat) => {
              const catItems = categoryArticles.get(cat.id) || [];
              if (catItems.length === 0) return null;

              return (
                <div key={cat.id} className="space-y-1">
                  <div className="text-[11px] font-bold text-eso-gold/80 uppercase tracking-wider px-2 py-1">
                    {cat.defaultTitle}
                  </div>
                  <div className="space-y-0.5">
                    {catItems.map((item) => {
                      const isSelected = item.id === activeArticle?.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedArticleId(item.id);
                            setActiveAnchor(null);
                            setSearchQuery("");
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-eso-gold text-eso-navy font-bold shadow-xs"
                              : "text-eso-light hover:bg-eso-charcoal/60 hover:text-eso-gold"
                          }`}
                        >
                          <span className="truncate">{item.title}</span>
                          <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-eso-navy" : "text-eso-stone/50"}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center/Right: Reading Pane or Search Results */}
        <main
          ref={contentContainerRef}
          aria-label="Help Guide Content"
          className="flex-1 bg-eso-navy/50 border border-eso-charcoal rounded-xl overflow-y-auto p-8 relative flex flex-col"
        >
          {searchQuery.trim() ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-eso-charcoal">
                <h2 className="text-xl font-bold text-eso-light">
                  Search Results for "{searchQuery}" ({searchResults.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-eso-gold hover:underline"
                >
                  Clear search
                </button>
              </div>

              {searchResults.length === 0 ? (
                <div className="py-12 text-center text-eso-stone space-y-2">
                  <Search className="w-12 h-12 mx-auto text-eso-charcoal-light" />
                  <p className="text-base font-semibold text-eso-light">No matching help articles found</p>
                  <p className="text-xs max-w-sm mx-auto">
                    Try searching for keywords like <code className="text-eso-gold">scopes</code>, <code className="text-eso-gold">backups</code>, or <code className="text-eso-gold">tag:cli</code>.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {searchResults.map(({ article: resArt, snippet, matchedHeadings }) => (
                    <div
                      key={resArt.id}
                      onClick={() => {
                        setSelectedArticleId(resArt.id);
                        setActiveAnchor(matchedHeadings[0]?.id || null);
                        setSearchQuery("");
                      }}
                      className="p-4 bg-eso-charcoal/40 hover:bg-eso-charcoal border border-eso-charcoal rounded-xl transition-colors cursor-pointer space-y-2 group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-eso-gold">
                          {resArt.category}
                        </span>
                        {resArt.cliCommand && (
                          <span className="text-[10px] font-mono text-eso-stone bg-eso-navy px-1.5 py-0.5 rounded">
                            CLI
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-eso-light group-hover:text-eso-gold transition-colors">
                        {resArt.title}
                      </h3>
                      <p className="text-xs text-eso-stone line-clamp-2">
                        {snippet || resArt.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeArticle ? (
            <div className="max-w-4xl space-y-6">
              {/* Article Header */}
              <div className="pb-4 border-b border-eso-charcoal/80 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-eso-gold uppercase tracking-wider">
                  <span>{activeArticle.category}</span>
                  <span>•</span>
                  <span>Order {activeArticle.order}</span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activeArticle.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-eso-charcoal text-eso-stone border border-eso-charcoal-light/40"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* On-this-page Anchor Bar */}
              {activeArticle.headings.length > 0 && (
                <div className="p-3 bg-eso-charcoal/20 border border-eso-charcoal rounded-xl flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-semibold text-eso-stone flex items-center gap-1">
                    <Hash className="w-3.5 h-3.5 text-eso-gold" />
                    On this page:
                  </span>
                  {activeArticle.headings.map((h) => (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveAnchor(h.id);
                        const el = contentContainerRef.current?.querySelector(`#${h.id}`);
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="px-2 py-1 rounded bg-eso-charcoal/50 text-eso-stone hover:text-eso-gold hover:bg-eso-charcoal transition-colors"
                    >
                      {h.text}
                    </a>
                  ))}
                </div>
              )}

              {/* Markdown Content */}
              <HelpMarkdown
                content={activeArticle.content}
                onNavigateView={onNavigateView}
              />

              {/* Navigation Cards (Previous / Next) */}
              <div className="pt-8 mt-12 border-t border-eso-charcoal grid grid-cols-1 sm:grid-cols-2 gap-4">
                {prevArticle ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedArticleId(prevArticle.id);
                      setActiveAnchor(null);
                    }}
                    className="p-4 bg-eso-charcoal/30 hover:bg-eso-charcoal border border-eso-charcoal rounded-xl text-left transition-colors cursor-pointer group"
                  >
                    <div className="text-[11px] text-eso-stone flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                      Previous Guide
                    </div>
                    <div className="text-sm font-bold text-eso-light group-hover:text-eso-gold transition-colors mt-1">
                      {prevArticle.title}
                    </div>
                  </button>
                ) : <div />}

                {nextArticle ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedArticleId(nextArticle.id);
                      setActiveAnchor(null);
                    }}
                    className="p-4 bg-eso-charcoal/30 hover:bg-eso-charcoal border border-eso-charcoal rounded-xl text-right transition-colors cursor-pointer group"
                  >
                    <div className="text-[11px] text-eso-stone flex items-center justify-end gap-1">
                      Next Guide
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <div className="text-sm font-bold text-eso-light group-hover:text-eso-gold transition-colors mt-1">
                      {nextArticle.title}
                    </div>
                  </button>
                ) : <div />}
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
