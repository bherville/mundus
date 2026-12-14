import {
  Link2,
  RefreshCw,
  Package,
  Image as ImageIcon,
  Users,
  CalendarClock,
  MessageSquarePlus,
  UserCheck,
  Cloud,
  LucideIcon,
} from "lucide-react";

export type PrivacyCategoryId =
  | "sharing"
  | "network"
  | "media"
  | "social"
  | "account";

export type PrivacyServiceId =
  | "share_shortener"
  | "app_updates"
  | "addon_updates"
  | "remote_media"
  | "social_sharing"
  | "weekly_vendors"
  | "feedback"
  | "mundus_account"
  | "cloud_backups";

export interface PrivacyCategoryDefinition {
  id: PrivacyCategoryId;
  titleKey: string;
  descKey: string;
  defaultTitle: string;
  defaultDesc: string;
  icon: LucideIcon;
}

export interface PrivacySubControlOption {
  label: string;
  value: string;
  labelKey?: string;
}

export interface PrivacySubControl {
  id: string;
  configKey: string;
  title: string;
  description: string;
  titleKey?: string;
  descKey?: string;
  type: "select";
  options: PrivacySubControlOption[];
  defaultValue: string;
  helpTopicId?: string;
}

export interface PrivacyServiceDefinition {
  id: PrivacyServiceId;
  configKey: string;
  category: PrivacyCategoryId;
  defaultBool: boolean;
  titleKey: string;
  descKey: string;
  defaultTitle: string;
  defaultDesc: string;
  icon: LucideIcon;
  endpoints: string[];
  helpTopicId?: string;
  subControl?: PrivacySubControl;
  subControls?: PrivacySubControl[];
}

export const PRIVACY_CATEGORIES: PrivacyCategoryDefinition[] = [
  {
    id: "sharing",
    titleKey: "settings.privacy.sharingTitle",
    descKey: "settings.privacy.sharingDesc",
    defaultTitle: "Sharing & Link Privacy",
    defaultDesc:
      "Configure how Mundus generates shared addon links and communicates with URL shortening services.",
    icon: Link2,
  },
  {
    id: "network",
    titleKey: "settings.privacy.networkTitle",
    descKey: "settings.privacy.networkDesc",
    defaultTitle: "Network & Updates",
    defaultDesc:
      "Control automatic background network requests for application and addon updates.",
    icon: RefreshCw,
  },
  {
    id: "media",
    titleKey: "settings.privacy.mediaTitle",
    descKey: "settings.privacy.mediaDesc",
    defaultTitle: "Media & Content",
    defaultDesc:
      "Control third-party content and image loading while browsing addons.",
    icon: ImageIcon,
  },
  {
    id: "social",
    titleKey: "settings.privacy.socialCategoryTitle",
    descKey: "settings.privacy.socialCategoryDesc",
    defaultTitle: "Social Sharing & In-App Discovery",
    defaultDesc:
      "Control your in-app discoverability and who can share addons with you.",
    icon: Users,
  },
  {
    id: "account",
    titleKey: "settings.privacy.accountCategoryTitle",
    descKey: "settings.privacy.accountCategoryDesc",
    defaultTitle: "Mundus Account & Cloud Identity",
    defaultDesc:
      "Control authentication with third-party sign-in providers (Google, GitLab, Microsoft) for Mundus Cloud features.",
    icon: UserCheck,
  },
];

