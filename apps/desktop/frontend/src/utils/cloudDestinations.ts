import { store } from "../../wailsjs/go/models";

export type CloudProviderId =
  | "gdrive"
  | "onedrive"
  | "dropbox"
  | "s3"
  | "azure";

export interface ProviderBadgeMeta {
  id: string;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const CLOUD_PROVIDER_META: Record<string, ProviderBadgeMeta> = {
  local: {
    id: "local",
    label: "Local Storage",
    shortLabel: "Local",
    badgeClass: "bg-eso-charcoal/70 text-eso-stone border-eso-charcoal-light",
  },
  gdrive: {
    id: "gdrive",
    label: "Google Drive",
    shortLabel: "Google Drive",
    badgeClass: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  },
  onedrive: {
    id: "onedrive",
    label: "Microsoft OneDrive",
    shortLabel: "OneDrive",
    badgeClass: "bg-sky-500/10 text-sky-300 border-sky-500/30",
  },
  dropbox: {
    id: "dropbox",
    label: "Dropbox",
    shortLabel: "Dropbox",
    badgeClass: "bg-blue-500/10 text-blue-300 border-blue-500/30",
  },
  s3: {
    id: "s3",
    label: "S3 Compatible",
    shortLabel: "S3",
    badgeClass: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  },
  azure: {
    id: "azure",
    label: "Azure Storage",
    shortLabel: "Azure",
    badgeClass: "bg-cyan-500/10 text-cyan-300 border-cyan-500/30",
  },
};

export function getProviderMeta(provider?: string): ProviderBadgeMeta {
  const key = (provider || "local").toLowerCase();
  return (
    CLOUD_PROVIDER_META[key] || {
      id: key,
      label: key.toUpperCase(),
      shortLabel: key,
      badgeClass: "bg-eso-charcoal/70 text-eso-light border-eso-charcoal-light",
    }
  );
}

export function isCloudProviderId(provider?: string): boolean {
  return ["gdrive", "onedrive", "dropbox", "s3", "azure"].includes(
    (provider || "").toLowerCase(),
  );
}

export function getEffectiveDestinations(
  config: store.Config | null | undefined,
  storeDestinations?: store.CloudDestination[],
): store.CloudDestination[] {
  if (storeDestinations && storeDestinations.length > 0) {
    return storeDestinations;
  }
  if (config?.cloud_destinations && config.cloud_destinations.length > 0) {
    return config.cloud_destinations;
  }
  const provider = (config?.cloud_provider || "").toLowerCase();
  if (!config || !isCloudProviderId(provider)) {
    return [];
  }
  return [
    store.CloudDestination.createFrom({
      id: `legacy-${provider}`,
      name: getProviderMeta(provider).label,
      provider,
      enabled: true,
      sync_enabled: true,
      prefix: config.cloud_backup_prefix || "",
      s3_config: provider === "s3" ? config.s3_config : undefined,
      azure_config: provider === "azure" ? config.azure_config : undefined,
      oauth_token:
        provider === "gdrive"
          ? config.gdrive_token
          : provider === "onedrive"
            ? config.onedrive_token
            : provider === "dropbox"
              ? config.dropbox_token
              : "",
      use_account: provider === "gdrive" || provider === "onedrive",
    }),
  ];
}
