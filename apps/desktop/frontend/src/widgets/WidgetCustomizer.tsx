import React from "react";
import {
  SlidersHorizontal,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Layers,
} from "lucide-react";
import { useWidgetStore } from "./useWidgetStore";
import { getWidgetsForSurface } from "./registry";
import { WidgetSize } from "./types";

interface WidgetCustomizerProps {
  surface: string;
}

export const WidgetCustomizer: React.FC<WidgetCustomizerProps> = ({
  surface,
}) => {
  const {
    getSurfaceLayout,
    toggleWidget,
    moveWidget,
    resizeWidget,
    resetSurface,
  } = useWidgetStore();

  const layout = getSurfaceLayout(surface);
  const definitions = getWidgetsForSurface(surface);

  return (
    <div className="bg-eso-charcoal/40 border border-eso-gold/40 rounded-xl p-5 space-y-4 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-eso-charcoal/60 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-eso-light flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-eso-gold" />
            <span>Customize Visible Widgets</span>
          </h3>
          <p className="text-xs text-eso-stone mt-0.5">
            Toggle, resize, and reorder widgets for your personal layout.
          </p>
        </div>
        <button
          type="button"
          onClick={() => resetSurface(surface)}
          className="inline-flex items-center gap-1.5 text-xs text-eso-stone hover:text-eso-light transition-colors self-start sm:self-center cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset to Defaults</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {layout.map((item, idx) => {
          const def = definitions.find((d) => d.id === item.id);
          if (!def) return null;

          const visible = item.visible;
          const supportedSizes = def.supportedSizes || ["sm", "md", "lg"];
          const Icon = def.icon;

          return (
            <div
              key={item.id}
              className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 transition-all ${
                visible
                  ? "bg-eso-navy/70 border-eso-gold/60 text-eso-light shadow-sm"
                  : "bg-eso-charcoal/20 border-eso-charcoal text-eso-stone hover:border-eso-charcoal/80"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`p-1.5 rounded flex-shrink-0 ${
                      visible
                        ? "bg-eso-gold text-eso-navy font-bold"
                        : "bg-eso-charcoal text-eso-stone"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold block truncate">
                      {def.defaultTitle}
                    </span>
                    <span className="text-[10px] text-eso-stone block truncate capitalize">
                      {def.category}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleWidget(surface, item.id)}
                  title={visible ? `Hide ${def.defaultTitle}` : `Show ${def.defaultTitle}`}
                  aria-label={`Toggle ${def.defaultTitle}`}
                  className={`p-1.5 rounded transition-colors cursor-pointer ${
                    visible
                      ? "text-eso-gold hover:bg-eso-charcoal/60"
                      : "text-eso-stone/60 hover:text-eso-stone hover:bg-eso-charcoal/40"
                  }`}
                >
                  {visible ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Bottom controls: Sizes & Reorder */}
              <div className="flex items-center justify-between pt-1 border-t border-eso-charcoal/40 text-[11px]">
                {supportedSizes.length > 1 ? (
                  <div className="flex items-center bg-eso-charcoal/80 rounded border border-eso-charcoal p-0.5">
                    {supportedSizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => resizeWidget(surface, item.id, sz as WidgetSize)}
                        disabled={!visible}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors disabled:opacity-30 cursor-pointer ${
                          item.size === sz
                            ? "bg-eso-gold text-eso-navy"
                            : "text-eso-stone hover:text-eso-light"
                        }`}
                      >
                        {sz === "sm" ? "1x" : sz === "md" ? "2x" : "Full"}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[10px] text-eso-stone uppercase font-mono">
                    {item.size === "lg" ? "Full Row" : "1x Grid"}
                  </span>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveWidget(surface, item.id, "up")}
                    disabled={idx === 0}
                    title="Move Up"
                    className="p-1 text-eso-stone hover:text-eso-light disabled:opacity-20 cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(surface, item.id, "down")}
                    disabled={idx === layout.length - 1}
                    title="Move Down"
                    className="p-1 text-eso-stone hover:text-eso-light disabled:opacity-20 cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
