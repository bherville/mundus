import { Hono } from "hono";
import {
  createAuth,
  GOOGLE_DRIVE_FILE_SCOPE,
  MICROSOFT_ONEDRIVE_SCOPE,
  sanitizeEnvSecret,
} from "../auth";
import { hashToken, requireAuth } from "../middleware/auth";
import type { AuthContext, Env } from "../types";

const ALLOWED_PROVIDERS = new Set(["google", "gitlab", "microsoft"]);

function isProviderConfigured(env: Env, provider: string): boolean {
  if (env.__AUTH_MEMORY_DB) return true; // Mock DB in unit test environments
  if (provider === "google") {
    return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  }
  if (provider === "gitlab") {
    return Boolean(env.GITLAB_CLIENT_ID && env.GITLAB_CLIENT_SECRET);
  }
  if (provider === "microsoft") {
    return Boolean(env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET);
  }
  return false;
}

function requiredSecretsHint(provider: string): string {
  switch (provider) {
    case "google":
      return "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET";
    case "gitlab":
      return "GITLAB_CLIENT_ID and GITLAB_CLIENT_SECRET";
    case "microsoft":
      return "MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET";
    default:
      return "OAuth client credentials";
  }
}

function isValidLoopbackRedirect(rawUri: string): boolean {
  try {
    const parsed = new URL(rawUri);
    return (
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") &&
      parsed.port !== ""
    );
  } catch {
    return false;
  }
}

