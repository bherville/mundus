import React from "react";
import { Layers } from "lucide-react";
import { useSettingsStore } from "../../stores/settingsStore";
import { WidgetRenderProps } from "../types";

export const ActiveContextWidget: React.FC<WidgetRenderProps> = () => {
  const { config } = useSettingsStore();
  const activeContextName = config?.default_context || "Live";

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Active Environment
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-eso-light">
              {activeContextName}
            </span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <Layers className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Managed Scopes:</span>
          <span className="text-eso-light font-medium">Role Loadouts</span>
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/profiles";
            }}
            className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Manage Role Profiles &rarr;</span>
          </button>
        </div>
      </div>
    </div>
  );
};
