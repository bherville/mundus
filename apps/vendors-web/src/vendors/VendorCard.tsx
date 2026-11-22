import React from "react";
import { MapPin, Clock, ExternalLink, Database, Store } from "lucide-react";
import {
  detectBrowserTimeZone,
  useCloudPreference,
  type TimeFormatPreference,
} from "@mundus/web-auth";
import {
  VendorItemDetails,
  VendorMetadata,
  VendorRotation,
  getScheduleStatus,
} from "./types";
import { ItemTable } from "./ItemTable";

function formatVendorTimestamp(
  iso: string | undefined,
  timeZone: string,
  timeFormat: TimeFormatPreference,
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: timeFormat === "12h",
      timeZoneName: "short",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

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
  const [timezone] = useCloudPreference<string>(
    "vendors.timezone",
    detectBrowserTimeZone(),
  );
  const [timeFormat] = useCloudPreference<TimeFormatPreference>(
    "vendors.timeFormat",
    "12h",
  );
  const formattedReset = formatVendorTimestamp(
    variant === "current" ? status.nextResetIso : rotation?.start_time,
    timezone,
    timeFormat,
  );

  return (
    <section className="glass rounded-3xl border border-white/[0.08] overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
      <div className="p-5 sm:p-6 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white/[0.02]">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0 shadow-[0_0_20px_rgba(212,175,55,0.15)]">
            <Store className="w-5 h-5" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-neutral-100 tracking-tight">
                {metadata.name}
              </h2>
              <span className="badge badge-gold !py-0.5 !px-2.5 !text-[11px]">
                {metadata.title}
              </span>
              {rotation && (
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-neutral-300">
                  {rotation.rotation_id}
                </span>
              )}
              {isBaseline && (
                <span className="badge badge-muted !py-0.5 !px-2 !text-[10px] gap-1">
                  <Database className="w-3 h-3" />
                  Baseline
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-neutral-400 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-neutral-300">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {metadata.location}, {metadata.zone}
              </span>
              <span className="text-neutral-500 hidden sm:inline">&bull;</span>
              <span>{metadata.description}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {rotation && (
            <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-neutral-300">
              {filteredItems.length} item{filteredItems.length === 1 ? "" : "s"}
            </span>
          )}

          {variant === "current" && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border ${
                status.isActive
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-300 border-amber-500/30"
              }`}
              title={formattedReset ?? undefined}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {metadata.schedule === "weekend"
                  ? status.isActive
                    ? `Departs in ${status.formattedDuration}`
                    : `Arrives in ${status.formattedDuration}`
                  : `Resets in ${status.formattedDuration}`}
              </span>
              {formattedReset && (
                <span className="text-[11px] opacity-80 hidden sm:inline">
                  &bull; {formattedReset}
                </span>
              )}
            </span>
          )}

          {variant === "history" && formattedReset && (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.04] border border-white/[0.08] text-neutral-300"
              data-testid="history-rotation-time"
            >
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>{formattedReset}</span>
            </span>
          )}

          {rotation?.source_url && rotation.source_url.startsWith("http") && (
            <a
              href={rotation.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-white/[0.04] hover:bg-white/[0.08] text-cyan-400 hover:text-cyan-300 border border-white/[0.08] transition-colors no-underline"
            >
              <span>Source</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {!rotation ? (
          <div className="p-8 text-center text-xs text-neutral-500 border border-dashed border-white/[0.1] rounded-2xl">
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
