import React, { useMemo } from "react";
import { Globe, Clock, Cloud, HardDrive } from "lucide-react";
import {
  detectBrowserTimeZone,
  useCloudPreference,
  useMundusAccount,
  type TimeFormatPreference,
} from "@mundus/web-auth";

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Warsaw",
  "Europe/Kyiv",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Australia/Sydney",
  "Pacific/Auckland",
];

export const TimezoneSelector: React.FC = () => {
  const { isAuthenticated } = useMundusAccount();
  const [timezone, setTimezone] = useCloudPreference<string>(
    "vendors.timezone",
    detectBrowserTimeZone(),
  );
  const [timeFormat, setTimeFormat] = useCloudPreference<TimeFormatPreference>(
    "vendors.timeFormat",
    "12h",
  );

  const options = useMemo(() => {
    const set = new Set(COMMON_TIMEZONES);
    if (timezone) {
      set.add(timezone);
    }
    return Array.from(set);
  }, [timezone]);

  const handleAutoDetect = () => {
    const detected = detectBrowserTimeZone();
    void setTimezone(detected);
  };

  return (
    <div
      className="inline-flex flex-wrap items-center gap-2 px-3 py-2 rounded-2xl glass border border-white/[0.1] text-xs"
      data-testid="timezone-selector"
    >
      <div className="inline-flex items-center gap-1.5 text-neutral-300">
        <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <label htmlFor="vendors-timezone-select" className="sr-only">
          Display Timezone
        </label>
        <select
          id="vendors-timezone-select"
          aria-label="Display Timezone"
          value={timezone}
          onChange={(e) => void setTimezone(e.target.value)}
          className="bg-transparent text-neutral-100 font-medium focus:outline-none cursor-pointer pr-1"
        >
          {options.map((tz) => (
            <option
              key={tz}
              value={tz}
              className="bg-[#141724] text-neutral-100"
            >
              {tz}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={handleAutoDetect}
        className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-300 hover:text-white border border-white/[0.08] transition-colors"
        title="Use browser timezone"
      >
        Auto
      </button>

      <div className="inline-flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5">
        <Clock className="w-3 h-3 text-neutral-400 mx-1.5" />
        {(["12h", "24h"] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => void setTimeFormat(fmt)}
            aria-pressed={timeFormat === fmt}
            className={`px-2 py-0.5 rounded-md font-mono text-[11px] transition-colors ${
              timeFormat === fmt
                ? "bg-amber-400/20 text-amber-300 border border-amber-400/30"
                : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            {fmt}
          </button>
        ))}
      </div>

      <span
        className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md ${
          isAuthenticated
            ? "text-emerald-300 bg-emerald-500/10"
            : "text-neutral-400 bg-white/[0.04]"
        }`}
        title={
          isAuthenticated
            ? "Synced to your Mundus Account"
            : "Saved locally in this browser"
        }
      >
        {isAuthenticated ? (
          <>
            <Cloud className="w-3 h-3" />
            <span>Synced</span>
          </>
        ) : (
          <>
            <HardDrive className="w-3 h-3" />
            <span>Local</span>
          </>
        )}
      </span>
    </div>
  );
};
