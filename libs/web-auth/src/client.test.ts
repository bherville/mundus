import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MundusWebClient,
  detectBrowserTimeZone,
  isValidIanaTimeZone,
  mergePreferencesPatch,
  readLocalPreferences,
  writeLocalPreferences,
} from "./client";

describe("@mundus/web-auth client", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      location: { href: "https://apps.bherville.com/mundus/vendors/" },
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
  });

  it("validates IANA timezones and detects browser timezone", () => {
    expect(isValidIanaTimeZone("America/Chicago")).toBe(true);
    expect(isValidIanaTimeZone("UTC")).toBe(true);
    expect(isValidIanaTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidIanaTimeZone("")).toBe(false);
    expect(isValidIanaTimeZone(detectBrowserTimeZone())).toBe(true);
  });

  it("reads, merges, and persists local preferences fallback", () => {
    const initial = readLocalPreferences();
    const updated = mergePreferencesPatch(initial, {
      timezone: "Europe/Berlin",
      time_format: "24h",
    });
    writeLocalPreferences(updated);

    const reloaded = readLocalPreferences();
    expect(reloaded.timezone).toBe("Europe/Berlin");
    expect(reloaded.time_format).toBe("24h");
    expect(reloaded.preferences.vendors?.timezone).toBe("Europe/Berlin");
    expect(reloaded.preferences.vendors?.timeFormat).toBe("24h");
  });

  it("uses credentials: include on session, preferences, and sign-out calls", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        expect(init?.credentials).toBe("include");
        if (url.endsWith("/mundus/api/v1/account/session")) {
          return new Response(
            JSON.stringify({
              authenticated: true,
              account: { userId: "u1", handle: "vestige" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (
          url.endsWith("/mundus/api/v1/account/preferences") &&
          init?.method === "PATCH"
        ) {
          return new Response(
            JSON.stringify({
              timezone: "America/New_York",
              time_format: "12h",
              preferences: {
                vendors: { timezone: "America/New_York", timeFormat: "12h" },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 200 });
      },
    );

    const client = new MundusWebClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    const session = await client.getSession();
    expect(session?.handle).toBe("vestige");

    const patched = await client.updatePreferences({
      timezone: "America/New_York",
      time_format: "12h",
    });
    expect(patched.timezone).toBe("America/New_York");

    await client.signOut();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("parses flat /mundus/api/v1/account/session payload returned by mundus-worker", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          user_id: "u-flat-1",
          auth_user_id: "ba-1",
          handle: "tamriel_hero",
          display_name: "Tamriel Hero",
          email: "hero@example.com",
          image: "https://example.com/avatar.png",
          linked_providers: [{ provider: "google", account_id: "g-1" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const client = new MundusWebClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    const session = await client.getSession();
    expect(session).toEqual({
      userId: "u-flat-1",
      handle: "tamriel_hero",
      displayName: "Tamriel Hero",
      avatarUrl: "https://example.com/avatar.png",
      email: "hero@example.com",
      provider: "google",
    });
  });
});
