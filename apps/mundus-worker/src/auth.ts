import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { memoryAdapter } from "better-auth/adapters/memory";
import { bearer } from "better-auth/plugins/bearer";
import { deviceAuthorization } from "better-auth/plugins/device-authorization";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./db/schema";
import type { Env } from "./types";

export const AUTH_BASE_PATH = "/mundus/api/auth";
export const GOOGLE_DRIVE_FILE_SCOPE =
  "https://www.googleapis.com/auth/drive.file";
export const MICROSOFT_ONEDRIVE_SCOPE = "Files.ReadWrite";

export function sanitizeEnvSecret(value?: string): string {
  if (!value) return "";
  let trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseScopeList(scope: unknown): string[] {
  if (Array.isArray(scope)) {
    return scope
      .map((s) => (typeof s === "string" ? s.trim() : ""))
      .filter(Boolean);
  }
  if (typeof scope === "string") {
    return scope.trim().split(/\s+/).filter(Boolean);
  }
  return [];
}

function gitlabOAuthHardeningPlugin(
  clientId: string,
  clientSecret: string,
): BetterAuthPlugin {
  return {
    id: "mundus-gitlab-oauth-hardening",
    init(ctx) {
      if (!clientId || !ctx.socialProviders) return;
      const provider = ctx.socialProviders.find((p) => p.id === "gitlab");
      if (!provider) return;

      const originalGetUserInfo = provider.getUserInfo.bind(provider);

      provider.validateAuthorizationCode = async ({
        code,
        redirectURI,
        codeVerifier,
      }) => {
        const sendExchange = async (includeSecret: boolean) => {
          const body = new URLSearchParams();
          body.set("grant_type", "authorization_code");
          body.set("code", code);
          body.set("redirect_uri", redirectURI);
          body.set("client_id", clientId);
          if (includeSecret && clientSecret) {
            body.set("client_secret", clientSecret);
          }
          if (codeVerifier) {
            body.set("code_verifier", codeVerifier);
          }

          const res = await fetch("https://gitlab.com/oauth/token", {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Accept: "application/json",
              "User-Agent": "Mundus-Account-Worker/1.0",
            },
            body: body.toString(),
          });

          const text = await res.text();
          let data: Record<string, any> = {};
          try {
            data = text ? JSON.parse(text) : {};
          } catch {
            data = { raw_text: text };
          }
          return { res, data };
        };

        let { res, data } = await sendExchange(Boolean(clientSecret));

        // If the GitLab OAuth app was configured without "Confidential" enabled,
        // retry using public PKCE (client_id + code_verifier without client_secret).
        if (
          !res.ok &&
          res.status === 401 &&
          data?.error === "invalid_client" &&
          codeVerifier
        ) {
          console.warn(
            "[gitlab-oauth] confidential exchange returned invalid_client; retrying as public PKCE",
          );
          ({ res, data } = await sendExchange(false));
        }

        if (!res.ok || !data?.access_token) {
          console.error("[gitlab-oauth] token exchange failed", {
            status: res.status,
            error: data?.error,
            description: data?.error_description,
            redirectURI,
          });
          throw new Error(
            data?.error_description ||
              data?.error ||
              `GitLab token exchange failed (${res.status})`,
          );
        }

        return {
          tokenType: data.token_type,
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          accessTokenExpiresAt: data.expires_in
            ? new Date(Date.now() + Number(data.expires_in) * 1000)
            : undefined,
          refreshTokenExpiresAt: data.refresh_token_expires_in
            ? new Date(
                Date.now() + Number(data.refresh_token_expires_in) * 1000,
              )
            : undefined,
          scopes: parseScopeList(data.scope),
          idToken: data.id_token,
          raw: data,
        };
      };

      provider.getUserInfo = async (token) => {
        if (!token?.accessToken) {
          return originalGetUserInfo(token);
        }
        const res = await fetch("https://gitlab.com/api/v4/user", {
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            Accept: "application/json",
            "User-Agent": "Mundus-Account-Worker/1.0",
          },
        });
        if (!res.ok) {
          console.error("[gitlab-oauth] getUserInfo failed", {
            status: res.status,
          });
          return originalGetUserInfo(token);
        }
        const profile: Record<string, any> = await res.json();
        if (!profile || profile.state !== "active" || profile.locked) {
          return null;
        }
        const email =
          profile.email ||
          profile.commit_email ||
          profile.public_email ||
          (profile.username
            ? `${profile.username}@users.noreply.gitlab.com`
            : undefined);
        return {
          user: {
            name: profile.name || profile.username || "",
            email,
            image: profile.avatar_url,
            emailVerified: Boolean(
              profile.email_verified ?? profile.confirmed_at,
            ),
          },
          data: profile,
        };
      };
    },
  };
}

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

  const googleClientId = sanitizeEnvSecret(env.GOOGLE_CLIENT_ID);
  const googleClientSecret = sanitizeEnvSecret(env.GOOGLE_CLIENT_SECRET);
  const gitlabClientId = sanitizeEnvSecret(env.GITLAB_CLIENT_ID);
  const gitlabClientSecret = sanitizeEnvSecret(env.GITLAB_CLIENT_SECRET);
  const microsoftClientId = sanitizeEnvSecret(env.MICROSOFT_CLIENT_ID);
  const microsoftClientSecret = sanitizeEnvSecret(env.MICROSOFT_CLIENT_SECRET);
  const microsoftTenantId =
    sanitizeEnvSecret(env.MICROSOFT_TENANT_ID) || "common";

  const socialProviders: Record<string, any> = {};
  if (googleClientId && googleClientSecret) {
    socialProviders.google = {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      accessType: "offline",
      prompt: "consent",
      scope: ["openid", "email", "profile", GOOGLE_DRIVE_FILE_SCOPE],
    };
  }
  if (gitlabClientId && gitlabClientSecret) {
    // Strictly least-privilege: read_user only (zero repository write scopes)
    socialProviders.gitlab = {
      clientId: gitlabClientId,
      clientSecret: gitlabClientSecret,
      scope: ["read_user"],
      disableDefaultScope: true,
    };
  }
  if (microsoftClientId && microsoftClientSecret) {
    socialProviders.microsoft = {
      clientId: microsoftClientId,
      clientSecret: microsoftClientSecret,
      tenantId: microsoftTenantId,
      prompt: "consent",
      scope: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "User.Read",
        MICROSOFT_ONEDRIVE_SCOPE,
      ],
    };
  }

  return betterAuth({
    database,
    secret:
      sanitizeEnvSecret(env.BETTER_AUTH_SECRET) ||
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
        trustedProviders: ["google", "gitlab", "microsoft"],
        allowDifferentEmails: true,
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
      ...(gitlabClientId && gitlabClientSecret
        ? [gitlabOAuthHardeningPlugin(gitlabClientId, gitlabClientSecret)]
        : []),
    ],
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
  });
}

export type MundusAuth = ReturnType<typeof createAuth>;
