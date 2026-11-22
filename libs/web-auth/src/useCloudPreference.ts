import { useCallback } from "react";
import { useMundusAccount } from "./useMundusAccount";
import type { UserPreferencesPatch } from "./types";

function readPath(obj: Record<string, unknown>, key: string): unknown {
  const parts = key.split(".");
  let cur: unknown = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== "object" || !(part in cur)) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function buildPatchForKey(key: string, value: unknown): UserPreferencesPatch {
  if (key === "timezone") {
    return { timezone: String(value) };
  }
  if (key === "time_format") {
    return { time_format: value === "24h" ? "24h" : "12h" };
  }
  const parts = key.split(".");
  if (parts[0] === "vendors" && parts.length === 2) {
    return {
      preferences: {
        vendors: {
          [parts[1]]: value,
        },
      },
    };
  }
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const next: Record<string, unknown> = {};
    cursor[parts[i]] = next;
    cursor = next;
  }
  cursor[parts[parts.length - 1]] = value;
  return {
    preferences: root,
  };
}

/**
 * Read and update a cloud-synced preference key (e.g. `"timezone"`, `"time_format"`,
 * or `"vendors.timezone"`), falling back to localStorage when signed out.
 */
export function useCloudPreference<T>(
  key: string,
  defaultValue: T,
): [T, (nextValue: T) => Promise<void>] {
  const { preferences, updatePreferences } = useMundusAccount();

  let current: unknown;
  if (key === "timezone") {
    current = preferences.timezone;
  } else if (key === "time_format") {
    current = preferences.time_format;
  } else {
    current = readPath(preferences.preferences as Record<string, unknown>, key);
  }

  const resolvedValue = (current !== undefined ? current : defaultValue) as T;

  const setPreference = useCallback(
    async (nextValue: T) => {
      await updatePreferences(buildPatchForKey(key, nextValue));
    },
    [key, updatePreferences],
  );

  return [resolvedValue, setPreference];
}
