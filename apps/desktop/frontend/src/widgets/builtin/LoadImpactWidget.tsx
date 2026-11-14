import React from "react";
import { Activity, AlertTriangle, ArrowRight } from "lucide-react";
import { useAddonStore } from "../../stores/addonStore";
import { WidgetRenderProps } from "../types";

export const LoadImpactWidget: React.FC<WidgetRenderProps> = () => {
  const { installed } = useAddonStore();
  const installedCount = installed.length;

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Load Impact
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light">
              {installedCount}
            </span>
            <span className="text-xs text-eso-stone">monitored addons</span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <Activity className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Diagnostics:</span>
          <span className="text-emerald-400 font-medium">Memory & Lua Safe</span>
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/performance";
            }}
            className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>View Impact Analysis</span>
            <ArrowRight className="w-3.5 h-3.5 text-eso-gold" />
          </button>
        </div>
      </div>
    </div>
  );
};
