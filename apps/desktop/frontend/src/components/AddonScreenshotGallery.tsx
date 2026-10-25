import React, { useState, useEffect } from "react";
import {
  Image as ImageIcon,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  X,
  ExternalLink,
} from "lucide-react";
import { domain } from "../../wailsjs/go/models";
import { useSettingsStore } from "../stores/settingsStore";

interface AddonScreenshotGalleryProps {
  screenshots: domain.AddonScreenshot[];
  openBrowserURL: (url: string) => void;
}

export function AddonScreenshotGallery({
  screenshots,
  openBrowserURL,
}: AddonScreenshotGalleryProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const loadRemoteMedia = useSettingsStore(
    (s) => s.config?.load_remote_media !== false,
  );

  // Handle keyboard navigation for Lightbox
  useEffect(() => {
    if (activeIdx === null || !screenshots || screenshots.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIdx(null);
      } else if (e.key === "ArrowLeft") {
        setActiveIdx((prev) =>
          prev !== null && prev > 0 ? prev - 1 : screenshots.length - 1,
        );
      } else if (e.key === "ArrowRight") {
        setActiveIdx((prev) =>
          prev !== null && prev < screenshots.length - 1 ? prev + 1 : 0,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIdx, screenshots]);

  if (!screenshots || screenshots.length === 0) {
    return null;
  }

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIdx((prev) =>
      prev !== null && prev > 0 ? prev - 1 : screenshots.length - 1,
    );
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIdx((prev) =>
      prev !== null && prev < screenshots.length - 1 ? prev + 1 : 0,
    );
  };

  return (
    <section className="mt-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-lg font-semibold text-eso-light hover:text-eso-gold transition-colors"
        >
          <ImageIcon className="w-5 h-5 text-eso-gold" />
          <span>Screenshots ({screenshots.length})</span>
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-eso-stone" />
          ) : (
            <ChevronRight className="w-4 h-4 text-eso-stone" />
          )}
        </button>
      </div>

      {/* Thumbnails Row */}
      {isExpanded && (
        <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-thin scrollbar-thumb-eso-charcoal-light scrollbar-track-transparent">
          {screenshots.map((s, idx) => (
            <div
              key={idx}
              onClick={() => setActiveIdx(idx)}
              className="flex-shrink-0 w-44 aspect-video bg-eso-navy/50 rounded-lg overflow-hidden border border-eso-charcoal-light hover:border-eso-gold cursor-pointer transition-all duration-200 group relative"
            >
              {!loadRemoteMedia ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center text-eso-stone bg-eso-charcoal/40">
                  <ImageIcon className="w-6 h-6 text-eso-stone/40 mb-1" />
                  <span className="text-[11px] font-medium text-eso-stone/80">
                    Media Hidden
                  </span>
                  <span className="text-[9px] text-eso-stone/50">
                    Privacy Mode
                  </span>
                </div>
              ) : (
                <>
                  <img
                    src={s.thumbnail_url}
                    alt={s.title || `Screenshot ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-xs text-eso-light font-medium bg-eso-charcoal/80 px-2 py-1 rounded border border-eso-charcoal-light">
                      Preview
                    </span>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Overlay */}
      {activeIdx !== null && (
        <div
          className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-md flex flex-col justify-between p-6"
          onClick={() => setActiveIdx(null)}
        >
          {/* Lightbox Header */}
          <div className="flex justify-between items-center w-full max-w-6xl mx-auto">
            <span className="text-eso-stone font-mono text-sm">
              {activeIdx + 1} / {screenshots.length}
            </span>
            <div className="flex gap-4 items-center">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openBrowserURL(screenshots[activeIdx].url);
                }}
                className="p-2 text-eso-stone hover:text-eso-light transition-colors hover:bg-white/10 rounded-lg"
                title="Open original in browser"
              >
                <ExternalLink className="w-5 h-5" />
              </button>
              <button
                onClick={() => setActiveIdx(null)}
                className="p-2 text-eso-stone hover:text-eso-light transition-colors hover:bg-white/10 rounded-lg"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Lightbox Image Stage */}
          <div className="flex-1 flex items-center justify-between max-w-7xl mx-auto w-full relative">
            {/* Prev Arrow */}
            <button
              onClick={handlePrev}
              className="absolute left-0 z-10 p-3 bg-black/40 hover:bg-black/80 text-eso-stone hover:text-eso-light transition-all rounded-full border border-white/5"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Image Container */}
            <div className="flex-1 flex justify-center items-center h-full p-8">
              {!loadRemoteMedia ? (
                <div className="p-8 bg-eso-charcoal/80 rounded-xl border border-eso-charcoal-light text-center max-w-md">
                  <ImageIcon className="w-12 h-12 text-eso-gold mx-auto mb-3" />
                  <h4 className="text-eso-light font-semibold mb-1">
                    Remote Media Loading Disabled
                  </h4>
                  <p className="text-xs text-eso-stone mb-4">
                    Remote screenshots are suppressed based on your Privacy
                    settings to prevent IP exposure to external image hosts.
                  </p>
                  <button
                    onClick={() => openBrowserURL(screenshots[activeIdx].url)}
                    className="px-4 py-2 bg-eso-gold text-eso-navy text-xs font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
                  >
                    Open Screenshot in Browser
                  </button>
                </div>
              ) : (
                <img
                  src={screenshots[activeIdx].url}
                  alt={
                    screenshots[activeIdx].title ||
                    `Screenshot ${activeIdx + 1}`
                  }
                  className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl border border-white/5"
                  onClick={(e) => e.stopPropagation()}
                />
              )}
            </div>

            {/* Next Arrow */}
            <button
              onClick={handleNext}
              className="absolute right-0 z-10 p-3 bg-black/40 hover:bg-black/80 text-eso-stone hover:text-eso-light transition-all rounded-full border border-white/5"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {/* Lightbox Footer Caption */}
          <div className="text-center w-full max-w-4xl mx-auto pb-4">
            <h4 className="text-eso-light text-lg font-medium">
              {screenshots[activeIdx].title || "Addon Screenshot"}
            </h4>
          </div>
        </div>
      )}
    </section>
  );
}
