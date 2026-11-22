import { Hono } from "hono";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import type { AuthContext, Env } from "../types";

export interface UserPreferencesPayload {
  timezone: string;
  time_format: "12h" | "24h";
  preferences: {
    vendors: {
      timezone: string;
      timeFormat: "12h" | "24h";
    };
    [namespace: string]: unknown;
  };
  updated_at: number;
}

export function isValidIanaTimeZone(tz: string): boolean {
  const trimmed = tz.trim();
  if (!trimmed) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

const TimeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine(isValidIanaTimeZone, { message: "Invalid IANA timezone identifier" });

const TimeFormatSchema = z.enum(["12h", "24h"]);

const PreferencesPatchSchema = z.object({
  timezone: TimeZoneSchema.optional(),
  time_format: TimeFormatSchema.optional(),
  preferences: z
    .object({
      vendors: z
        .object({
          timezone: TimeZoneSchema.optional(),
          timeFormat: TimeFormatSchema.optional(),
        })
        .optional(),
      desktop: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
});

function buildPreferencesResponse(
  row: {
    timezone?: string | null;
    preferences_json?: string | null;
    updated_at?: number | null;
  } | null,
): UserPreferencesPayload {
  let storedJson: Record<string, any> = {};
  if (row?.preferences_json) {
    try {
      const parsed = JSON.parse(row.preferences_json);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        storedJson = parsed;
      }
    } catch {
      storedJson = {};
    }
  }

  const vendorPrefs =
    storedJson.vendors && typeof storedJson.vendors === "object"
      ? storedJson.vendors
      : {};
  const timezone =
    (typeof vendorPrefs.timezone === "string" &&
      isValidIanaTimeZone(vendorPrefs.timezone) &&
      vendorPrefs.timezone) ||
    (typeof row?.timezone === "string" &&
      isValidIanaTimeZone(row.timezone) &&
      row.timezone) ||
    "UTC";
  const timeFormat: "12h" | "24h" =
    vendorPrefs.timeFormat === "24h" ? "24h" : "12h";

  return {
    timezone,
    time_format: timeFormat,
    preferences: {
      ...storedJson,
      vendors: {
        ...vendorPrefs,
        timezone,
        timeFormat,
      },
    },
    updated_at: typeof row?.updated_at === "number" ? row.updated_at : 0,
  };
}

export function createPreferencesRouter() {
  const router = new Hono<{
    Bindings: Env;
    Variables: { auth: AuthContext };
  }>();

  router.get("/", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    const row = await c.env.DB.prepare(
      "SELECT timezone, preferences_json, updated_at FROM user_preferences WHERE user_id = ?",
    )
      .bind(authCtx.userId)
      .first<{
        timezone: string;
        preferences_json: string;
        updated_at: number;
      }>();

    return c.json(buildPreferencesResponse(row || null));
  });

  router.patch("/", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON payload" }, 400);
    }

    const parsed = PreferencesPatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid preferences payload",
        },
        400,
      );
    }

    const existingRow = await c.env.DB.prepare(
      "SELECT timezone, preferences_json, updated_at FROM user_preferences WHERE user_id = ?",
    )
      .bind(authCtx.userId)
      .first<{
        timezone: string;
        preferences_json: string;
        updated_at: number;
      }>();

    const current = buildPreferencesResponse(existingRow || null);
    const patch = parsed.data;

    const nextTimezone =
      patch.preferences?.vendors?.timezone ||
      patch.timezone ||
      current.timezone;
    const nextTimeFormat =
      patch.preferences?.vendors?.timeFormat ||
      patch.time_format ||
      current.time_format;

    const nextPreferencesJsonObj = {
      ...current.preferences,
      ...(patch.preferences?.desktop
        ? {
            desktop: {
              ...(typeof current.preferences.desktop === "object" &&
              current.preferences.desktop
                ? (current.preferences.desktop as Record<string, unknown>)
                : {}),
              ...patch.preferences.desktop,
            },
          }
        : {}),
      vendors: {
        ...current.preferences.vendors,
        timezone: nextTimezone,
        timeFormat: nextTimeFormat,
      },
    };

    const now = Date.now();
    await c.env.DB.prepare(
      `INSERT INTO user_preferences (user_id, timezone, preferences_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         timezone = excluded.timezone,
         preferences_json = excluded.preferences_json,
         updated_at = excluded.updated_at`,
    )
      .bind(
        authCtx.userId,
        nextTimezone,
        JSON.stringify(nextPreferencesJsonObj),
        now,
      )
      .run();

    const result: UserPreferencesPayload = {
      timezone: nextTimezone,
      time_format: nextTimeFormat,
      preferences: nextPreferencesJsonObj,
      updated_at: now,
    };

    if (c.env.NOTIFICATION_HUB) {
      try {
        const doId = c.env.NOTIFICATION_HUB.idFromName(authCtx.userId);
        const hub = c.env.NOTIFICATION_HUB.get(doId);
        await hub.fetch("https://hub/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "preferences:updated",
            payload: result,
          }),
        });
      } catch {
        // Non-fatal if DO notification fails
      }
    }

    return c.json(result);
  });

  return router;
}