export const PRIVACY_SERVICES: PrivacyServiceDefinition[] = [
  {
    id: "share_shortener",
    configKey: "share_shortener_enabled",
    category: "sharing",
    defaultBool: true,
    titleKey: "settings.privacy.shortenerTitle",
    descKey: "settings.privacy.shortenerDesc",
    defaultTitle: "Use URL Shortener for Shared Links",
    defaultDesc:
      "Create short https://apps.bherville.com/mundus/s/* links when sharing addons with others.",
    icon: Link2,
    endpoints: ["https://apps.bherville.com/mundus/s/*"],
    helpTopicId: "privacy-and-security#service-share-shortener",
  },
  {
    id: "app_updates",
    configKey: "auto_check_updates",
    category: "network",
    defaultBool: true,
    titleKey: "settings.privacy.appUpdatesTitle",
    descKey: "settings.privacy.appUpdatesDesc",
    defaultTitle: "Automatically Check for Application Updates",
    defaultDesc:
      "Periodically query the GitHub Releases API for new Mundus desktop versions.",
    icon: RefreshCw,
    endpoints: [
      "https://api.github.com/repos/bherville/mundus/releases",
      "https://*.backblazeb2.com/*",
    ],
    helpTopicId: "privacy-and-security#service-app-updates",
  },
  {
    id: "addon_updates",
    configKey: "auto_check_addon_updates",
    category: "network",
    defaultBool: true,
    titleKey: "settings.privacy.addonUpdatesTitle",
    descKey: "settings.privacy.addonUpdatesDesc",
    defaultTitle: "Automatically Check for Addon Updates",
    defaultDesc:
      "Poll ESOUI and the Mundus Catalog at startup to detect outdated addons.",
    icon: Package,
    endpoints: [
      "https://api.esoui.com/*",
      "https://apps.bherville.com/mundus/catalog/*",
      "https://apps.bherville.com/mundus-addons/*",
    ],
    helpTopicId: "privacy-and-security#service-addon-updates",
  },
  {
    id: "weekly_vendors",
    configKey: "weekly_vendors_enabled",
    category: "network",
    defaultBool: true,
    titleKey: "settings.privacy.weeklyVendorsTitle",
    descKey: "settings.privacy.weeklyVendorsDesc",
    defaultTitle: "Fetch Weekly ESO Vendor Rotations",
    defaultDesc:
      "Retrieve weekly rotating inventories for the Golden Vendor, Luxury Furnisher, Filer Ool, Tel Var Merchant, and Scholarium Script Vendor.",
    icon: CalendarClock,
    endpoints: [
      "https://apps.bherville.com/mundus/vendors/*",
      "https://apps.bherville.com/mundus/api/v1/vendors/*",
      "https://esohelper.com/*",
      "https://benevolentbowd.ca/*",
    ],
    helpTopicId: "privacy-and-security#service-weekly-vendors",
  },
  {
    id: "feedback",
    configKey: "feedback_enabled",
    category: "network",
    defaultBool: true,
    titleKey: "settings.privacy.feedbackTitle",
    descKey: "settings.privacy.feedbackDesc",
    defaultTitle: "In-App Feedback & Bug Ticket Submission",
    defaultDesc:
      "Allow submitting bug reports, issues, and feature suggestions directly from Mundus to the project issue tracker.",
    icon: MessageSquarePlus,
    endpoints: ["https://apps.bherville.com/mundus/api/v1/feedback"],
    helpTopicId: "privacy-and-security#service-feedback",
    subControl: {
      id: "feedback_metadata_mode",
      configKey: "feedback_metadata_mode",
      title: "Default Local Metadata Included in Feedback",
      description:
        "Choose what local version and system information is pre-selected when creating a feedback ticket (can also be toggled per ticket).",
      titleKey: "settings.privacy.feedbackMetadataModeTitle",
      descKey: "settings.privacy.feedbackMetadataModeDesc",
      type: "select",
      helpTopicId: "privacy-and-security#service-feedback",
      options: [
        {
          label: "Version, Date/Time & OS/Arch (Recommended)",
          value: "standard",
          labelKey: "settings.privacy.feedbackMetadataStandard",
        },
        {
          label: "Mundus Version & Date/Time Only (No OS/Hardware Info)",
          value: "version_only",
          labelKey: "settings.privacy.feedbackMetadataVersionOnly",
        },
        {
          label: "None (Do Not Capture Local Info by Default)",
          value: "none",
          labelKey: "settings.privacy.feedbackMetadataNone",
        },
      ],
      defaultValue: "standard",
    },
  },
  {
    id: "remote_media",
    configKey: "load_remote_media",
    category: "media",
    defaultBool: true,
    titleKey: "settings.privacy.remoteMediaTitle",
    descKey: "settings.privacy.remoteMediaDesc",
    defaultTitle: "Load Remote Addon Media",
    defaultDesc:
      "Allow loading screenshots and media from third-party image hosts in addon details.",
    icon: ImageIcon,
    endpoints: [
      "https://cdn.esoui.com/*",
      "https://*.mmoui.com/*",
      "https://eso-hub.com/storage/icons/*",
    ],
    helpTopicId: "privacy-and-security#service-remote-media",
  },
  {
    id: "social_sharing",
    configKey: "social_enabled",
    category: "social",
    defaultBool: true,
    titleKey: "settings.privacy.socialSharingTitle",
    descKey: "settings.privacy.socialSharingDesc",
    defaultTitle: "Enable In-App Social Sharing",
    defaultDesc:
      "Allow discovering users and sharing addons directly within Mundus.",
    icon: Users,
    endpoints: [
      "https://apps.bherville.com/mundus/api/*",
      "https://apps.bherville.com/mundus/api/v1/users/recover/*",
      "https://apps.bherville.com/mundus/api/v1/users/verify-email/*",
    ],
    helpTopicId: "privacy-and-security#service-social-sharing",
    subControls: [
      {
      id: "social_discoverability",
      configKey: "social_discoverability",
      title: "Profile Discoverability",
      description: "Choose who can find your profile.",
      titleKey: "settings.privacy.socialDiscoverabilityTitle",
      descKey: "settings.privacy.socialDiscoverabilityDesc",
      type: "select",
      helpTopicId: "privacy-and-security#social-privacy",
      options: [
        {
          label: "Public (Everyone)",
          value: "public",
          labelKey: "settings.privacy.socialPrivacyPublic",
        },
        {
          label: "Friends Only",
          value: "friends_only",
          labelKey: "settings.privacy.socialPrivacyFriends",
        },
        {
          label: "Private (Hidden)",
          value: "private",
          labelKey: "settings.privacy.socialPrivacyPrivate",
        },
      ],
      defaultValue: "public",
      },
      {
        id: "social_sharing_privacy",
        configKey: "social_sharing_privacy",
        title: "Incoming Share Permissions",
        description: "Choose who can send addon shares to your inbox.",
        titleKey: "settings.privacy.socialSharingPrivacyTitle",
        descKey: "settings.privacy.socialSharingPrivacyDesc",
        type: "select",
        helpTopicId: "privacy-and-security#social-privacy",
        options: [
          { label: "Public (Everyone)", value: "public", labelKey: "settings.privacy.socialPrivacyPublic" },
          { label: "Friends Only", value: "friends_only", labelKey: "settings.privacy.socialPrivacyFriends" },
          { label: "Private (Hidden)", value: "private", labelKey: "settings.privacy.socialPrivacyPrivate" },
        ],
        defaultValue: "public",
      },
    ],
  },
  {
    id: "mundus_account",
    configKey: "mundus_account_enabled",
    category: "account",
    defaultBool: true,
    titleKey: "settings.privacy.mundusAccountTitle",
    descKey: "settings.privacy.mundusAccountDesc",
    defaultTitle: "Enable Mundus Account Sign-In",
    defaultDesc:
      "Allow signing in and linking Google, GitLab, or Microsoft identities with Mundus via apps.bherville.com.",
    icon: UserCheck,
    endpoints: [
      "https://apps.bherville.com/mundus/api/auth/*",
      "https://apps.bherville.com/mundus/api/v1/account/*",
    ],
    helpTopicId: "privacy-and-security#service-mundus-account",
  },
  {
    id: "cloud_backups",
    configKey: "cloud_backups_enabled",
    category: "sharing",
    defaultBool: true,
    titleKey: "settings.privacy.cloudBackupsTitle",
    descKey: "settings.privacy.cloudBackupsDesc",
    defaultTitle: "Enable Remote Cloud Sync & Backups",
    defaultDesc:
      "Allow uploading and downloading your backup snapshots to your own Google Drive, OneDrive, Dropbox, S3, or Azure Storage Account destinations. Local checkpoints still work if turned off.",
    icon: Cloud,
    endpoints: [
      "https://www.googleapis.com/drive/v3/*",
      "https://www.googleapis.com/upload/drive/v3/*",
      "https://oauth2.googleapis.com/*",
      "https://accounts.google.com/o/oauth2/*",
      "https://graph.microsoft.com/v1.0/me/drive/*",
      "https://login.microsoftonline.com/*",
      "https://api.dropboxapi.com/*",
      "https://content.dropboxapi.com/*",
      "https://www.dropbox.com/oauth2/*",
      "https://*.blob.core.windows.net/*",
      "https://*.amazonaws.com/*",
    ],
    helpTopicId: "privacy-and-security#service-cloud-backups",
  },
];

