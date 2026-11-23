import { account, store } from "../../wailsjs/go/models";

export type CloudProviderId =
  | "gdrive"
  | "onedrive"
  | "dropbox"
  | "s3"
  | "azure";

export type CloudAuthMode = "oauth" | "credentials";

export interface ProviderBadgeMeta {
  id: string;
  label: string;
  shortLabel: string;
  description?: string;
  badgeClass: string;
  authMode?: CloudAuthMode;
  accountProvider?: "google" | "microsoft";
  accountProviderLabel?: string;
  supportsCustomClientId?: boolean;
  clientIdLabel?: string;
  clientIdPlaceholder?: string;
  defaultPrefix?: string;
}

export interface CloudProviderDescriptor extends ProviderBadgeMeta {
  id: CloudProviderId;
  description: string;
  authMode: CloudAuthMode;
  defaultPrefix: string;
}

export const CLOUD_PROVIDERS: CloudProviderDescriptor[] = [
  {
    id: "gdrive",
    label: "Google Drive",
    shortLabel: "Google Drive",
    description:
      "App-scoped drive.file folder via Mundus Account or standalone OAuth",
    badgeClass: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    authMode: "oauth",
    accountProvider: "google",
    accountProviderLabel: "Google",
    defaultPrefix: "MundusBackups",
  },
  {
    id: "onedrive",
    label: "Microsoft OneDrive",
    shortLabel: "OneDrive",
    description:
      "Microsoft Graph personal/work OneDrive via Microsoft sign-in or PKCE",
    badgeClass: "bg-sky-500/10 text-sky-300 border-sky-500/30",
    authMode: "oauth",
    accountProvider: "microsoft",
    accountProviderLabel: "Microsoft",
    supportsCustomClientId: true,
    clientIdLabel: "Standalone Entra ID Application (Client) ID (Optional)",
    clientIdPlaceholder: "Leave empty to use default Mundus app ID",
    defaultPrefix: "MundusBackups",
  },
  {
    id: "dropbox",
    label: "Dropbox",
    shortLabel: "Dropbox",
    description: "OAuth2 PKCE sync directly to your Dropbox folder",
    badgeClass: "bg-blue-500/10 text-blue-300 border-blue-500/30",
    authMode: "oauth",
    supportsCustomClientId: true,
    clientIdLabel: "Dropbox App Key / Client ID (Optional Override)",
    clientIdPlaceholder: "Optional custom Dropbox App Key for PKCE OAuth",
    defaultPrefix: "MundusBackups",
  },
  {
    id: "s3",
    label: "S3 Compatible",
    shortLabel: "S3",
    description: "Amazon S3, Cloudflare R2, Backblaze B2, or MinIO",
    badgeClass: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    authMode: "credentials",
    defaultPrefix: "MundusBackups",
  },
  {
    id: "azure",
    label: "Azure Storage",
    shortLabel: "Azure",
    description:
      "Azure Blob Storage via Connection String, Account Key, or SAS Token",
    badgeClass: "bg-cyan-500/10 text-cyan-300 border-cyan-500/30",
    authMode: "credentials",
    defaultPrefix: "MundusBackups",
  },
];

export const CLOUD_PROVIDER_META: Record<string, ProviderBadgeMeta> = {
  local: {
    id: "local",
    label: "Local Storage",
    shortLabel: "Local",
    badgeClass: "bg-eso-charcoal/70 text-eso-stone border-eso-charcoal-light",
    authMode: "credentials",
  },
  ...Object.fromEntries(CLOUD_PROVIDERS.map((p) => [p.id, p])),
};

export function getProviderMeta(provider?: string): ProviderBadgeMeta {
  const key = (provider || "local").toLowerCase();
  return (
    CLOUD_PROVIDER_META[key] || {
      id: key,
      label: key.toUpperCase(),
      shortLabel: key,
      badgeClass: "bg-eso-charcoal/70 text-eso-light border-eso-charcoal-light",
      authMode: "credentials",
    }
  );
}

export function getCloudProviderDescriptor(
  provider?: string,
): CloudProviderDescriptor {
  const key = (provider || "gdrive").toLowerCase();
  const found = CLOUD_PROVIDERS.find((p) => p.id === key);
  if (found) {
    return found;
  }
  const meta = getProviderMeta(key);
  return {
    ...(meta as CloudProviderDescriptor),
    id: (key as CloudProviderId) || "gdrive",
    description: meta.description || "",
    authMode: meta.authMode ?? "credentials",
    defaultPrefix: meta.defaultPrefix ?? "MundusBackups",
  };
}

export function hasLinkedProviderScope(
  session: account.AccountSession | null | undefined,
  accountProvider: "google" | "microsoft",
): boolean {
  const linked = session?.linked_providers?.find(
    (p) => p.provider === accountProvider,
  );
  if (!linked) {
    return false;
  }
  if (accountProvider === "google") {
    return Boolean(
      linked.has_drive_scope ||
        linked.scopes?.includes("https://www.googleapis.com/auth/drive.file"),
    );
  }
  return Boolean(
    linked.has_onedrive_scope ||
      linked.scopes?.some((s) =>
        ["files.readwrite", "files.readwrite.all"].includes(s.toLowerCase()),
      ),
  );
}

export function isDestinationAccountReady(
  dest: store.CloudDestination,
  isAccountEnabled: boolean,
  session: account.AccountSession | null | undefined,
): boolean {
  const descriptor = getCloudProviderDescriptor(dest.provider);
  if (
    !descriptor.accountProvider ||
    !isAccountEnabled ||
    !session ||
    dest.use_account === false
  ) {
    return false;
  }
  return hasLinkedProviderScope(session, descriptor.accountProvider);
}

export function getDestinationDetailFields(
  dest: store.CloudDestination,
): Array<{ label: string; value: string }> {
  const fields: Array<{ label: string; value: string }> = [
    { label: "Prefix", value: dest.prefix || "MundusBackups" },
  ];
  const provider = (dest.provider || "").toLowerCase();
  if (provider === "s3" && dest.s3_config?.bucket) {
    fields.push({ label: "Bucket", value: dest.s3_config.bucket });
  }
  if (provider === "azure" && dest.azure_config?.container) {
    fields.push({ label: "Container", value: dest.azure_config.container });
  }
  return fields;
}

export function isCloudProviderId(provider?: string): boolean {
  return CLOUD_PROVIDERS.some((p) => p.id === (provider || "").toLowerCase());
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
  return [];
}
