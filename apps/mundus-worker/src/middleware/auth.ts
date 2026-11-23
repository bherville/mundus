import type { Context, Next } from "hono";
import {
  createAuth,
  GOOGLE_DRIVE_FILE_SCOPE,
  MICROSOFT_ONEDRIVE_SCOPE,
} from "../auth";
import type { AuthContext, Env, LinkedProviderInfo } from "../types";

export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hash));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sanitizeHandleCandidate(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .replace(/^[._-]+|[._-]+$/g, "");
  if (cleaned.length >= 3) {
    return cleaned.slice(0, 18);
  }
  return "adventurer";
}

function generateRandomSuffix(length = 4): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

async function generatePlaceholderTokenHash(): Promise<string> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const randomStr = Array.from(bytes, (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return hashToken(`auth_managed:${randomStr}`);
}

export async function ensureSocialUserForAuthUser(
  env: Env,
  authUser: {
    id: string;
    name?: string | null;
    email?: string | null;
    emailVerified?: boolean;
  },
): Promise<any> {
  const existing = await env.DB.prepare(
    "SELECT id, handle, display_name, email, email_verified, privacy_mode, discoverability_mode, sharing_mode, last_active_at, created_at, updated_at, auth_user_id FROM users WHERE auth_user_id = ?",
  )
    .bind(authUser.id)
    .first();

  if (existing) {
    return existing;
  }

  // Provision a social `users` row linked to this Better Auth user
  const baseSource =
    (authUser.name && authUser.name.trim()) ||
    (authUser.email && authUser.email.split("@")[0]) ||
    "adventurer";
  const baseHandle = sanitizeHandleCandidate(baseSource);
  const displayName = (authUser.name || baseHandle).trim().slice(0, 64);
  const normalizedEmail = authUser.email
    ? authUser.email.trim().toLowerCase()
    : null;

  // Check if an unlinked legacy row already owns this verified email?
  // Never auto-merge legacy handles silently without token proof; user links explicitly via /link-legacy.
  // If email is already taken on `users`, store null in users.email (Better Auth owns ba_user.email).
  let socialEmail: string | null = normalizedEmail;
  if (socialEmail) {
    const emailConflict = await env.DB.prepare(
      "SELECT id FROM users WHERE email = ?",
    )
      .bind(socialEmail)
      .first();
    if (emailConflict) {
      socialEmail = null;
    }
  }

  let candidateHandle = baseHandle;
  for (let attempt = 0; attempt < 5; attempt++) {
    const taken = await env.DB.prepare("SELECT id FROM users WHERE handle = ?")
      .bind(candidateHandle)
      .first();
    if (!taken) break;
    candidateHandle = `${baseHandle.slice(0, 18)}_${generateRandomSuffix(4)}`;
  }

  const userId = crypto.randomUUID();
  const now = Date.now();
  const placeholderHash = await generatePlaceholderTokenHash();

  await env.DB.prepare(
    `INSERT INTO users (id, handle, display_name, email, email_verified, token_hash, privacy_mode, discoverability_mode, sharing_mode, last_active_at, created_at, updated_at, auth_user_id)
     VALUES (?, ?, ?, ?, ?, ?, 'public', 'public', 'public', ?, ?, ?, ?)`,
  )
    .bind(
      userId,
      candidateHandle,
      displayName,
      socialEmail,
      authUser.emailVerified ? 1 : 0,
      placeholderHash,
      now,
      now,
      now,
      authUser.id,
    )
    .run();

  return {
    id: userId,
    handle: candidateHandle,
    display_name: displayName,
    email: socialEmail,
    email_verified: authUser.emailVerified ? 1 : 0,
    privacy_mode: "public",
    discoverability_mode: "public",
    sharing_mode: "public",
    last_active_at: now,
    created_at: now,
    updated_at: now,
    auth_user_id: authUser.id,
  };
}

function mapProviderInfo(
  provider: string,
  accountId: string,
  scopes: string[],
  createdAt?: unknown,
): LinkedProviderInfo {
  const normalizedProvider = provider.toLowerCase();
  const hasDriveScope =
    normalizedProvider === "google"
      ? scopes.includes(GOOGLE_DRIVE_FILE_SCOPE) ||
        scopes.includes("https://www.googleapis.com/auth/drive")
      : false;
  const hasOneDriveScope =
    normalizedProvider === "microsoft"
      ? scopes.some((s) => {
          const lower = s.toLowerCase();
          return (
            lower === MICROSOFT_ONEDRIVE_SCOPE.toLowerCase() ||
            lower === "files.readwrite.all" ||
            lower === "https://graph.microsoft.com/files.readwrite" ||
            lower === "https://graph.microsoft.com/files.readwrite.all"
          );
        })
      : false;
  return {
    provider: normalizedProvider,
    account_id: accountId,
    scopes,
    linked_at: createdAt
      ? new Date(Number(createdAt) || String(createdAt)).toISOString()
      : new Date().toISOString(),
    ...(normalizedProvider === "google"
      ? { has_drive_scope: hasDriveScope }
      : {}),
    ...(normalizedProvider === "microsoft"
      ? { has_onedrive_scope: hasOneDriveScope }
      : {}),
  };
}

export async function listLinkedProviders(
  env: Env,
  auth: ReturnType<typeof createAuth>,
  requestHeaders: Headers,
  authUserId: string,
): Promise<LinkedProviderInfo[]> {
  try {
    const accounts = await auth.api.listUserAccounts({
      headers: requestHeaders,
    });
    if (Array.isArray(accounts)) {
      return accounts.map((acc: any) => {
        const rawScopes = Array.isArray(acc.scopes)
          ? acc.scopes
          : typeof acc.scope === "string" && acc.scope.trim()
            ? [acc.scope]
            : [];
        const scopes = rawScopes
          .flatMap((entry: unknown) =>
            typeof entry === "string" ? entry.split(/[\s,]+/) : [],
          )
          .map((s: string) => s.trim())
          .filter(Boolean);
        return mapProviderInfo(
          String(acc.providerId || ""),
          String(acc.accountId || ""),
          scopes,
          acc.createdAt,
        );
      });
    }
  } catch {
    // Fallback to direct D1 query if listUserAccounts isn't available in context
  }

  try {
    const rows = await env.DB.prepare(
      "SELECT providerId, accountId, scope, createdAt FROM ba_account WHERE userId = ?",
    )
      .bind(authUserId)
      .all();
    return (rows?.results || []).map((r: any) => {
      const scopes =
        typeof r.scope === "string" && r.scope.trim()
          ? r.scope.split(/[\s,]+/).filter(Boolean)
          : [];
      return mapProviderInfo(
        String(r.providerId || ""),
        String(r.accountId || ""),
        scopes,
        r.createdAt,
      );
    });
  } catch {
    return [];
  }
}

export async function resolveAuthContext(
  request: Request,
  env: Env,
): Promise<AuthContext | null> {
  // 1. Try Better Auth (cookie session or Authorization: Bearer <session_token> via bearer() plugin)
  const supportsBetterAuthDb =
    Boolean(env.__AUTH_MEMORY_DB) ||
    typeof env.DB?.prepare?.("SELECT 1")?.raw === "function";

  if (supportsBetterAuthDb) {
    try {
      const auth = createAuth(env);
      const sessionRes = await auth.api.getSession({
        headers: request.headers,
      });
      if (sessionRes?.user && sessionRes?.session) {
        const socialUser = await ensureSocialUserForAuthUser(
          env,
          sessionRes.user,
        );
        const linkedProviders = await listLinkedProviders(
          env,
          auth,
          request.headers,
          sessionRes.user.id,
        );
        return {
          userId: socialUser.id,
          authUserId: sessionRes.user.id,
          handle: socialUser.handle,
          displayName: socialUser.display_name,
          email: sessionRes.user.email || socialUser.email || null,
          emailVerified: Boolean(
            sessionRes.user.emailVerified ?? socialUser.email_verified,
          ),
          image: sessionRes.user.image || null,
          privacyMode: socialUser.privacy_mode || "public",
          discoverabilityMode:
            socialUser.discoverability_mode ||
            socialUser.privacy_mode ||
            "public",
          sharingMode:
            socialUser.sharing_mode || socialUser.privacy_mode || "public",
          authMethod: "better_auth",
          sessionToken: sessionRes.session.token,
          linkedProviders,
        };
      }
    } catch {
      // Fall through to legacy bearer token check
    }
  }

  // 2. Fallback: Legacy SHA-256 `token_hash` bearer token on `users`
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return null;
  }

  const tokenHash = await hashToken(token);
  let currentUser: any = await env.DB.prepare(
    "SELECT id, handle, display_name, email, email_verified, privacy_mode, discoverability_mode, sharing_mode, last_active_at, created_at, updated_at, auth_user_id FROM users WHERE token_hash = ?",
  )
    .bind(tokenHash)
    .first();

  if (!currentUser) {
    try {
      currentUser = await env.DB.prepare(
        "SELECT u.id, u.handle, u.display_name, u.email, u.email_verified, u.privacy_mode, u.discoverability_mode, u.sharing_mode, u.last_active_at, u.created_at, u.updated_at, u.auth_user_id FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? LIMIT 1",
      )
        .bind(tokenHash)
        .first();
      if (currentUser) {
        await env.DB.prepare(
          "UPDATE user_sessions SET last_active_at = ? WHERE token_hash = ?",
        )
          .bind(Date.now(), tokenHash)
          .run()
          .catch(() => {});
      }
    } catch {
      // user_sessions table may not exist in minimal legacy DB fixtures
    }
  }

  if (!currentUser) {
    return null;
  }

  return {
    userId: currentUser.id,
    authUserId: currentUser.auth_user_id || null,
    handle: currentUser.handle,
    displayName: currentUser.display_name,
    email: currentUser.email || null,
    emailVerified: Boolean(currentUser.email_verified),
    image: null,
    privacyMode: currentUser.privacy_mode || "public",
    discoverabilityMode:
      currentUser.discoverability_mode || currentUser.privacy_mode || "public",
    sharingMode:
      currentUser.sharing_mode || currentUser.privacy_mode || "public",
    authMethod: "legacy_token",
    linkedProviders: [],
  };
}

export async function requireAuth(
  c: Context<{ Bindings: Env; Variables: { auth: AuthContext } }>,
  next: Next,
) {
  const authCtx = await resolveAuthContext(c.req.raw, c.env);
  if (!authCtx) {
    return c.json({ error: "Unauthorized: Authentication required" }, 401);
  }
  c.set("auth", authCtx);
  await next();
}

export async function optionalAuth(
  c: Context<{ Bindings: Env; Variables: { auth: AuthContext | null } }>,
  next: Next,
) {
  const authCtx = await resolveAuthContext(c.req.raw, c.env);
  c.set("auth", authCtx);
  await next();
}
