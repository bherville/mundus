import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { memoryAdapter } from "better-auth/adapters/memory";
import { bearer } from "better-auth/plugins/bearer";
import { deviceAuthorization } from "better-auth/plugins/device-authorization";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./db/schema";
import type { Env } from "./types";

export const AUTH_BASE_PATH = "/mundus/api/auth";

export function createAuth(env: Env) {
  const baseURL = (env.BETTER_AUTH_URL || "https://apps.bherville.com").replace(
    /\/+$/,
    "",
  );

  const database = env.__AUTH_MEMORY_DB
    ? memoryAdapter(env.__AUTH_MEMORY_DB)
    : drizzleAdapter(drizzle(env.DB, { schema }), {
        provider: "sqlite",
        schema,
      });

  const socialProviders: Record<string, any> = {};
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }
  if (env.GITLAB_CLIENT_ID && env.GITLAB_CLIENT_SECRET) {
    // Strictly least-privilege: read_user only (zero repository write scopes)
    socialProviders.gitlab = {
      clientId: env.GITLAB_CLIENT_ID,
      clientSecret: env.GITLAB_CLIENT_SECRET,
      scope: ["read_user"],
      disableDefaultScope: true,
    };
  }

  return betterAuth({
    database,
    secret:
      env.BETTER_AUTH_SECRET ||
      "mundus-dev-fallback-secret-change-in-production-32chars",
    baseURL,
    basePath: AUTH_BASE_PATH,
    trustedOrigins: [
      "https://apps.bherville.com",
      "http://localhost:5173",
      "http://localhost:4173",
      "http://127.0.0.1",
    ],
    user: {
      modelName: "ba_user",
    },
    session: {
      modelName: "ba_session",
    },
    account: {
      modelName: "ba_account",
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "gitlab"],
      },
    },
    verification: {
      modelName: "ba_verification",
    },
    socialProviders,
    plugins: [
      bearer(),
      deviceAuthorization({
        verificationUri: `${baseURL}/mundus/api/v1/account/device`,
        expiresIn: "15m",
        interval: "5s",
        schema: {
          deviceCode: {
            modelName: "ba_device_code",
          },
        },
      }),
    ],
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
  });
}

export type MundusAuth = ReturnType<typeof createAuth>;
