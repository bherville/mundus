import React, { useState } from "react";
import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  EyeOff,
  Maximize2,
} from "lucide-react";
import { WidgetDefinition, WidgetSize } from "./types";
import { WidgetErrorBoundary } from "./WidgetErrorBoundary";
import { useWidgetStore } from "./useWidgetStore";
import { HelpButton } from "../components/help/HelpButton";

interface WidgetCardProps {
  widget: WidgetDefinition;
  surface: string;
  size: WidgetSize;
  isCustomizing: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  children: React.ReactNode;
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  widget,
  surface,
  size,
  isCustomizing,
  onDragStart,
  onDragOver,
  onDrop,
  children,
}) => {
  const { moveWidget, toggleWidget, resizeWidget } = useWidgetStore();
  const [isDragOver, setIsDragOver] = useState(false);

  const supportedSizes = widget.supportedSizes || ["sm", "md", "lg"];

  return (
    <div
      draggable={isCustomizing}
      onDragStart={onDragStart}
      onDragOver={(e) => {
        if (isCustomizing) {
          e.preventDefault();
          setIsDragOver(true);
          onDragOver?.(e);
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        setIsDragOver(false);
        onDrop?.(e);
      }}
      className={`rounded-xl transition-all relative flex flex-col justify-between ${
        widget.chrome === "bare"
          ? ""
          : "bg-eso-navy/40 border border-eso-charcoal p-5"
      } ${
        isCustomizing
          ? "ring-1 ring-eso-gold/40 hover:ring-eso-gold shadow-md"
          : ""
      } ${isDragOver ? "border-eso-gold bg-eso-charcoal/40" : ""}`}
    >
      {/* Customizing Controls Toolbar Overlay */}
      {isCustomizing && (
        <div className="mb-3 pb-2.5 border-b border-eso-charcoal/60 flex items-center justify-between gap-2 text-xs text-eso-stone bg-eso-charcoal/50 -mt-2 -mx-2 px-3 py-1.5 rounded-t-lg">
          <div className="flex items-center gap-1.5 font-medium text-eso-light">
            <GripVertical className="w-3.5 h-3.5 text-eso-gold cursor-grab" />
            <span className="truncate max-w-[120px]">{widget.defaultTitle}</span>
          </div>

          <div className="flex items-center gap-1">
            {/* Size Selector */}
            {supportedSizes.length > 1 && (
              <div className="flex items-center bg-eso-navy/80 rounded border border-eso-charcoal/70 p-0.5 mr-1">
                {supportedSizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => resizeWidget(surface, widget.id, sz)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                      size === sz
                        ? "bg-eso-gold text-eso-navy"
                        : "text-eso-stone hover:text-eso-light"
                    }`}
                  >
                    {sz === "sm" ? "1x" : sz === "md" ? "2x" : "Full"}
                  </button>
                ))}
              </div>
            )}

            {/* Move Up & Down */}
            <button
              type="button"
              onClick={() => moveWidget(surface, widget.id, "up")}
              title="Move Left/Up"
              className="p-1 hover:bg-eso-navy rounded text-eso-stone hover:text-eso-light transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveWidget(surface, widget.id, "down")}
              title="Move Right/Down"
              className="p-1 hover:bg-eso-navy rounded text-eso-stone hover:text-eso-light transition-colors cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {/* Hide Widget */}
            <button
              type="button"
              onClick={() => toggleWidget(surface, widget.id)}
              title="Hide Widget"
              className="p-1 hover:bg-red-950/40 text-eso-stone hover:text-red-400 rounded transition-colors cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <WidgetErrorBoundary widgetTitle={widget.defaultTitle}>
        {children}
      </WidgetErrorBoundary>
    </div>
  );
};
