import React, { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useWidgetStore } from "./useWidgetStore";
import { getWidgetsForSurface } from "./registry";
import { WidgetCard } from "./WidgetCard";
import { PrivacyGate } from "../privacy/PrivacyGate";
import { WidgetSize } from "./types";

interface WidgetGridProps {
  surface: string;
  emptyStateTitle?: string;
  emptyStateDesc?: string;
}

export const WidgetGrid: React.FC<WidgetGridProps> = ({
  surface,
  emptyStateTitle = "All widgets are currently hidden",
  emptyStateDesc = "You can re-enable or customize widgets at any time by clicking Customize above.",
}) => {
  const {
    getSurfaceLayout,
    customizingSurfaces,
    reorderWidgets,
    updateWidgetSettings,
    resetSurface,
  } = useWidgetStore();

  const isCustomizing = !!customizingSurfaces[surface];
  const layout = getSurfaceLayout(surface);
  const definitions = getWidgetsForSurface(surface);

  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);

  const visibleItems = layout.filter((item) => item.visible);

  if (visibleItems.length === 0) {
    return (
      <div className="py-16 text-center bg-eso-navy/30 border border-eso-charcoal rounded-xl space-y-3 p-6">
        <SlidersHorizontal className="w-8 h-8 text-eso-gold mx-auto opacity-70" />
        <h3 className="text-base font-semibold text-eso-light">{emptyStateTitle}</h3>
        <p className="text-xs text-eso-stone max-w-md mx-auto">{emptyStateDesc}</p>
        <button
          type="button"
          onClick={() => resetSurface(surface)}
          className="mt-2 px-4 py-2 bg-eso-gold text-eso-navy text-xs font-semibold rounded-lg hover:bg-eso-gold-dim transition-colors cursor-pointer"
        >
          Restore Default Widgets
        </button>
      </div>
    );
  }

  const getColSpanClass = (size: WidgetSize) => {
    switch (size) {
      case "md":
        return "col-span-1 md:col-span-2";
      case "lg":
        return "col-span-1 md:col-span-3";
      case "sm":
      default:
        return "col-span-1";
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {visibleItems.map((item) => {
        const def = definitions.find((d) => d.id === item.id);
        if (!def) return null;

        const Component = def.component;
        const colSpanClass = getColSpanClass(item.size);

        const renderedContent = (
          <Component
            widgetId={def.id}
            surface={surface}
            size={item.size}
            isCustomizing={isCustomizing}
            settings={item.settings || {}}
            updateSettings={async (patch) =>
              updateWidgetSettings(surface, item.id, patch)
            }
          />
        );

        const gatedContent = def.privacyServiceId ? (
          <PrivacyGate
            service={def.privacyServiceId}
            fallback={def.privacyFallback}
          >
            {renderedContent}
          </PrivacyGate>
        ) : (
          renderedContent
        );

        return (
          <div
            key={item.id}
            className={`${colSpanClass} transition-all duration-200`}
          >
            <WidgetCard
              widget={def}
              surface={surface}
              size={item.size}
              isCustomizing={isCustomizing}
              onDragStart={() => setDraggedWidgetId(item.id)}
              onDrop={() => {
                if (draggedWidgetId && draggedWidgetId !== item.id) {
                  reorderWidgets(surface, draggedWidgetId, item.id);
                  setDraggedWidgetId(null);
                }
              }}
            >
              {gatedContent}
            </WidgetCard>
          </div>
        );
      })}
    </div>
  );
};
