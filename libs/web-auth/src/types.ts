export type SocialAuthProvider = "google" | "gitlab" | "microsoft";

export type TimeFormatPreference = "12h" | "24h";

export interface MundusAccountSession {
  userId: string;
  handle: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  email?: string | null;
  provider?: string | null;
}

export interface VendorsPreferences {
  timezone?: string;
  timeFormat?: TimeFormatPreference;
}

export interface UserPreferencesPayload {
  timezone: string;
  time_format: TimeFormatPreference;
  preferences: {
    vendors?: VendorsPreferences;
    desktop?: Record<string, unknown>;
    [namespace: string]: unknown;
  };
  updated_at?: string | null;
}

export interface UserPreferencesPatch {
  timezone?: string;
  time_format?: TimeFormatPreference;
  preferences?: {
    vendors?: VendorsPreferences;
    desktop?: Record<string, unknown>;
    [namespace: string]: unknown;
  };
}

export interface MundusWebClientOptions {
  /** Base origin or path prefix for API calls; defaults to same-origin (`""`). */
  apiBaseUrl?: string;
  /** Custom fetch implementation for testing. */
  fetchImpl?: typeof fetch;
}
