import { useCallback, useEffect, useMemo, useRef } from "react";
import { domain } from "../../wailsjs/go/models";
import { useAddonStore } from "../stores/addonStore";
import {
  buildInstalledAddonLookup,
  buildUpdatesByIdMap,
  getAvailableAddonUpdate,
  resolveInstalledAddon,
  ResolveInstalledAddonOptions,
} from "../utils/addonMatcher";

export interface UseInstalledAddonLookupOptions {
  /**
   * When true, triggers a one-time `fetchInstalled()` if `installed` is empty on mount.
   */
  ensureLoaded?: boolean;
  /**
   * Optional callback run immediately before opening the addon details drawer
   * (e.g., closing open dropdowns or popovers).
   */
  onBeforeOpenDetails?: () => void;
}

/**
 * Shared React hook that memoizes installed-addon and pending-update lookups
 * from `useAddonStore` and exposes a consistent handler to open `AddonDetailsModal`.
 */
export function useInstalledAddonLookup(
  options: UseInstalledAddonLookupOptions = {},
) {
  const { ensureLoaded = false, onBeforeOpenDetails } = options;
  const installed = useAddonStore((state) => state.installed);
  const updates = useAddonStore((state) => state.updates);
  const fetchInstalled = useAddonStore((state) => state.fetchInstalled);
  const setActiveAddonDetails = useAddonStore(
    (state) => state.setActiveAddonDetails,
  );

  const hasRequestedInstalledRef = useRef(false);
  const onBeforeOpenRef = useRef(onBeforeOpenDetails);
  onBeforeOpenRef.current = onBeforeOpenDetails;

  useEffect(() => {
    if (!ensureLoaded || hasRequestedInstalledRef.current) return;
    if (installed.length === 0 && typeof fetchInstalled === "function") {
      hasRequestedInstalledRef.current = true;
      void fetchInstalled();
    }
  }, [ensureLoaded, installed.length, fetchInstalled]);

  const addonLookup = useMemo(
    () => buildInstalledAddonLookup(installed),
    [installed],
  );

  const updatesById = useMemo(() => buildUpdatesByIdMap(updates), [updates]);

  const resolveAddon = useCallback(
    (
      identifier?: string | null,
      sourceLine?: string | null,
      resolveOptions?: ResolveInstalledAddonOptions,
    ) =>
      resolveInstalledAddon(
        addonLookup,
        identifier,
        sourceLine,
        resolveOptions,
      ),
    [addonLookup],
  );

  const getUpdateForAddon = useCallback(
    (addon: domain.Addon | null | undefined) =>
      getAvailableAddonUpdate(addon, updatesById),
    [updatesById],
  );

  const openAddonDetails = useCallback(
    (addon: domain.Addon | domain.AddonMetadata) => {
      onBeforeOpenRef.current?.();
      setActiveAddonDetails(addon);
    },
    [setActiveAddonDetails],
  );

  return {
    installed,
    updates,
    addonLookup,
    updatesById,
    resolveAddon,
    getUpdateForAddon,
    openAddonDetails,
  };
}
