import React from "react";
import { TrendingUp } from "lucide-react";
import { RuntimeTrendPoint } from "./types";

interface PerformanceTrendChartProps {
  trends: RuntimeTrendPoint[];
  thresholdMs: number;
}

function formatShortTime(epochSec: number): string {
  if (!epochSec) return "";
  return new Date(epochSec * 1000).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PerformanceTrendChart({
  trends,
  thresholdMs,
}: PerformanceTrendChartProps) {
  if (!trends || trends.length === 0) {
    return (
      <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-6 text-center text-sm text-eso-stone">
        No trend buckets recorded yet. Keep monitoring active past your configured trend interval to see frame time and memory trends over time.
      </div>
    );
  }

  const width = 760;
  const height = 210;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxFrameVal = Math.max(
    thresholdMs * 1.2,
    ...trends.map((t) => Math.max(t.max_frame_ms, t.avg_frame_ms)),
    50,
  );
  const maxSpikes = Math.max(1, ...trends.map((t) => t.spike_count));

  const xForIndex = (i: number) => {
    if (trends.length === 1) return padLeft + plotW / 2;
    return padLeft + (i / (trends.length - 1)) * plotW;
  };
  const yForMs = (ms: number) =>
    padTop + plotH - Math.min(1, Math.max(0, ms / maxFrameVal)) * plotH;

  const avgPoints = trends
    .map((t, i) => `${xForIndex(i).toFixed(1)},${yForMs(t.avg_frame_ms).toFixed(1)}`)
    .join(" ");
  const maxPoints = trends
    .map((t, i) => `${xForIndex(i).toFixed(1)},${yForMs(t.max_frame_ms).toFixed(1)}`)
    .join(" ");

  const thresholdY = yForMs(thresholdMs);
  const latest = trends[trends.length - 1];
  const totalTrendSpikes = trends.reduce((acc, t) => acc + t.spike_count, 0);

  return (
    <div className="bg-eso-charcoal rounded-lg border border-eso-charcoal-light p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-eso-light flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-eso-gold" />
            Performance Trends Over Time
          </h3>
          <p className="text-xs text-eso-stone mt-0.5">
            {trends.length} time bucket{trends.length === 1 ? "" : "s"} •{" "}
            {totalTrendSpikes} spike{totalTrendSpikes === 1 ? "" : "s"} • Latest Memory:{" "}
            <span className="font-mono text-eso-light">
              {(latest.memory_kb / 1024).toFixed(1)} MB
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-eso-stone">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-sky-400 inline-block" />
            Avg Frame (ms)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-red-400 inline-block" />
            Worst Frame (ms)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-eso-gold/40 inline-block" />
            Spike Count
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-amber-400 inline-block" />
            Threshold ({thresholdMs} ms)
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-52 min-w-[460px]"
          role="img"
          aria-label="Runtime performance trends chart"
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((frac) => {
            const val = maxFrameVal * frac;
            const y = yForMs(val);
            return (
              <g key={frac}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#2a2f3d"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#9ca3af"
                  fontSize="10"
                >
                  {Math.round(val)}ms
                </text>
              </g>
            );
          })}

          {/* Spike threshold dashed line */}
          <line
            x1={padLeft}
            y1={thresholdY}
            x2={width - padRight}
            y2={thresholdY}
            stroke="#fbbf24"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.7"
          />

          {/* Spike count bars */}
          {trends.map((t, i) => {
            if (t.spike_count <= 0) return null;
            const barH = (t.spike_count / maxSpikes) * (plotH * 0.45);
            const barW = Math.max(6, Math.min(18, plotW / Math.max(trends.length, 4) - 4));
            const x = xForIndex(i) - barW / 2;
            const y = padTop + plotH - barH;
            return (
              <rect
                key={`bar-${i}`}
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="2"
                fill="#d4af37"
                opacity="0.35"
              >
                <title>{`${formatShortTime(t.timestamp)}: ${t.spike_count} spike(s), avg ${t.avg_frame_ms.toFixed(1)}ms, max ${t.max_frame_ms.toFixed(1)}ms`}</title>
              </rect>
            );
          })}

          {/* Max frame line */}
          {trends.length > 1 && (
            <polyline
              fill="none"
              stroke="#f87171"
              strokeWidth="2"
              points={maxPoints}
            />
          )}

          {/* Avg frame line */}
          {trends.length > 1 && (
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              points={avgPoints}
            />
          )}

          {/* Data points */}
          {trends.map((t, i) => {
            const x = xForIndex(i);
            return (
              <g key={`pt-${i}`}>
                <circle
                  cx={x}
                  cy={yForMs(t.max_frame_ms)}
                  r="3"
                  fill="#f87171"
                >
                  <title>{`${formatShortTime(t.timestamp)} — Max: ${t.max_frame_ms.toFixed(1)}ms | Avg: ${t.avg_frame_ms.toFixed(1)}ms | Spikes: ${t.spike_count} | Mem: ${(t.memory_kb / 1024).toFixed(1)}MB`}</title>
                </circle>
                <circle
                  cx={x}
                  cy={yForMs(t.avg_frame_ms)}
                  r="3"
                  fill="#38bdf8"
                />
              </g>
            );
          })}

          {/* X-axis labels (first, middle, last) */}
          {trends.map((t, i) => {
            const show =
              i === 0 ||
              i === trends.length - 1 ||
              (trends.length >= 4 && i === Math.floor(trends.length / 2));
            if (!show) return null;
            return (
              <text
                key={`lbl-${i}`}
                x={xForIndex(i)}
                y={height - 8}
                textAnchor="middle"
                fill="#9ca3af"
                fontSize="10"
              >
                {formatShortTime(t.timestamp)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
