import { describe, it, expect } from "vitest";
import { formatTimestamp, formatUtcDate, formatUtcDateRange } from "./date";

describe("formatTimestamp", () => {
  it("returns empty string for undefined, null, zero, or negative numbers", () => {
    expect(formatTimestamp(undefined)).toBe("");
    expect(formatTimestamp(null)).toBe("");
    expect(formatTimestamp(0)).toBe("");
    expect(formatTimestamp(-1)).toBe("");
    expect(formatTimestamp(NaN)).toBe("");
  });

  it("correctly converts Unix epoch seconds to milliseconds", () => {
    // 1783265458 is in July 2026 (Unix seconds)
    // In UTC: 2026-07-05T15:30:58.000Z
    const timestampSec = 1783265458;
    const formatted = formatTimestamp(timestampSec, "en-US", {
      timeZone: "UTC",
    });
    expect(formatted).toBe("7/5/2026");
  });

  it("preserves milliseconds when timestamp is already in milliseconds", () => {
    // 1783265458000 is July 5, 2026 in ms (UTC)
    const timestampMs = 1783265458000;
    const formatted = formatTimestamp(timestampMs, "en-US", {
      timeZone: "UTC",
    });
    expect(formatted).toBe("7/5/2026");
  });

  it("does not produce 1970 for modern timestamps passed in seconds", () => {
    const timestampSec = 1783265458;
    const formatted = formatTimestamp(timestampSec);
    expect(formatted).not.toContain("1970");
    expect(formatted).toContain("2026");
  });
});

describe("formatUtcDate and formatUtcDateRange", () => {
  it("formats midnight-UTC weekend timestamps without shifting backward", () => {
    expect(formatUtcDate("2026-11-14T00:00:00Z", "en-US")).toBe("11/14/2026");
    expect(
      formatUtcDateRange("2026-11-14T00:00:00Z", "2026-11-16T12:00:00Z", "en-US"),
    ).toBe("11/14/2026 – 11/16/2026");
  });

  it("handles empty or invalid inputs gracefully", () => {
    expect(formatUtcDate(undefined)).toBe("");
    expect(formatUtcDate(null)).toBe("");
    expect(formatUtcDate("not-a-date")).toBe("");
    expect(formatUtcDateRange("", "")).toBe("");
  });
});
