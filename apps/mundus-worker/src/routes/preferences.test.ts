import { describe, it, expect } from "vitest";
import worker from "../index";
import { hashToken } from "../middleware/auth";

function createPrefsMockEnv(tokenHash: string) {
  const users = new Map<string, any>([
    [
      "usr-1",
      {
        id: "usr-1",
        handle: "hero",
        display_name: "Hero",
        email: "hero@tamriel.org",
        email_verified: 1,
        token_hash: tokenHash,
        privacy_mode: "public",
        discoverability_mode: "public",
        sharing_mode: "public",
        auth_user_id: null,
        last_active_at: Date.now(),
        created_at: Date.now(),
        updated_at: Date.now(),
      },
    ],
  ]);

  const preferences = new Map<
    string,
    {
      user_id: string;
      timezone: string;
      preferences_json: string;
      updated_at: number;
    }
  >();

  return {
    DB: {
      prepare(sql: string) {
        let params: any[] = [];
        return {
          bind(...args: any[]) {
            params = args;
            return this;
          },
          async first() {
            if (sql.includes("FROM users WHERE token_hash =")) {
              for (const u of users.values()) {
                if (u.token_hash === params[0]) return u;
              }
              return null;
            }
            if (sql.includes("FROM user_preferences WHERE user_id =")) {
              return preferences.get(params[0]) || null;
            }
            return null;
          },
          async run() {
            if (sql.includes("INSERT INTO user_preferences")) {
              const [userId, timezone, preferencesJson, updatedAt] = params;
              preferences.set(userId, {
                user_id: userId,
                timezone,
                preferences_json: preferencesJson,
                updated_at: updatedAt,
              });
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          },
          async all() {
            return { results: [] };
          },
        };
      },
    },
  } as any;
}

describe("Account Preferences Routes", () => {
  it("rejects unauthenticated GET and PATCH requests", async () => {
    const tokenHash = await hashToken("tok-1");
    const env = createPrefsMockEnv(tokenHash);

    const getRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/preferences",
      ),
      env,
    );
    expect(getRes.status).toBe(401);

    const patchRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/preferences",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ timezone: "America/Chicago" }),
        },
      ),
      env,
    );
    expect(patchRes.status).toBe(401);
  });

  it("returns default UTC preferences, persists valid IANA timezone updates, and rejects invalid timezones", async () => {
    const token = "tok-valid-user";
    const tokenHash = await hashToken(token);
    const env = createPrefsMockEnv(tokenHash);

    // Default GET
    const defaultRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/preferences",
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      ),
      env,
    );
    expect(defaultRes.status).toBe(200);
    const defaultJson = (await defaultRes.json()) as any;
    expect(defaultJson.timezone).toBe("UTC");
    expect(defaultJson.time_format).toBe("12h");
    expect(defaultJson.preferences.vendors.timezone).toBe("UTC");

    // Invalid timezone PATCH
    const badRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/preferences",
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ timezone: "Tamriel/Cyrodiil" }),
        },
      ),
      env,
    );
    expect(badRes.status).toBe(400);

    // Valid PATCH
    const patchRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/preferences",
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            preferences: {
              vendors: { timezone: "America/Chicago", timeFormat: "24h" },
            },
          }),
        },
      ),
      env,
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as any;
    expect(patched.timezone).toBe("America/Chicago");
    expect(patched.time_format).toBe("24h");
    expect(patched.preferences.vendors.timezone).toBe("America/Chicago");
    expect(patched.preferences.vendors.timeFormat).toBe("24h");

    // Subsequent GET returns persisted timezone
    const afterRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/preferences",
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      ),
      env,
    );
    const afterJson = (await afterRes.json()) as any;
    expect(afterJson.timezone).toBe("America/Chicago");
    expect(afterJson.time_format).toBe("24h");
  });
});
