import React from "react";
import { ListOrdered, CheckCircle2, ArrowRight } from "lucide-react";
import { useQueueStore } from "../../stores/queueStore";
import { WidgetRenderProps } from "../types";

export const TaskQueueWidget: React.FC<WidgetRenderProps> = () => {
  const { tasks } = useQueueStore();
  const pendingCount = tasks.filter(
    (t) => t.status === "pending" || t.status === "in_progress",
  ).length;

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Task Queue
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light">
              {pendingCount}
            </span>
            <span className="text-xs text-eso-stone">active tasks</span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <ListOrdered className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-eso-charcoal/40 text-xs">
        <div className="flex justify-between items-center text-eso-stone">
          <span>Worker Status:</span>
          {pendingCount > 0 ? (
            <span className="text-eso-gold font-medium">Processing...</span>
          ) : (
            <span className="text-emerald-400 font-medium">Idle</span>
          )}
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              window.location.hash = "#/queue";
            }}
            className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Open Task Queue</span>
            <ArrowRight className="w-3.5 h-3.5 text-eso-gold" />
          </button>
        </div>
      </div>
    </div>
  );
};
