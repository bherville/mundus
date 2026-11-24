import React from "react";
import { Swords, MapPin, Cpu, HardDrive, SearchCode } from "lucide-react";
import { domain } from "../../../wailsjs/go/models";
import { ToggleSwitch } from "../UIComponents";
import { AddonReferenceChip } from "../AddonReferenceChip";
import { RuntimeSpike } from "./types";
import {
  getAddonFolderName,
  InstalledAddonLookup,
  InstalledAddonRecord,
  resolveInstalledAddon,
} from "../../utils/addonMatcher";

interface SpikeDetailPanelProps {
  spike: RuntimeSpike | null;
  addonLookup?: InstalledAddonLookup<InstalledAddonRecord>;
  updatesById?: ReadonlyMap<string, domain.AddonMetadata>;
  toggling?: Record<string, boolean>;
  onSelectAddon?: (addonFolder: string) => void;
  onOpenAddonDetails?: (addon: InstalledAddonRecord) => void;
  onToggleAddon?: (folderName: string, name: string, isEnabled: boolean) => void;
}

function formatDateTime(epochSec: number): string {
  if (!epochSec) return "Unknown time";
  return new Date(epochSec * 1000).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatMemory(kb: number): string {
  if (!kb) return "0 KB";
  const abs = Math.abs(kb);
  if (abs >= 1024) {
    return `${(kb / 1024).toFixed(2)} MB`;
  }
  return `${kb.toFixed(1)} KB`;
}

export function SpikeDetailPanel({
  spike,
  addonLookup,
  updatesById,
  toggling,
  onSelectAddon,
  onOpenAddonDetails,
  onToggleAddon,
}: SpikeDetailPanelProps) {
  if (!spike) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-sm text-eso-stone">
        Select a frame spike from the list to inspect its breakdown and triggering ESO events.
      </div>
    );
  }

  const totalFrame = Math.max(spike.frame_ms, 0.1);
  const attributedPct = Math.min(100, Math.max(0, (spike.attributed_ms / totalFrame) * 100));
  const unattributedPct = Math.max(0, 100 - attributedPct);
  const contributors = spike.contributors || [];
  const isGcPause = spike.gc_delta_kb <= -512;

  return (
    <div className="p-5 flex flex-col gap-5 overflow-y-auto h-full">
      {/* Header Summary */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-eso-charcoal pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-2xl font-display font-bold text-red-400">
              {spike.frame_ms.toFixed(1)} ms
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold border ${
                spike.in_combat
                  ? "bg-red-500/15 text-red-300 border-red-500/30"
                  : "bg-eso-navy text-eso-stone border-eso-charcoal"
              }`}
            >
              <Swords className="w-3 h-3" />
              {spike.in_combat ? "In Combat" : "Out of Combat"}
            </span>
            {isGcPause && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                Lua GC Sweep
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-eso-stone mt-1.5">
            <span>{formatDateTime(spike.timestamp)}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-eso-light">
              <MapPin className="w-3.5 h-3.5 text-eso-gold" />
              {spike.zone || "Unknown Zone"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="bg-eso-navy/60 border border-eso-charcoal rounded-lg px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-eso-stone">
              Lua Memory
            </div>
            <div className="font-mono font-bold text-eso-light flex items-center gap-1">
              <HardDrive className="w-3 h-3 text-eso-gold" />
              {formatMemory(spike.memory_kb)}
            </div>
          </div>
          <div className="bg-eso-navy/60 border border-eso-charcoal rounded-lg px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-eso-stone">
              GC Delta
            </div>
            <div
              className={`font-mono font-bold ${
                spike.gc_delta_kb < 0
                  ? "text-purple-300"
                  : spike.gc_delta_kb > 512
                    ? "text-orange-300"
                    : "text-eso-light"
              }`}
            >
              {spike.gc_delta_kb > 0 ? "+" : ""}
              {formatMemory(spike.gc_delta_kb)}
            </div>
          </div>
        </div>
      </div>

      {/* Attributed vs Unattributed Breakdown Bar */}
      <div className="bg-eso-navy/40 border border-eso-charcoal rounded-lg p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-eso-light flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-eso-gold" />
            Frame Time Attribution
          </span>
          <span className="text-eso-stone font-mono">
            {spike.attributed_ms.toFixed(1)} ms Addons ({attributedPct.toFixed(0)}%) •{" "}
            {spike.unattributed_ms.toFixed(1)} ms Engine / GC ({unattributedPct.toFixed(0)}%)
          </span>
        </div>

        <div
          className="w-full h-3 bg-eso-navy rounded-full overflow-hidden flex border border-eso-charcoal"
          aria-label="Frame time attribution bar"
        >
          <div
            className="h-full bg-eso-gold transition-all"
            style={{ width: `${attributedPct}%` }}
            title={`Attributed Addon Lua: ${spike.attributed_ms.toFixed(1)} ms`}
          />
          <div
            className="h-full bg-slate-500/60 transition-all"
            style={{ width: `${unattributedPct}%` }}
            title={`Unattributed Engine / GC: ${spike.unattributed_ms.toFixed(1)} ms`}
          />
        </div>

        <div className="flex items-center gap-4 text-[11px] text-eso-stone">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-eso-gold inline-block" />
            Tracked Addon Lua ({spike.attributed_ms.toFixed(1)} ms)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-500/60 inline-block" />
            Unattributed Engine / GC ({spike.unattributed_ms.toFixed(1)} ms)
          </span>
        </div>
      </div>

      {/* Contributing Addons & Events Table */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone">
          Contributing Addons & Triggering Events ({contributors.length})
        </h4>
        {contributors.length === 0 ? (
          <div className="bg-eso-navy/30 border border-eso-charcoal rounded-lg p-4 text-xs text-eso-stone">
            No tracked addon callbacks ran during this frame. This stutter was likely caused by ESO engine rendering, asset streaming, or garbage collection.
          </div>
        ) : (
          <div className="bg-eso-navy/30 border border-eso-charcoal rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-eso-charcoal text-xs">
              <thead className="bg-eso-navy/60">
                <tr>
                  <th className="px-3 py-2 text-left font-bold text-eso-stone uppercase tracking-wider">
                    Addon
                  </th>
                  <th className="px-3 py-2 text-left font-bold text-eso-stone uppercase tracking-wider">
                    Source
                  </th>
                  <th className="px-3 py-2 text-left font-bold text-eso-stone uppercase tracking-wider">
                    Triggering Event
                  </th>
                  <th className="px-3 py-2 text-right font-bold text-eso-stone uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-3 py-2 text-right font-bold text-eso-stone uppercase tracking-wider">
                    Calls
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-eso-charcoal/70">
                {contributors.map((c, idx) => {
                  const matched = addonLookup
                    ? resolveInstalledAddon(addonLookup, c.addon)
                    : null;
                  return (
                    <tr
                      key={`${c.addon}-${c.event_name}-${idx}`}
                      className="hover:bg-eso-navy/40"
                    >
                      <td className="px-3 py-2 font-bold text-eso-light">
                        <AddonReferenceChip
                          identifier={c.addon}
                          matchedAddon={matched}
                          updatesById={updatesById}
                          variant="inline"
                          onOpenDetails={
                            onOpenAddonDetails ||
                            (onSelectAddon
                              ? () => onSelectAddon(c.addon)
                              : undefined)
                          }
                          onUnmatchedClick={
                            onSelectAddon
                              ? (id) => onSelectAddon(id)
                              : undefined
                          }
                        />
                      </td>
                    <td className="px-3 py-2">
                      <span className="px-1.5 py-0.5 rounded bg-eso-charcoal text-eso-stone border border-eso-charcoal-light font-mono text-[10px]">
                        {c.source_type}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-eso-light break-all">
                      {c.event_name}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-eso-gold">
                      {c.duration_ms.toFixed(1)} ms
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-eso-stone">
                      {c.calls}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Static Event Correlation: Suspected Enabled Addons */}
      {spike.suspected_addons && spike.suspected_addons.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-eso-stone flex items-center gap-1.5">
              <SearchCode className="w-3.5 h-3.5 text-eso-gold" />
              Suspected Enabled Addons Listening to Trigger Events ({spike.suspected_addons.length})
            </h4>
          </div>
          <div className="bg-eso-navy/30 border border-eso-charcoal rounded-lg divide-y divide-eso-charcoal/70">
            {spike.suspected_addons.map((suspect) => {
              const matched = addonLookup
                ? resolveInstalledAddon(
                    addonLookup,
                    suspect.addon_folder || suspect.addon,
                    suspect.sample_file,
                  )
                : null;
              const folder = matched
                ? getAddonFolderName(matched) || suspect.addon_folder
                : suspect.addon_folder;

              return (
                <div
                  key={`${suspect.addon_folder}-${suspect.events.join(",")}`}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-eso-navy/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <AddonReferenceChip
                        identifier={suspect.addon_folder || suspect.addon}
                        matchedAddon={matched}
                        updatesById={updatesById}
                        variant="inline"
                        onOpenDetails={
                          onOpenAddonDetails ||
                          (onSelectAddon
                            ? () => onSelectAddon(suspect.addon_folder)
                            : undefined)
                        }
                        onUnmatchedClick={
                          onSelectAddon
                            ? () => onSelectAddon(suspect.addon_folder)
                            : undefined
                        }
                      />
                      {suspect.events.map((ev) => (
                        <span
                          key={ev}
                          className="px-1.5 py-0.5 rounded bg-eso-gold/10 text-eso-gold border border-eso-gold/25 font-mono text-[10px]"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-eso-stone mt-0.5 font-mono truncate">
                      {suspect.sample_file || suspect.addon_folder} •{" "}
                      {suspect.match_count} source ref
                      {suspect.match_count === 1 ? "" : "s"}
                    </div>
                  </div>

                  {matched && onToggleAddon && (
                    <div className="shrink-0">
                      <ToggleSwitch
                        isEnabled={matched.is_enabled !== false}
                        isToggling={!!toggling?.[folder]}
                        onToggle={() =>
                          onToggleAddon(
                            folder,
                            matched.metadata?.name || folder,
                            matched.is_enabled !== false,
                          )
                        }
                        title={`Toggle ${suspect.addon}`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