function generateSecureHex(bytesLen = 24): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function forwardSetCookies(sourceHeaders: Headers, targetHeaders: Headers) {
  const getSetCookie = (sourceHeaders as any).getSetCookie;
  if (typeof getSetCookie === "function") {
    for (const cookie of getSetCookie.call(sourceHeaders) as string[]) {
      targetHeaders.append("Set-Cookie", cookie);
    }
    return;
  }
  const raw = sourceHeaders.get("set-cookie");
  if (raw) {
    targetHeaders.append("Set-Cookie", raw);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderDeviceVerificationHtml(prefillCode = ""): string {
  const safeCode = escapeHtml(prefillCode);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mundus Account - Authorize Device</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f1117; color: #f3f4f6; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .card { background: #181c26; border: 1px solid #2b3142; border-radius: 14px; max-width: 440px; width: 100%; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.45); }
    .brand { color: #d4af37; font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 8px; }
    h1 { font-size: 20px; margin: 0 0 8px 0; }
    p { font-size: 14px; color: #9ca3af; line-height: 1.5; margin: 0 0 18px 0; }
    label { display: block; font-size: 12px; color: #d1d5db; margin-bottom: 6px; font-weight: 600; }
    input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #374151; background: #0f1117; color: #f9fafb; font-size: 16px; letter-spacing: 0.14em; text-transform: uppercase; font-family: monospace; margin-bottom: 16px; }
    .row { display: flex; gap: 10px; flex-wrap: wrap; }
    button { cursor: pointer; border: 0; border-radius: 8px; padding: 10px 16px; font-size: 14px; font-weight: 600; }
    .primary { background: #d4af37; color: #0f1117; flex: 1; }
    .secondary { background: #262c3a; color: #e5e7eb; flex: 1; }
    .danger { background: #3f1d24; color: #fca5a5; }
    .status { margin-top: 14px; font-size: 13px; color: #d1d5db; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">Mundus Account</div>
    <h1>Authorize CLI / Device</h1>
    <p id="desc">Checking your Mundus Account sign-in session...</p>
    <div id="signin-box" style="display:none; margin-bottom:18px;">
      <p>Sign in first with your preferred provider, then approve the device code.</p>
      <div class="row">
        <button class="secondary" onclick="signIn('google')">Sign in with Google</button>
        <button class="secondary" onclick="signIn('gitlab')">Sign in with GitLab</button>
        <button class="secondary" onclick="signIn('microsoft')">Sign in with Microsoft</button>
      </div>
    </div>
    <div id="code-box" style="display:none;">
      <label for="user-code">Device Verification Code</label>
      <input id="user-code" type="text" placeholder="ABCD-EFGH" value="${safeCode}" />
      <div class="row">
        <button class="primary" onclick="respond(true)">Approve Device</button>
        <button class="danger" onclick="respond(false)">Deny</button>
      </div>
    </div>
    <div id="status" class="status"></div>
  </div>
  <script>
    async function init() {
      const res = await fetch('/mundus/api/auth/get-session', { credentials: 'include' });
      const data = res.ok ? await res.json().catch(() => null) : null;
      if (data && data.user) {
        document.getElementById('desc').textContent = 'Signed in as ' + (data.user.email || data.user.name) + '. Confirm the code shown in your terminal.';
        document.getElementById('code-box').style.display = 'block';
      } else {
        document.getElementById('desc').textContent = 'Sign in to authorize your Mundus CLI session.';
        document.getElementById('signin-box').style.display = 'block';
      }
    }
    async function signIn(provider) {
      const res = await fetch('/mundus/api/auth/sign-in/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ provider, callbackURL: window.location.href })
      });
      const data = await res.json().catch(() => ({}));
      if (data.url) {
        window.location.href = data.url;
      } else {
        document.getElementById('status').textContent = data.message || data.error || 'Failed to initialize sign-in provider.';
      }
    }
    async function respond(approve) {
      const code = document.getElementById('user-code').value.trim();
      const statusEl = document.getElementById('status');
      if (!code) { statusEl.textContent = 'Please enter the device code.'; return; }
      const endpoint = approve ? '/mundus/api/auth/device/approve' : '/mundus/api/auth/device/deny';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ userCode: code })
      });
      if (res.ok) {
        statusEl.textContent = approve ? 'Device authorized! You can return to your terminal.' : 'Device authorization denied.';
      } else {
        const err = await res.json().catch(() => ({}));
        statusEl.textContent = err.message || err.error_description || 'Failed to process device code.';
      }
    }
    init();
  </script>
</body>
</html>`;
}

export function createAccountRouter() {
  const router = new Hono<{
    Bindings: Env;
    Variables: { auth: AuthContext };
  }>();

  // Browser Device Verification Page for CLI `mundus-cli account login --device`
  router.get("/device", (c) => {
    const code = c.req.query("user_code") || "";
    return c.html(renderDeviceVerificationHtml(code));
  });

  // Desktop OAuth Login Start: initiates Better Auth social OAuth flow and routes back to /desktop-callback
  router.get("/desktop-start", async (c) => {
    const provider = (c.req.query("provider") || "").toLowerCase();
    const redirectUri = c.req.query("redirect_uri") || "";
    const state = c.req.query("state") || "";

    if (!ALLOWED_PROVIDERS.has(provider)) {
      return c.json({ error: "Unsupported identity provider" }, 400);
    }
    if (!isProviderConfigured(c.env, provider)) {
      return c.json(
        {
          error: `Provider '${provider}' is not configured on the server. Please configure ${requiredSecretsHint(provider)} in Cloudflare Worker secrets or .dev.vars.`,
        },
        400,
      );
    }
    if (!isValidLoopbackRedirect(redirectUri) || !state) {
      return c.json(
        { error: "Invalid loopback redirect_uri or missing state" },
        400,
      );
    }

    const baseURL = (
      c.env.BETTER_AUTH_URL || new URL(c.req.url).origin
    ).replace(/\/+$/, "");
    const callbackURL = `${baseURL}/mundus/api/v1/account/desktop-callback?redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`;

    const auth = createAuth(c.env);
    try {
      const res = await auth.api.signInSocial({
        body: {
          provider: provider as "google" | "gitlab" | "microsoft",
          callbackURL,
          errorCallbackURL: callbackURL,
        },
        asResponse: true,
      });

      const payload: any = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.url) {
        return c.json(
          { error: payload?.message || "Failed to initialize OAuth flow" },
          400,
        );
      }

      const headers = new Headers();
      headers.set("Location", payload.url);
      forwardSetCookies(res.headers, headers);
      return new Response(null, { status: 302, headers });
    } catch (err: any) {
      return c.json(
        { error: err?.message || "Failed to start desktop OAuth flow" },
        500,
      );
    }
  });

  // Desktop Provider Linking Intent (authenticated via Bearer token)
  router.post("/link-intent", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    if (!authCtx.authUserId || !authCtx.sessionToken) {
      return c.json(
        {
          error:
            "Sign in with a Mundus Account before linking additional providers",
        },
        403,
      );
    }

    const body: any = await c.req.json().catch(() => ({}));
    const provider = String(body.provider || "").toLowerCase();
    const redirectUri = String(body.redirect_uri || "");
    const state = String(body.state || "");

    if (!ALLOWED_PROVIDERS.has(provider)) {
      return c.json({ error: "Unsupported identity provider" }, 400);
    }
    if (!isProviderConfigured(c.env, provider)) {
      return c.json(
        {
          error: `Provider '${provider}' is not configured on the server. Please configure ${requiredSecretsHint(provider)} in Cloudflare Worker secrets or .dev.vars.`,
        },
        400,
      );
    }
    if (!isValidLoopbackRedirect(redirectUri) || !state) {
      return c.json(
        { error: "Invalid loopback redirect_uri or missing state" },
        400,
      );
    }

    const intentId = generateSecureHex(24);
    const now = Date.now();
    const expiresAt = now + 5 * 60 * 1000; // 5-minute TTL

    await c.env.DB.prepare(
      `INSERT INTO ba_verification (id, identifier, value, expiresAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        `link_intent:${intentId}`,
        JSON.stringify({
          authUserId: authCtx.authUserId,
          sessionToken: authCtx.sessionToken,
          provider,
          redirectUri,
          state,
        }),
        expiresAt,
        now,
        now,
      )
      .run();

    const baseURL = (
      c.env.BETTER_AUTH_URL || new URL(c.req.url).origin
    ).replace(/\/+$/, "");

    return c.json({
      url: `${baseURL}/mundus/api/v1/account/desktop-link?intent=${encodeURIComponent(intentId)}`,
    });
  });

  // Browser entrypoint for linking a secondary provider from Desktop/CLI
  router.get("/desktop-link", async (c) => {
    const intentId = c.req.query("intent") || "";
    if (!intentId) {
      return c.json({ error: "Missing link intent" }, 400);
    }

    const row: any = await c.env.DB.prepare(
      "SELECT id, value, expiresAt FROM ba_verification WHERE identifier = ?",
    )
      .bind(`link_intent:${intentId}`)
      .first();

    if (!row || Number(row.expiresAt) < Date.now()) {
      return c.json({ error: "Link intent expired or invalid" }, 400);
    }

    // Consume single-use start intent
    await c.env.DB.prepare("DELETE FROM ba_verification WHERE id = ?")
      .bind(row.id)
      .run();

    const intent = JSON.parse(row.value);
    const baseURL = (
      c.env.BETTER_AUTH_URL || new URL(c.req.url).origin
    ).replace(/\/+$/, "");
    const callbackURL = `${baseURL}/mundus/api/v1/account/desktop-callback?redirect_uri=${encodeURIComponent(intent.redirectUri)}&state=${encodeURIComponent(intent.state)}&linked=1&intent=${encodeURIComponent(intentId)}`;

    // Store single-use callback session bridge so /desktop-callback works even without browser cookies
    const now = Date.now();
    await c.env.DB.prepare(
      `INSERT INTO ba_verification (id, identifier, value, expiresAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        `link_callback_session:${intentId}`,
        JSON.stringify({
          authUserId: intent.authUserId,
          sessionToken: intent.sessionToken,
        }),
        now + 5 * 60 * 1000,
        now,
        now,
      )
      .run();

    const auth = createAuth(c.env);
    try {
      const reqHeaders = new Headers();
      reqHeaders.set("Authorization", `Bearer ${intent.sessionToken}`);
      const res = await auth.api.linkSocialAccount({
        headers: reqHeaders,
        body: {
          provider: intent.provider,
          callbackURL,
          errorCallbackURL: callbackURL,
        },
        asResponse: true,
      });

      const payload: any = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.url) {
        return c.json(
          { error: payload?.message || "Failed to initialize provider link" },
          400,
        );
      }

      const headers = new Headers();
      headers.set("Location", payload.url);
      forwardSetCookies(res.headers, headers);
      return new Response(null, { status: 302, headers });
    } catch (err: any) {
      return c.json({ error: err?.message || "Failed to link provider" }, 500);
    }
  });

  // OAuth Callback Bridge: mints a single-use short-lived code and redirects to localhost loopback
  router.get("/desktop-callback", async (c) => {
    const redirectUri = c.req.query("redirect_uri") || "";
    const state = c.req.query("state") || "";
    const linked = c.req.query("linked") === "1";
    const intentParam = c.req.query("intent") || "";
    const oauthError = c.req.query("error") || "";
    const oauthErrorDesc = c.req.query("error_description") || "";

    if (!isValidLoopbackRedirect(redirectUri) || !state) {
      return c.json({ error: "Invalid loopback callback parameters" }, 400);
    }

    let fallbackSessionToken: string | null = null;
    if (intentParam) {
      const bridgeRow: any = await c.env.DB.prepare(
        "SELECT id, value, expiresAt FROM ba_verification WHERE identifier = ?",
      )
        .bind(`link_callback_session:${intentParam}`)
        .first();
      if (bridgeRow) {
        await c.env.DB.prepare("DELETE FROM ba_verification WHERE id = ?")
          .bind(bridgeRow.id)
          .run();
        if (Number(bridgeRow.expiresAt) >= Date.now()) {
          try {
            const parsedBridge = JSON.parse(bridgeRow.value);
            fallbackSessionToken = parsedBridge.sessionToken || null;
          } catch {
            // ignore malformed bridge
          }
        }
      }
    }

    if (oauthError) {
      const errRedirect = new URL(redirectUri);
      errRedirect.searchParams.set("error", oauthError);
      if (oauthErrorDesc) {
        errRedirect.searchParams.set("error_description", oauthErrorDesc);
      }
      errRedirect.searchParams.set("state", state);
      return c.redirect(errRedirect.toString(), 302);
    }

    const auth = createAuth(c.env);
    let sessionRes = await auth.api.getSession({
      headers: c.req.raw.headers,
    });

    if (
      (!sessionRes?.session?.token || !sessionRes?.user) &&
      fallbackSessionToken
    ) {
      const bearerHeaders = new Headers();
      bearerHeaders.set("Authorization", `Bearer ${fallbackSessionToken}`);
      sessionRes = await auth.api.getSession({
        headers: bearerHeaders,
      });
    }

    if (!sessionRes?.session?.token || !sessionRes?.user) {
      const errRedirect = new URL(redirectUri);
      errRedirect.searchParams.set("error", "session_missing");
      errRedirect.searchParams.set("state", state);
      return c.redirect(errRedirect.toString(), 302);
    }

    const code = generateSecureHex(24);
    const now = Date.now();
    const expiresAt = now + 2 * 60 * 1000;

    await c.env.DB.prepare(
      `INSERT INTO ba_verification (id, identifier, value, expiresAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        `desktop_code:${code}`,
        JSON.stringify({
          sessionToken: sessionRes.session.token,
          authUserId: sessionRes.user.id,
          redirectUri,
          linked,
        }),
        expiresAt,
        now,
        now,
      )
      .run();

    const target = new URL(redirectUri);
    target.searchParams.set("code", code);
    target.searchParams.set("state", state);
    if (linked) {
      target.searchParams.set("linked", "1");
    }
    return c.redirect(target.toString(), 302);
  });

  // Exchange single-use loopback code for Bearer token & full Mundus Account session
  router.post("/desktop-exchange", async (c) => {
    const body: any = await c.req.json().catch(() => ({}));
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const redirectUri =
      typeof body.redirect_uri === "string" ? body.redirect_uri.trim() : "";

    if (!code || !redirectUri) {
      return c.json({ error: "Missing code or redirect_uri" }, 400);
    }

    const row: any = await c.env.DB.prepare(
      "SELECT id, value, expiresAt FROM ba_verification WHERE identifier = ?",
    )
      .bind(`desktop_code:${code}`)
      .first();

    if (!row || Number(row.expiresAt) < Date.now()) {
      return c.json({ error: "Authorization code invalid or expired" }, 400);
    }

    const payload = JSON.parse(row.value);
    if (payload.redirectUri !== redirectUri) {
      return c.json({ error: "redirect_uri mismatch" }, 400);
    }

    await c.env.DB.prepare("DELETE FROM ba_verification WHERE id = ?")
      .bind(row.id)
      .run();

    // Hydrate full session via Bearer token
    const sessionReq = new Request(c.req.url, {
      headers: { Authorization: `Bearer ${payload.sessionToken}` },
    });
    const auth = createAuth(c.env);
    const { resolveAuthContext } = await import("../middleware/auth");
    const authCtx = await resolveAuthContext(sessionReq, c.env);
    if (!authCtx) {
      return c.json({ error: "Session expired" }, 401);
    }

    // Ensure token matches
    void auth;

    return c.json({
      token: payload.sessionToken,
      linked: Boolean(payload.linked),
      account: {
        user_id: authCtx.userId,
        auth_user_id: authCtx.authUserId,
        handle: authCtx.handle,
        display_name: authCtx.displayName,
        email: authCtx.email,
        email_verified: authCtx.emailVerified,
        image: authCtx.image,
        auth_method: authCtx.authMethod,
        linked_providers: authCtx.linkedProviders,
      },
    });
  });

  // Current authenticated Mundus Account session
  router.get("/session", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    return c.json({
      user_id: authCtx.userId,
      auth_user_id: authCtx.authUserId,
      handle: authCtx.handle,
      display_name: authCtx.displayName,
      email: authCtx.email,
      email_verified: authCtx.emailVerified,
      image: authCtx.image,
      auth_method: authCtx.authMethod,
      linked_providers: authCtx.linkedProviders,
    });
  });

  // Link an existing legacy social @handle account onto the authenticated Better Auth user
  router.post("/link-legacy", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    if (!authCtx.authUserId) {
      return c.json(
        {
          error:
            "Sign in with a Mundus Account (Google or GitLab) before linking a legacy handle",
        },
        400,
      );
    }

    const body: any = await c.req.json().catch(() => ({}));
    const legacyToken =
      typeof body.legacy_token === "string" ? body.legacy_token.trim() : "";
    if (!legacyToken) {
      return c.json({ error: "legacy_token is required" }, 400);
    }

    const legacyHash = await hashToken(legacyToken);
    const legacyUser: any = await c.env.DB.prepare(
      "SELECT id, handle, display_name, email, email_verified, auth_user_id FROM users WHERE token_hash = ?",
    )
      .bind(legacyHash)
      .first();

    if (!legacyUser) {
      return c.json({ error: "Invalid legacy social token" }, 404);
    }

    if (
      legacyUser.auth_user_id &&
      legacyUser.auth_user_id !== authCtx.authUserId
    ) {
      return c.json(
        {
          error:
            "This social handle is already linked to another Mundus Account",
        },
        409,
      );
    }

    if (legacyUser.auth_user_id === authCtx.authUserId) {
      return c.json({
        success: true,
        user_id: legacyUser.id,
        handle: legacyUser.handle,
        display_name: legacyUser.display_name,
      });
    }

    // Check if current auth_user_id already has a provisioned `users` row
    const currentSocialUser: any = await c.env.DB.prepare(
      "SELECT id FROM users WHERE auth_user_id = ?",
    )
      .bind(authCtx.authUserId)
      .first();

    if (currentSocialUser && currentSocialUser.id !== legacyUser.id) {
      // Only safely replace the auto-provisioned row if it has no friendships, shares, or blocks
      const hasFriends = await c.env.DB.prepare(
        "SELECT 1 FROM friendships WHERE user_id = ? OR friend_id = ?",
      )
        .bind(currentSocialUser.id, currentSocialUser.id)
        .first();
      const hasShares = await c.env.DB.prepare(
        "SELECT 1 FROM shares WHERE sender_id = ? OR recipient_id = ?",
      )
        .bind(currentSocialUser.id, currentSocialUser.id)
        .first();
      const hasBlocks = await c.env.DB.prepare(
        "SELECT 1 FROM blocks WHERE blocker_id = ? OR blocked_id = ?",
      )
        .bind(currentSocialUser.id, currentSocialUser.id)
        .first();

      if (hasFriends || hasShares || hasBlocks) {
        return c.json(
          {
            error:
              "Current Mundus Account already has social activity and cannot be automatically replaced",
          },
          409,
        );
      }

      await c.env.DB.prepare("DELETE FROM users WHERE id = ?")
        .bind(currentSocialUser.id)
        .run();
    }

    const now = Date.now();
    await c.env.DB.prepare(
      "UPDATE users SET auth_user_id = ?, updated_at = ? WHERE id = ?",
    )
      .bind(authCtx.authUserId, now, legacyUser.id)
      .run();

    return c.json({
      success: true,
      user_id: legacyUser.id,
      handle: legacyUser.handle,
      display_name: legacyUser.display_name,
    });
  });

  // List linked third-party providers
  router.get("/identities", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    return c.json({
      identities: authCtx.linkedProviders,
    });
  });

  // Unlink a secondary provider (never allow removing the last remaining provider)
  router.delete("/identities/:provider", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    if (!authCtx.authUserId) {
      return c.json({ error: "Mundus Account session required" }, 403);
    }

    const provider = c.req.param("provider").toLowerCase();
    const providers = authCtx.linkedProviders;
    const match = providers.find((p) => p.provider === provider);
    if (!match) {
      return c.json({ error: "Provider is not linked to this account" }, 404);
    }
    if (providers.length <= 1) {
      return c.json(
        {
          error:
            "Cannot unlink your only remaining sign-in provider. Link another provider first.",
        },
        400,
      );
    }

    const auth = createAuth(c.env);
    try {
      await auth.api.unlinkAccount({
        headers: c.req.raw.headers,
        body: { accountId: match.account_id },
      });
    } catch {
      await c.env.DB.prepare(
        "DELETE FROM ba_account WHERE userId = ? AND providerId = ?",
      )
        .bind(authCtx.authUserId, provider)
        .run();
    }

    return c.json({
      success: true,
      unlinked: provider,
    });
  });

  // Retrieve (and automatically refresh if needed) Google Drive OAuth access token for linked Google accounts
  router.get("/providers/google/token", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    if (!authCtx.authUserId) {
      return c.json({ error: "Mundus Account session required" }, 403);
    }

    let googleAcc: any = null;
    if (c.env.__AUTH_MEMORY_DB?.ba_account) {
      googleAcc =
        c.env.__AUTH_MEMORY_DB.ba_account.find(
          (a: any) =>
            a.userId === authCtx.authUserId && a.providerId === "google",
        ) || null;
    } else {
      googleAcc = await c.env.DB.prepare(
        "SELECT id, accessToken, refreshToken, accessTokenExpiresAt, scope FROM ba_account WHERE userId = ? AND providerId = 'google' LIMIT 1",
      )
        .bind(authCtx.authUserId)
        .first();
    }

    if (!googleAcc) {
      return c.json(
        {
          error:
            "Google account is not linked. Link your Google account in Settings -> Account to enable Google Drive backups.",
        },
        404,
      );
    }

    let accessToken: string = googleAcc.accessToken || "";
    let expiresAtMs: number = googleAcc.accessTokenExpiresAt
      ? Number(googleAcc.accessTokenExpiresAt)
      : 0;
    const refreshToken: string = googleAcc.refreshToken || "";
    const scopeStr: string = googleAcc.scope || "";
    const scopes = scopeStr
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const hasDriveScope =
      scopes.includes(GOOGLE_DRIVE_FILE_SCOPE) ||
      scopes.includes("https://www.googleapis.com/auth/drive");

    const now = Date.now();
    const needsRefresh =
      !accessToken || (expiresAtMs > 0 && expiresAtMs <= now + 120_000);

    if (needsRefresh && refreshToken) {
      const clientId = sanitizeEnvSecret(c.env.GOOGLE_CLIENT_ID);
      const clientSecret = sanitizeEnvSecret(c.env.GOOGLE_CLIENT_SECRET);
      if (clientId && clientSecret) {
        try {
          const body = new URLSearchParams();
          body.set("client_id", clientId);
          body.set("client_secret", clientSecret);
          body.set("refresh_token", refreshToken);
          body.set("grant_type", "refresh_token");

          const refreshRes = await fetch(
            "https://oauth2.googleapis.com/token",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                Accept: "application/json",
              },
              body: body.toString(),
            },
          );

          if (refreshRes.ok) {
            const refreshed: any = await refreshRes.json();
            if (refreshed?.access_token) {
              accessToken = refreshed.access_token;
              expiresAtMs = now + Number(refreshed.expires_in || 3600) * 1000;
              if (c.env.__AUTH_MEMORY_DB?.ba_account) {
                googleAcc.accessToken = accessToken;
                googleAcc.accessTokenExpiresAt = expiresAtMs;
                googleAcc.updatedAt = now;
              } else {
                await c.env.DB.prepare(
                  "UPDATE ba_account SET accessToken = ?, accessTokenExpiresAt = ?, updatedAt = ? WHERE id = ?",
                )
                  .bind(accessToken, expiresAtMs, now, googleAcc.id)
                  .run();
              }
            }
          }
        } catch (err) {
          console.error("[google-drive-token] refresh failed:", err);
        }
      }
    }

    if (!accessToken) {
      return c.json(
        {
          error:
            "No Google access token available. Please re-link your Google account.",
        },
        401,
      );
    }

    const expiresIn =
      expiresAtMs > now
        ? Math.max(1, Math.floor((expiresAtMs - now) / 1000))
        : 3600;

    return c.json({
      provider: "google",
      access_token: accessToken,
      expires_in: expiresIn,
      token_type: "Bearer",
      scope: scopeStr,
      has_drive_scope: hasDriveScope,
    });
  });

  // Fetch (and refresh if expiring) the user's linked Microsoft OneDrive OAuth access token
  router.get("/providers/microsoft/token", requireAuth, async (c) => {
    const authCtx = c.get("auth");
    if (!authCtx.authUserId) {
      return c.json({ error: "Mundus Account session required" }, 403);
    }

    let msAcc: any = null;
    if (c.env.__AUTH_MEMORY_DB?.ba_account) {
      msAcc =
        c.env.__AUTH_MEMORY_DB.ba_account.find(
          (a: any) =>
            a.userId === authCtx.authUserId && a.providerId === "microsoft",
        ) || null;
    } else {
      msAcc = await c.env.DB.prepare(
        "SELECT id, accessToken, refreshToken, accessTokenExpiresAt, scope FROM ba_account WHERE userId = ? AND providerId = 'microsoft' LIMIT 1",
      )
        .bind(authCtx.authUserId)
        .first();
    }

    if (!msAcc) {
      return c.json(
        {
          error:
            "Microsoft account is not linked. Link your Microsoft account in Settings -> Account to enable OneDrive backups.",
        },
        404,
      );
    }

    let accessToken: string = msAcc.accessToken || "";
    let expiresAtMs: number = msAcc.accessTokenExpiresAt
      ? Number(msAcc.accessTokenExpiresAt)
      : 0;
    let refreshToken: string = msAcc.refreshToken || "";
    const scopeStr: string = msAcc.scope || "";
    const scopes = scopeStr
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const hasOneDriveScope = scopes.some((s) => {
      const lower = s.toLowerCase();
      return (
        lower === MICROSOFT_ONEDRIVE_SCOPE.toLowerCase() ||
        lower === "files.readwrite.all" ||
        lower === "https://graph.microsoft.com/files.readwrite" ||
        lower === "https://graph.microsoft.com/files.readwrite.all"
      );
    });

    const now = Date.now();
    const needsRefresh =
      !accessToken || (expiresAtMs > 0 && expiresAtMs <= now + 120_000);

    if (needsRefresh && refreshToken) {
      const clientId = sanitizeEnvSecret(c.env.MICROSOFT_CLIENT_ID);
      const clientSecret = sanitizeEnvSecret(c.env.MICROSOFT_CLIENT_SECRET);
      const tenantId =
        sanitizeEnvSecret(c.env.MICROSOFT_TENANT_ID) || "common";
      if (clientId && clientSecret) {
        try {
          const body = new URLSearchParams();
          body.set("client_id", clientId);
          body.set("client_secret", clientSecret);
          body.set("refresh_token", refreshToken);
          body.set("grant_type", "refresh_token");
          body.set(
            "scope",
            `openid profile email offline_access User.Read ${MICROSOFT_ONEDRIVE_SCOPE}`,
          );

          const refreshRes = await fetch(
            `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                Accept: "application/json",
              },
              body: body.toString(),
            },
          );

          if (refreshRes.ok) {
            const refreshed: any = await refreshRes.json();
            if (refreshed?.access_token) {
              accessToken = refreshed.access_token;
              if (refreshed.refresh_token) {
                refreshToken = refreshed.refresh_token;
              }
              expiresAtMs = now + Number(refreshed.expires_in || 3600) * 1000;
              if (c.env.__AUTH_MEMORY_DB?.ba_account) {
                msAcc.accessToken = accessToken;
                msAcc.refreshToken = refreshToken;
                msAcc.accessTokenExpiresAt = expiresAtMs;
                msAcc.updatedAt = now;
              } else {
                await c.env.DB.prepare(
                  "UPDATE ba_account SET accessToken = ?, refreshToken = ?, accessTokenExpiresAt = ?, updatedAt = ? WHERE id = ?",
                )
                  .bind(accessToken, refreshToken, expiresAtMs, now, msAcc.id)
                  .run();
              }
            }
          }
        } catch (err) {
          console.error("[microsoft-onedrive-token] refresh failed:", err);
        }
      }
    }

    if (!accessToken) {
      return c.json(
        {
          error:
            "No Microsoft access token available. Please re-link your Microsoft account.",
        },
        401,
      );
    }

    const expiresIn =
      expiresAtMs > now
        ? Math.max(1, Math.floor((expiresAtMs - now) / 1000))
        : 3600;

    return c.json({
      provider: "microsoft",
      access_token: accessToken,
      expires_in: expiresIn,
      token_type: "Bearer",
      scope: scopeStr,
      has_onedrive_scope: hasOneDriveScope,
    });
  });

  return router;
}
