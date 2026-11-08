/**
 * Formats a Unix timestamp or JavaScript timestamp into a localized date string.
 *
 * Backend providers (Mundus static registry and ESOUI API) store `last_updated` and
 * release timestamps as Unix epoch seconds (e.g. 1783265458).
 * JavaScript's `Date` constructor expects milliseconds.
 *
 * Any timestamp less than 1e11 (approx. year 5138 in seconds, or year 1973 in milliseconds)
 * is assumed to be in seconds and multiplied by 1000.
 */
export function formatTimestamp(
  timestamp?: number | null,
  locales?: string | string[],
  options?: Intl.DateTimeFormatOptions,
): string {
  if (
    timestamp === undefined ||
    timestamp === null ||
    isNaN(timestamp) ||
    timestamp <= 0
  ) {
    return "";
  }

  const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp;
  return new Date(ms).toLocaleDateString(locales, options);
}
