import React from "react";
import { MapPin, Clock, ExternalLink, Database } from "lucide-react";
import {
  VendorItemDetails,
  VendorMetadata,
  VendorRotation,
  getScheduleStatus,
} from "./types";
import { ItemTable } from "./ItemTable";

interface VendorCardProps {
  metadata: VendorMetadata;
  rotation?: VendorRotation;
  filteredItems: VendorRotation["items"];
  variant: "current" | "history";
  detailsByUrl: Record<string, VendorItemDetails>;
  loadingDetailsByUrl: Record<string, boolean>;
  onLoadItemDetails: (itemUrl: string) => void;
}

export const VendorCard: React.FC<VendorCardProps> = ({
  metadata,
  rotation,
  filteredItems,
  variant,
  detailsByUrl,
  loadingDetailsByUrl,
  onLoadItemDetails,
}) => {
  const status = getScheduleStatus(metadata.schedule);
  const isBaseline = rotation?.source_url?.startsWith("baseline://") || false;

  return (
    <section className="glass rounded-2xl border border-white/10 overflow-hidden">
      <div className="p-5 border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white/[0.02]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-bold text-white tracking-tight">
              {metadata.name}
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {metadata.title}
            </span>
            {rotation && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-gray-300">
                {rotation.rotation_id}
              </span>
            )}
            {isBaseline && (
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-gray-500/15 text-gray-300 border border-white/10">
                <Database className="w-3 h-3" />
                Baseline
              </span>
            )}
          </div>

          <p className="text-xs text-gray-400 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              {metadata.location}, {metadata.zone}
            </span>
            <span>&bull; {metadata.description}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {variant === "current" && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium border ${
                status.isActive
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-300 border-amber-500/30"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {metadata.schedule === "weekend"
                  ? status.isActive
                    ? `Departs in ${status.formattedDuration}`
                    : `Arrives in ${status.formattedDuration}`
                  : `Resets in ${status.formattedDuration}`}
              </span>
            </span>
          )}

          {rotation?.source_url && rotation.source_url.startsWith("http") && (
            <a
              href={rotation.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/10"
            >
              <span>Source</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      <div className="p-5">
        {!rotation ? (
          <div className="p-6 text-center text-xs text-gray-500 border border-dashed border-white/10 rounded-xl">
            No inventory data currently stored for this vendor.
          </div>
        ) : (
          <ItemTable
            items={filteredItems}
            variant={variant}
            detailsByUrl={detailsByUrl}
            loadingDetailsByUrl={loadingDetailsByUrl}
            onLoadItemDetails={onLoadItemDetails}
          />
        )}
      </div>
    </section>
  );
};
