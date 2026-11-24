import { domain } from "../../wailsjs/go/models";
import { normalizeDependencyName } from "./dependencies";

/**
 * Minimal structural shape satisfied by both `domain.Addon` and lightweight
 * addon records passed into shared diagnostics/UI components and unit tests.
 */
export interface InstalledAddonRecord {
  installed_path: string;
  is_enabled?: boolean;
  status?: string;
  manifest_name?: string;
  metadata?: {
    id?: string;
    name?: string;
    version?: string;
  };
}

export interface InstalledAddonLookup<
  TAddon extends InstalledAddonRecord = InstalledAddonRecord,
> {
  byFolder: Map<string, TAddon>;
  byManifestName: Map<string, TAddon>;
  byMetadataName: Map<string, TAddon>;
  byMetadataId: Map<string, TAddon>;
}

export interface ResolveInstalledAddonOptions {
  /**
   * When true, falls back to stripping trailing ESO library API-version
   * suffixes (e.g. `LibMediaProvider-1.0` -> `LibMediaProvider`).
   */
  matchNormalizedLibSuffix?: boolean;
}

const NON_ADDON_IDENTIFIERS = new Set(["unknown", "system/unknown", "esoui"]);
const ADDONS_PATH_REGEX = /(?:^|[\\/:])AddOns[\\/]([^\\/]+)(?:[\\/]|$)/i;

function setIfAbsent<T>(
  map: Map<string, T>,
  key: string | undefined,
  value: T,
): void {
  const normalized = key?.trim().toLowerCase();
  if (normalized && !map.has(normalized)) {
    map.set(normalized, value);
  }
}

/**
 * Extracts the trailing folder basename from an addon record or path,
 * supporting both POSIX (`/`) and Windows (`\`) separators.
 */
export function getAddonFolderName(
  addonOrPath?: { installed_path?: string | null } | string | null,
): string {
  if (!addonOrPath) return "";
  const rawPath =
    typeof addonOrPath === "string"
      ? addonOrPath
      : addonOrPath.installed_path || "";
  if (!rawPath) return "";
  const trimmed = rawPath.replace(/[\\/]+$/, "");
  if (!trimmed) return "";
  return trimmed.split(/[\\/]/).pop() || "";
}

/**
 * Extracts the addon folder name from an ESO Lua path or stack trace line
 * (e.g. `user:/AddOns/TestAddon/main.lua:40` or `addons/TestAddon/init.lua:10`).
 */
export function extractAddonFolderFromLine(line?: string | null): string | null {
  if (!line) return null;
  const match = ADDONS_PATH_REGEX.exec(line);
  const folder = match?.[1]?.trim();
  return folder || null;
}

/**
 * Returns true if the identifier represents an empty, unknown, or core ESO UI
 * marker rather than a user-installed addon.
 */
export function isIgnoredAddonIdentifier(identifier?: string | null): boolean {
  const normalized = identifier?.trim().toLowerCase() || "";
  return !normalized || NON_ADDON_IDENTIFIERS.has(normalized);
}

/**
 * Precomputes case-insensitive lookup maps for installed addons across folder
 * basename, manifest name, metadata display name, and metadata ID.
 */
export function buildInstalledAddonLookup<
  TAddon extends InstalledAddonRecord = InstalledAddonRecord,
>(installed: readonly TAddon[]): InstalledAddonLookup<TAddon> {
  const byFolder = new Map<string, TAddon>();
  const byManifestName = new Map<string, TAddon>();
  const byMetadataName = new Map<string, TAddon>();
  const byMetadataId = new Map<string, TAddon>();

  for (const addon of installed) {
    if (!addon) continue;
    setIfAbsent(byFolder, getAddonFolderName(addon), addon);
    setIfAbsent(byManifestName, addon.manifest_name, addon);
    setIfAbsent(byMetadataName, addon.metadata?.name, addon);
    setIfAbsent(byMetadataId, addon.metadata?.id, addon);
  }

  return {
    byFolder,
    byManifestName,
    byMetadataName,
    byMetadataId,
  };
}

function lookupByKey<TAddon extends InstalledAddonRecord>(
  lookup: InstalledAddonLookup<TAddon>,
  key: string,
): TAddon | null {
  return (
    lookup.byFolder.get(key) ??
    lookup.byManifestName.get(key) ??
    lookup.byMetadataName.get(key) ??
    lookup.byMetadataId.get(key) ??
    null
  );
}

/**
 * Resolves a telemetry caller, dependency name, or addon identifier (plus an
 * optional Lua source line) to its installed addon record, or `null` if unmatched.
 */
export function resolveInstalledAddon<
  TAddon extends InstalledAddonRecord = InstalledAddonRecord,
>(
  lookup: InstalledAddonLookup<TAddon>,
  identifier?: string | null,
  sourceLine?: string | null,
  options?: ResolveInstalledAddonOptions,
): TAddon | null {
  const trimmed = identifier?.trim() || "";
  if (isIgnoredAddonIdentifier(trimmed)) {
    return null;
  }

  const normalized = trimmed.toLowerCase();
  const direct = lookupByKey(lookup, normalized);
  if (direct) return direct;

  if (options?.matchNormalizedLibSuffix) {
    const normalizedLib = normalizeDependencyName(trimmed);
    if (normalizedLib && normalizedLib !== normalized) {
      const libMatch = lookupByKey(lookup, normalizedLib);
      if (libMatch) return libMatch;
    }
  }

  const lineFolder = extractAddonFolderFromLine(sourceLine);
  if (lineFolder) {
    const lineKey = lineFolder.toLowerCase();
    return (
      lookup.byFolder.get(lineKey) ??
      lookup.byManifestName.get(lineKey) ??
      null
    );
  }

  return null;
}

/**
 * Convenience helper for single-lookup callers that don't reuse a memoized index.
 */
export function findInstalledAddon<
  TAddon extends InstalledAddonRecord = InstalledAddonRecord,
>(
  installed: readonly TAddon[],
  identifier?: string | null,
  sourceLine?: string | null,
  options?: ResolveInstalledAddonOptions,
): TAddon | null {
  if (!installed.length || isIgnoredAddonIdentifier(identifier)) {
    return null;
  }
  return resolveInstalledAddon(
    buildInstalledAddonLookup(installed),
    identifier,
    sourceLine,
    options,
  );
}

/**
 * Indexes pending addon updates by metadata ID.
 */
export function buildUpdatesByIdMap(
  updates: readonly domain.AddonMetadata[],
): Map<string, domain.AddonMetadata> {
  const map = new Map<string, domain.AddonMetadata>();
  for (const update of updates) {
    if (update?.id && !map.has(update.id)) {
      map.set(update.id, update);
    }
  }
  return map;
}

/**
 * Returns the pending update metadata for an installed addon if a newer version
 * is available, or `undefined` otherwise.
 */
export function getAvailableAddonUpdate(
  addon: InstalledAddonRecord | null | undefined,
  updatesById: ReadonlyMap<string, domain.AddonMetadata> | undefined,
): domain.AddonMetadata | undefined {
  const id = addon?.metadata?.id;
  if (!id || !updatesById) return undefined;
  const candidate = updatesById.get(id);
  if (!candidate) return undefined;
  if (addon?.metadata?.version && candidate.version === addon.metadata.version) {
    return undefined;
  }
  return candidate;
}