export interface PrivacyValues {
  share_shortener_enabled: boolean;
  auto_check_updates: boolean;
  auto_check_addon_updates: boolean;
  load_remote_media: boolean;
  weekly_vendors_enabled?: boolean;
  feedback_enabled?: boolean;
  feedback_metadata_mode?: string;
  social_enabled?: boolean;
  social_privacy_mode?: string;
  social_discoverability?: string;
  social_sharing_privacy?: string;
  mundus_account_enabled?: boolean;
  cloud_backups_enabled?: boolean;
  [key: string]: any;
}

export function extractPrivacyValues(config: any): PrivacyValues {
  const values: PrivacyValues = {
    share_shortener_enabled: true,
    auto_check_updates: true,
    auto_check_addon_updates: true,
    load_remote_media: true,
    weekly_vendors_enabled: true,
    feedback_enabled: true,
    feedback_metadata_mode: config?.feedback_metadata_mode || "standard",
    social_enabled: true,
    social_privacy_mode: config?.social_privacy_mode || "public",
    social_discoverability: config?.social_discoverability || config?.social_privacy_mode || "public",
    social_sharing_privacy: config?.social_sharing_privacy || config?.social_privacy_mode || "public",
    mundus_account_enabled: true,
    cloud_backups_enabled: true,
  };

  for (const svc of PRIVACY_SERVICES) {
    if (config && config[svc.configKey] !== undefined) {
      values[svc.configKey] = Boolean(config[svc.configKey]);
    } else {
      values[svc.configKey] = svc.defaultBool;
    }

    for (const control of [...(svc.subControl ? [svc.subControl] : []), ...(svc.subControls || [])]) {
      values[control.configKey] = config?.[control.configKey] ?? (control.configKey === "social_discoverability" || control.configKey === "social_sharing_privacy" ? config?.social_privacy_mode : undefined) ?? control.defaultValue;
    }
  }

  return values;
}

