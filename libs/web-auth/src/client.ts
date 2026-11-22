import type {
  MundusAccountSession,
  MundusWebClientOptions,
  SocialAuthProvider,
  UserPreferencesPatch,
  UserPreferencesPayload,
} from "./types";

const LOCAL_PREFS_STORAGE_KEY = "mundus.web.preferences.v1";

export function detectBrowserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved && isValidIanaTimeZone(resolved)) {
      return resolved;
    }
  } catch {
    // Fallback to UTC in restricted environments.
  }
  return "UTC";
}

export function isValidIanaTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== "string") {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getDefaultPreferences(): UserPreferencesPayload {
  const tz = detectBrowserTimeZone();
  return {
    timezone: tz,
    time_format: "12h",
    preferences: {
      vendors: {
        timezone: tz,
        timeFormat: "12h",
      },
    },
    updated_at: null,
  };
}

export function readLocalPreferences(): UserPreferencesPayload {
  const defaults = getDefaultPreferences();
  if (typeof window === "undefined" || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_PREFS_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferencesPayload>;
    const tz =
      typeof parsed.timezone === "string" &&
      isValidIanaTimeZone(parsed.timezone)
        ? parsed.timezone
        : defaults.timezone;
    const tf = parsed.time_format === "24h" ? "24h" : "12h";
    const vendors =
      parsed.preferences && typeof parsed.preferences.vendors === "object"
        ? parsed.preferences.vendors
        : {};
    return {
      timezone: tz,
      time_format: tf,
      preferences: {
        ...(parsed.preferences ?? {}),
        vendors: {
          timezone:
            typeof vendors.timezone === "string" &&
            isValidIanaTimeZone(vendors.timezone)
              ? vendors.timezone
              : tz,
          timeFormat: vendors.timeFormat === "24h" ? "24h" : tf,
        },
      },
      updated_at: parsed.updated_at ?? null,
    };
  } catch {
    return defaults;
  }
}

export function writeLocalPreferences(prefs: UserPreferencesPayload): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

export function mergePreferencesPatch(
  current: UserPreferencesPayload,
  patch: UserPreferencesPatch,
): UserPreferencesPayload {
  const nextTimezone =
    patch.timezone && isValidIanaTimeZone(patch.timezone)
      ? patch.timezone
      : current.timezone;
  const nextTimeFormat = patch.time_format ?? current.time_format;
  const nextVendors = {
    ...(current.preferences.vendors ?? {}),
    ...(patch.preferences?.vendors ?? {}),
  };
  if (patch.timezone && !patch.preferences?.vendors?.timezone) {
    nextVendors.timezone = nextTimezone;
  }
  if (patch.time_format && !patch.preferences?.vendors?.timeFormat) {
    nextVendors.timeFormat = nextTimeFormat;
  }
  return {
    timezone: nextTimezone,
    time_format: nextTimeFormat,
    preferences: {
      ...current.preferences,
      ...(patch.preferences ?? {}),
      vendors: nextVendors,
    },
    updated_at: current.updated_at ?? null,
  };
}

export class MundusWebClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: MundusWebClientOptions = {}) {
    this.baseUrl = (options.apiBaseUrl ?? "").replace(/\/+$/, "");
    this.fetchImpl =
      options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  }

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  async getSession(): Promise<MundusAccountSession | null> {
    const res = await this.fetchImpl(
      this.url("/mundus/api/v1/account/session"),
      {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
      },
    );
    if (res.status === 401 || res.status === 403) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`Session check failed (${res.status})`);
    }
    const body = (await res.json()) as Record<string, unknown>;
    if (
      body.authenticated &&
      body.account &&
      typeof body.account === "object"
    ) {
      return body.account as MundusAccountSession;
    }
    if (typeof body.user_id === "string" && typeof body.handle === "string") {
      const linked = Array.isArray(body.linked_providers)
        ? (body.linked_providers as Array<Record<string, unknown>>)
        : [];
      return {
        userId: body.user_id,
        handle: body.handle,
        displayName:
          typeof body.display_name === "string" ? body.display_name : null,
        avatarUrl: typeof body.image === "string" ? body.image : null,
        email: typeof body.email === "string" ? body.email : null,
        provider:
          linked[0] && typeof linked[0].provider === "string"
            ? linked[0].provider
            : null,
      };
    }
    return null;
  }

  async signInWithProvider(
    provider: SocialAuthProvider,
    callbackURL?: string,
  ): Promise<{ url?: string; redirect?: boolean }> {
    const targetCallback =
      callbackURL ??
      (typeof window !== "undefined" ? window.location.href : "/mundus/");
    const res = await this.fetchImpl(
      this.url("/mundus/api/auth/sign-in/social"),
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          provider,
          callbackURL: targetCallback,
        }),
      },
    );
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || `Social sign-in failed (${res.status})`);
    }
    const data = (await res.json()) as { url?: string; redirect?: boolean };
    if (data.url && typeof window !== "undefined") {
      window.location.assign(data.url);
    }
    return data;
  }

  async signOut(): Promise<void> {
    const res = await this.fetchImpl(this.url("/mundus/api/auth/sign-out"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({}),
    });
    if (!res.ok && res.status !== 401) {
      throw new Error(`Sign-out failed (${res.status})`);
    }
  }

  async getPreferences(): Promise<UserPreferencesPayload> {
    const res = await this.fetchImpl(
      this.url("/mundus/api/v1/account/preferences"),
      {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
      },
    );
    if (!res.ok) {
      throw new Error(`Preferences fetch failed (${res.status})`);
    }
    return (await res.json()) as UserPreferencesPayload;
  }

  async updatePreferences(
    patch: UserPreferencesPatch,
  ): Promise<UserPreferencesPayload> {
    const res = await this.fetchImpl(
      this.url("/mundus/api/v1/account/preferences"),
      {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(patch),
      },
    );
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || `Preferences update failed (${res.status})`);
    }
    return (await res.json()) as UserPreferencesPayload;
  }
}
