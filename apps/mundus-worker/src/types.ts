export interface Env {
  DB: any;
  NOTIFICATION_HUB: any;
  ADMIN_API_TOKEN?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_WEBHOOK_URL?: string;
  EMAIL_WEBHOOK_SECRET?: string;
  DORMANCY_WARN_DAYS?: string;
  DORMANCY_EXPIRE_DAYS?: string;
  GITHUB_APP_ID?: string;
  GITHUB_APP_INSTALLATION_ID?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  GITHUB_FEEDBACK_TOKEN?: string;
  GITHUB_FEEDBACK_REPO?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITLAB_CLIENT_ID?: string;
  GITLAB_CLIENT_SECRET?: string;
  MICROSOFT_CLIENT_ID?: string;
  MICROSOFT_CLIENT_SECRET?: string;
  MICROSOFT_TENANT_ID?: string;
  // Test-only in-memory DB override for Better Auth unit tests
  __AUTH_MEMORY_DB?: Record<string, any[]>;
}

export interface LinkedProviderInfo {
  provider: string;
  account_id: string;
  scopes: string[];
  linked_at: string;
  has_drive_scope?: boolean;
  has_onedrive_scope?: boolean;
}

export interface AuthContext {
  userId: string;
  authUserId: string | null;
  handle: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  image: string | null;
  privacyMode: string;
  discoverabilityMode: string;
  sharingMode: string;
  authMethod: "better_auth" | "legacy_token";
  sessionToken?: string;
  linkedProviders: LinkedProviderInfo[];
}