export function getEffectiveAcknowledgedServices(
  config: any,
): Record<string, boolean> {
  return { ...(config?.acknowledged_privacy_services || {}) };
}

export function getUnacknowledgedPrivacyServices(
  config: any,
): PrivacyServiceDefinition[] {
  if (!config || !config.setup_complete) return [];
  const ack = getEffectiveAcknowledgedServices(config);
  return PRIVACY_SERVICES.filter((svc) => !ack[svc.id]);
}

export function buildAcknowledgedServicesMap(
  config: any,
  serviceIds: PrivacyServiceId[] = PRIVACY_SERVICES.map((s) => s.id),
): Record<string, boolean> {
  const next = getEffectiveAcknowledgedServices(config);
  for (const id of serviceIds) {
    next[id] = true;
  }
  return next;
}

export function buildPrivacyConfigPatch(
  values: PrivacyValues,
  config?: any,
): Record<string, any> {
  const patch: Record<string, any> = {};
  for (const svc of PRIVACY_SERVICES) {
    if (values[svc.configKey] !== undefined) {
      patch[svc.configKey] = values[svc.configKey];
    }
    for (const control of [...(svc.subControl ? [svc.subControl] : []), ...(svc.subControls || [])]) {
      if (values[control.configKey] !== undefined) {
        patch[control.configKey] = values[control.configKey];
      }
    }
  }
  if (config) {
    patch.acknowledged_privacy_services = buildAcknowledgedServicesMap(config);
  }
  return patch;
}

export function isPrivacyServiceEnabled(
  config: any,
  serviceId: PrivacyServiceId,
): boolean {
  const svc = PRIVACY_SERVICES.find((s) => s.id === serviceId);
  if (!svc) return false;
  if (!config || config[svc.configKey] === undefined) {
    return svc.defaultBool;
  }
  return Boolean(config[svc.configKey]);
}
