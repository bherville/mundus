import React from "react";
import { Package, RefreshCw } from "lucide-react";
import { useAddonStore } from "../../stores/addonStore";
import { WidgetRenderProps } from "../types";

export const AddonInventoryWidget: React.FC<WidgetRenderProps> = ({ size }) => {
  const { installed, updates, checkUpdates, isLoading } = useAddonStore();

  const installedCount = installed.length;
  const updateCount = updates.length;

  const handleUpdateAll = () => {
    window.location.hash = "#/installed";
  };

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Addon Inventory
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light">
              {installedCount}
            </span>
            <span className="text-xs text-eso-stone">installed</span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <Package className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center">
          <span className="text-eso-stone">Pending Updates:</span>
          {updateCount > 0 ? (
            <span className="px-2 py-0.5 rounded-full font-bold bg-eso-gold text-eso-navy">
              {updateCount} available
            </span>
          ) : (
            <span className="text-emerald-400 font-medium">Up to date</span>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => checkUpdates(true)}
            disabled={isLoading}
            className="flex-1 py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3 h-3 ${isLoading ? "animate-spin text-eso-gold" : ""}`}
            />
            <span>Check Updates</span>
          </button>
          {updateCount > 0 && (
            <button
              type="button"
              onClick={handleUpdateAll}
              className="py-1.5 px-3 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy rounded text-[11px] font-semibold transition-colors cursor-pointer"
            >
              Update
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
