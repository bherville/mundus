import { Hono } from "hono";
import { cors } from "hono/cors";
import { UserNotificationHub } from "./hub";
import { createAuth } from "./auth";
import { resolveAuthContext } from "./middleware/auth";
import { createAccountRouter } from "./routes/account";
import { createPreferencesRouter } from "./routes/preferences";
import { mountLegalRoutes } from "./routes/legal";
import type { Env } from "./types";
import {
  sendTransactionalEmail,
  buildRecoveryEmail,
  buildEmailVerificationEmail,
  buildDormancyWarningEmail,
} from "./email";
import {
  getBaselineVendorRotations,
  getBaselineVendorHistory,
} from "./vendorData";
import {
  syncAllVendors,
  fetchAndCacheItemDetails,
  computeRotationAppearances,
  isBaselineSourceEnabled,
} from "./scraper";
import { handleVendorAdminRequest, isPurgeHoldActive } from "./adminVendors";
import {
  isGitHubFeedbackConfigured,
  resolveGitHubFeedbackToken,
} from "./githubAppAuth";

export { UserNotificationHub };

const honoApp = new Hono<{ Bindings: Env }>();

honoApp.use(
  "*",
  cors({
    origin: (origin) => {
      if (
        origin === "https://apps.bherville.com" ||
        origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:")
      ) {
        return origin;
      }
      return "https://apps.bherville.com";
    },
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "X-Mundus-Client",
      "X-Admin-Token",
    ],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
    maxAge: 86400,
  }),
);

// Better Auth endpoints (/mundus/api/auth/* and /api/auth/* alias)
honoApp.all("/mundus/api/auth/*", (c) => {
  return createAuth(c.env).handler(c.req.raw);
});
honoApp.all("/api/auth/*", (c) => {
  const url = new URL(c.req.url);
  url.pathname = url.pathname.replace(/^\/api\/auth/, "/mundus/api/auth");
  const rewritten = new Request(url.toString(), c.req.raw);
  return createAuth(c.env).handler(rewritten);
});

// Modular Account & Cloud Feature routers
const accountRouter = createAccountRouter();
const preferencesRouter = createPreferencesRouter();
honoApp.route("/mundus/api/v1/account/preferences", preferencesRouter);
honoApp.route("/api/v1/account/preferences", preferencesRouter);
honoApp.route("/mundus/api/v1/account", accountRouter);
honoApp.route("/api/v1/account", accountRouter);
mountLegalRoutes(honoApp);

// In-memory sliding window rate limiter with bounded capacity and TTL sweep
const MAX_RATE_LIMIT_ENTRIES = 1000;
const rateLimits = new Map<string, { start: number; count: number }>();

function checkRateLimit(
  key: string,
  limit: number,
  windowSec: number,
): boolean {
  const now = Date.now();

  // Bounded map protection: sweep expired keys when size exceeds threshold
  if (rateLimits.size > MAX_RATE_LIMIT_ENTRIES) {
    for (const [k, v] of rateLimits.entries()) {
      if (now - v.start > windowSec * 1000) {
        rateLimits.delete(k);
      }
    }
    // If still over cap after sweeping, evict oldest entries
    if (rateLimits.size > MAX_RATE_LIMIT_ENTRIES) {
      const keysToEvict = Array.from(rateLimits.keys()).slice(
        0,
        rateLimits.size - MAX_RATE_LIMIT_ENTRIES,
      );
      for (const k of keysToEvict) {
        rateLimits.delete(k);
      }
    }
  }

  const entry = rateLimits.get(key);
  if (!entry || now - entry.start > windowSec * 1000) {
    rateLimits.set(key, { start: now, count: 1 });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count++;
  return true;
}

async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hash));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(
  data: any,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-Mundus-Client, X-Admin-Token, Cf-Access-Jwt-Assertion",
      "X-Mundus-API-Version": "1",
      "X-Content-Type-Options": "nosniff",
      "Strict-Transport-Security":
        "max-age=31536000; includeSubDomains; preload",
      ...headers,
    },
  });
}

function errorResponse(
  message: string,
  status = 400,
  code?: string,
  headers: Record<string, string> = {},
) {
  const body: Record<string, any> = { error: message };
  if (code) {
    body.code = code;
  }
  return jsonResponse(body, status, headers);
}

function htmlResponse(
  html: string,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "X-Mundus-API-Version": "1",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none';",
      "Strict-Transport-Security":
        "max-age=31536000; includeSubDomains; preload",
      ...headers,
    },
  });
}

function renderVerificationPage(
  title: string,
  message: string,
  isSuccess: boolean,
  showDeepLink = true,
): string {
  const icon = isSuccess
    ? `<div style="width: 56px; height: 56px; margin: 0 auto 20px; border-radius: 50%; background-color: rgba(34, 197, 94, 0.15); display: flex; align-items: center; justify-content: center; border: 1px solid rgba(34, 197, 94, 0.4);">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
       </div>`
    : `<div style="width: 56px; height: 56px; margin: 0 auto 20px; border-radius: 50%; background-color: rgba(239, 68, 68, 0.15); display: flex; align-items: center; justify-content: center; border: 1px solid rgba(239, 68, 68, 0.4);">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
       </div>`;

  const deepLinkBtn = showDeepLink
    ? `<div style="margin-top: 28px;">
        <a href="mundus://email-verified" style="display: inline-block; background-color: #d4af37; color: #090a0f; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 12px; text-decoration: none; box-shadow: 0 0 20px rgba(212, 175, 55, 0.3);">
          Open Mundus Desktop
        </a>
       </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Mundus</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@600;700;800&display=swap" rel="stylesheet">
  <style>
    body {
      margin: 0;
      padding: 40px 16px;
      background-color: #090a0f;
      background-image:
        radial-gradient(circle at 20% 10%, rgba(212, 175, 55, 0.06) 0%, transparent 50%),
        radial-gradient(circle at 80% 90%, rgba(6, 182, 212, 0.05) 0%, transparent 50%);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #f3f4f6;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      box-sizing: border-box;
    }
    .card {
      max-width: 480px;
      width: 100%;
      background: rgba(22, 25, 38, 0.72);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 24px;
      padding: 40px 32px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
    }
    h1 {
      font-family: 'Outfit', sans-serif;
      font-size: 24px;
      font-weight: 700;
      margin: 0 0 12px 0;
      color: #f3f4f6;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #9ca3af;
      margin: 0;
    }
    .logo {
      color: #d4af37;
      font-family: 'Outfit', sans-serif;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-bottom: 24px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">Bherville Apps &bull; Mundus</div>
    ${icon}
    <h1>${title}</h1>
    <p>${message}</p>
    ${deepLinkBtn}
  </div>
</body>
</html>`;
}

function normalizePath(pathname: string): { path: string; version: number } {
  let path = pathname.replace(/^\/+|\/+$/g, "");
  // Support console-nested /mundus/admin/api/... and direct /mundus/api/... / /api/...
  if (path.startsWith("mundus/admin/api/")) {
    path = path.slice("mundus/admin/api/".length);
  } else if (path.startsWith("mundus/api/")) {
    path = path.slice("mundus/api/".length);
  } else if (path.startsWith("api/")) {
    path = path.slice("api/".length);
  }

  // Version prefix handling (e.g. v1/users/me -> path: users/me, version: 1)
  let version = 1;
  const versionMatch = path.match(/^v(\d+)\/(.*)$/);
  if (versionMatch) {
    version = parseInt(versionMatch[1], 10);
    path = versionMatch[2];
  }

  return { path, version };
}

async function timingSafeEqualStr(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const aHash = await crypto.subtle.digest("SHA-256", encoder.encode(a));
  const bHash = await crypto.subtle.digest("SHA-256", encoder.encode(b));
  const aBuf = new Uint8Array(aHash);
  const bBuf = new Uint8Array(bHash);
  if (aBuf.byteLength !== bBuf.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < aBuf.byteLength; i++) {
    diff |= aBuf[i] ^ bBuf[i];
  }
  return diff === 0;
}

// Cryptographically secure numeric code generator (e.g. 6-digit OTP)
function generateSecureCode(digits = 6): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits) - 1;
  const range = max - min + 1;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - (maxUint32 % range);
  const buffer = new Uint32Array(1);

  while (true) {
    crypto.getRandomValues(buffer);
    if (buffer[0] < limit) {
      return String(min + (buffer[0] % range));
    }
  }
}

// In-memory cache for Cloudflare Access JWKS public keys
let cachedJwks: { keys: any[]; expiresAt: number } | null = null;

function base64UrlDecode(str: string): Uint8Array {
  let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) {
    b64 += "=";
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function parseJwtHeader(jwt: string): any {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3) return null;
    let b64 = parts[0].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) {
      b64 += "=";
    }
    return JSON.parse(atob(b64));
  } catch {
    return null;
  }
}

function parseJwtPayload(jwt: string): any {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3) return null;
    let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) {
      b64 += "=";
    }
    const jsonStr = atob(b64);
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

async function verifyCfAccessJwt(
  jwt: string,
  expectedAud?: string,
  teamDomain?: string,
): Promise<{ valid: boolean; reason?: string; payload?: any }> {
  const parts = jwt.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "Malformed JWT" };
  }

  const header = parseJwtHeader(jwt);
  const payload = parseJwtPayload(jwt);
  if (!header || !payload) {
    return { valid: false, reason: "Malformed JWT header or payload" };
  }

  if (header.alg !== "RS256") {
    return { valid: false, reason: `Unsupported JWT algorithm: ${header.alg}` };
  }

  if (expectedAud) {
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(expectedAud)) {
      return { valid: false, reason: "JWT audience mismatch" };
    }
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < nowSec) {
    return { valid: false, reason: "JWT expired" };
  }
  if (payload.nbf && payload.nbf > nowSec) {
    return { valid: false, reason: "JWT not yet valid" };
  }

  // Cryptographic signature verification via Cloudflare Access JWKS
  if (teamDomain) {
    const cleanDomain = teamDomain
      .replace(/^https?:\/\//, "")
      .replace(/\/+$/, "");
    const certsUrl = `https://${cleanDomain}/cdn-cgi/access/certs`;

    if (payload.iss && payload.iss !== `https://${cleanDomain}`) {
      return { valid: false, reason: "JWT issuer mismatch" };
    }

    try {
      const now = Date.now();
      if (!cachedJwks || now > cachedJwks.expiresAt) {
        const certsRes = await fetch(certsUrl);
        if (!certsRes.ok) {
          return {
            valid: false,
            reason: "Failed to fetch Cloudflare Access JWKS",
          };
        }
        const jwksData: any = await certsRes.json();
        if (!Array.isArray(jwksData?.keys)) {
          return { valid: false, reason: "Invalid JWKS response structure" };
        }
        // Cache JWKS for 1 hour
        cachedJwks = { keys: jwksData.keys, expiresAt: now + 3600 * 1000 };
      }

      const keyJwk = cachedJwks.keys.find((k: any) => k.kid === header.kid);
      if (!keyJwk) {
        return {
          valid: false,
          reason: "Matching public key not found in JWKS",
        };
      }

      const cryptoKey = await crypto.subtle.importKey(
        "jwk",
        keyJwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );

      const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
      const signatureBytes = base64UrlDecode(parts[2]);

      const verified = await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        cryptoKey,
        signatureBytes,
        signedData,
      );

      if (!verified) {
        return { valid: false, reason: "Invalid cryptographic signature" };
      }
    } catch (err: any) {
      return {
        valid: false,
        reason: `JWKS verification failed: ${err.message}`,
      };
    }
  }

  return { valid: true, payload };
}

async function verifyAdminAuth(
  request: Request,
  env: Env,
): Promise<{
  authorized: boolean;
  error?: string;
  status?: number;
  actor?: string;
}> {
  // 1. Cloudflare Access JWT validation (Zero Trust SSO)
  if (env.CF_ACCESS_AUD) {
    const cfJwt = request.headers.get("Cf-Access-Jwt-Assertion");
    if (cfJwt) {
      const check = await verifyCfAccessJwt(
        cfJwt,
        env.CF_ACCESS_AUD,
        env.CF_ACCESS_TEAM_DOMAIN,
      );
      if (check.valid) {
        const actor =
          typeof check.payload?.email === "string"
            ? check.payload.email
            : typeof check.payload?.sub === "string"
              ? check.payload.sub
              : "cf-access";
        return { authorized: true, actor };
      }
      return {
        authorized: false,
        error: `Forbidden: Invalid Cloudflare Access assertion (${check.reason})`,
        status: 403,
      };
    }
  }

  // 2. Application Bearer Token validation (fallback for direct API/CLI or local dev)
  if (env.ADMIN_API_TOKEN) {
    const authHeader = request.headers.get("Authorization");
    const xAdminToken = request.headers.get("X-Admin-Token");
    let token = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.slice("Bearer ".length).trim();
    } else if (xAdminToken) {
      token = xAdminToken.trim();
    }

    if (token) {
      if (await timingSafeEqualStr(token, env.ADMIN_API_TOKEN)) {
        return { authorized: true, actor: "admin-token" };
      }
      return {
        authorized: false,
        error: "Unauthorized: Invalid Admin token",
        status: 401,
      };
    }

    if (!env.CF_ACCESS_AUD) {
      return {
        authorized: false,
        error: "Unauthorized: Missing Admin token",
        status: 401,
      };
    }
  }

  // If neither CF Access nor ADMIN_API_TOKEN is configured on server
  if (!env.CF_ACCESS_AUD && !env.ADMIN_API_TOKEN) {
    return {
      authorized: false,
      error:
        "Server Configuration Error: Neither Cloudflare Access (CF_ACCESS_AUD) nor ADMIN_API_TOKEN is configured",
      status: 500,
    };
  }

  return {
    authorized: false,
    error: env.CF_ACCESS_AUD
      ? "Forbidden: Missing Cloudflare Access assertion or valid Admin token"
      : "Unauthorized: Missing Admin token",
    status: env.CF_ACCESS_AUD ? 403 : 401,
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    if (request.method === "OPTIONS") {
      const origin = request.headers.get("Origin") || "";
      const isAllowedAdminOrigin =
        origin === "https://apps.bherville.com" ||
        origin === "https://mundus-1ah.pages.dev" ||
        origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:");
      const allowOrigin =
        request.url.includes("/admin/") && isAllowedAdminOrigin
          ? origin
          : request.url.includes("/admin/")
            ? "https://apps.bherville.com"
            : "*";

      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowOrigin,
          "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers":
            "Content-Type, Authorization, X-Mundus-Client, X-Admin-Token, Cf-Access-Jwt-Assertion",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    const url = new URL(request.url);

    // Delegate Better Auth, Account/Cloud, and Legal Hono routes
    if (
      url.pathname.startsWith("/mundus/api/auth/") ||
      url.pathname.startsWith("/api/auth/") ||
      url.pathname.startsWith("/mundus/api/v1/account") ||
      url.pathname.startsWith("/api/v1/account") ||
      url.pathname === "/mundus/privacy" ||
      url.pathname === "/mundus/privacy/" ||
      url.pathname === "/privacy" ||
      url.pathname === "/privacy/" ||
      url.pathname === "/mundus/terms" ||
      url.pathname === "/mundus/terms/" ||
      url.pathname === "/terms" ||
      url.pathname === "/terms/"
    ) {
      return honoApp.fetch(request, env, ctx);
    }

    // Admin Web Console Routing: Proxy /mundus/admin* and /admin* to Cloudflare Pages
    if (
      (url.pathname.startsWith("/mundus/admin") ||
        url.pathname.startsWith("/admin")) &&
      !url.pathname.startsWith("/mundus/admin/api/") &&
      !url.pathname.startsWith("/mundus/api/") &&
      !url.pathname.startsWith("/api/")
    ) {
      if (
        url.pathname === "/admin" ||
        url.pathname === "/admin/" ||
        url.pathname === "/mundus/admin"
      ) {
        return Response.redirect(`${url.origin}/mundus/admin/`, 302);
      }

      let targetPath = url.pathname;
      if (targetPath.startsWith("/admin/")) {
        targetPath = "/mundus" + targetPath;
      }

      const upstreamUrl = new URL(
        targetPath + url.search,
        "https://mundus-1ah.pages.dev",
      );

      // Sanitize forwarded headers to avoid leaking admin tokens or sensitive credentials upstream
      const safeHeaders = new Headers();
      const allowHeaderList = [
        "accept",
        "accept-encoding",
        "accept-language",
        "user-agent",
        "if-none-match",
        "if-modified-since",
      ];
      for (const [k, v] of request.headers.entries()) {
        if (allowHeaderList.includes(k.toLowerCase())) {
          safeHeaders.set(k, v);
        }
      }

      const upstreamRes = await fetch(upstreamUrl.toString(), {
        method: request.method,
        headers: safeHeaders,
        body:
          request.method !== "GET" && request.method !== "HEAD"
            ? request.body
            : undefined,
        redirect: "manual",
      });

      if (upstreamRes.status === 404 && !targetPath.includes(".")) {
        const fallbackRes = await fetch(
          "https://mundus-1ah.pages.dev/mundus/admin/index.html",
        );
        return new Response(fallbackRes.body, {
          status: 200,
          headers: fallbackRes.headers,
        });
      }

      return upstreamRes;
    }

    // Weekly Vendors Dynamic Sync Endpoint (Admin Protected)
    const isVendorSync =
      url.pathname === "/mundus/api/v1/vendors/sync" ||
      url.pathname === "/mundus/vendors/sync";

    if (isVendorSync) {
      const auth = await verifyAdminAuth(request, env);
      if (!auth.authorized) {
        return errorResponse(
          auth.error || "Unauthorized: Admin authentication required",
          auth.status || 401,
          "UNAUTHORIZED",
        );
      }

      const clientIp = request.headers.get("cf-connecting-ip") || "unknown";
      if (!checkRateLimit(`vendor-sync:${clientIp}`, 10, 60)) {
        return errorResponse("Rate limit exceeded for vendor sync", 429);
      }
      try {
        const result = await syncAllVendors(env, (env as any).FETCH || fetch);
        return jsonResponse({
          success: true,
          synced: result.synced,
          errors: result.errors,
          timestamp: new Date().toISOString(),
        });
      } catch (err: any) {
        return errorResponse(err.message || "Failed to sync vendors", 500);
      }
    }

    // Weekly Vendors Public Feed Endpoints (Read-Only)
    const isCurrentVendors =
      url.pathname === "/mundus/vendors/current.json" ||
      url.pathname === "/mundus/vendors/current" ||
      url.pathname === "/mundus/api/v1/vendors/current" ||
      url.pathname === "/mundus/api/v1/vendors/current.json";

    if (isCurrentVendors) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return errorResponse("Method not allowed", 405, "METHOD_NOT_ALLOWED");
      }
      try {
        let rows = await env.DB.prepare(
          "SELECT vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at FROM vendor_rotations ORDER BY start_time ASC",
        ).all();

        const buildRotationsFromRows = (rowList: any[]) => {
          let list: any[] = [];
          for (const r of rowList) {
            let items = [];
            try {
              items = JSON.parse(r.items_json);
            } catch {}
            list.push({
              vendor_id:
                r.vendor_id === "infinite_archive" ? "filer_ool" : r.vendor_id,
              rotation_id: r.rotation_id,
              start_time: r.start_time,
              end_time: r.end_time,
              items,
              source_url: r.source_url,
              updated_at: r.updated_at,
            });
          }
          list = computeRotationAppearances(list);
          const latestMap = new Map<string, any>();
          for (const rot of list) {
            latestMap.set(rot.vendor_id, rot);
          }
          return Array.from(latestMap.values());
        };

        let rotations: any[] = [];
        if (rows && rows.results && rows.results.length > 0) {
          rotations = buildRotationsFromRows(rows.results);
        }

        const purgeHold = await isPurgeHoldActive(env.DB);

        // If no records in database and not in purge hold, immediately run live scraper
        if (rotations.length === 0 && !purgeHold) {
          try {
            const syncRes = await syncAllVendors(
              env,
              (env as any).FETCH || fetch,
            );
            if (syncRes.synced > 0) {
              const freshRows = await env.DB.prepare(
                "SELECT vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at FROM vendor_rotations ORDER BY start_time ASC",
              ).all();
              if (freshRows && freshRows.results) {
                rotations = buildRotationsFromRows(freshRows.results);
              }
            }
          } catch {}
        } else if (
          rotations.length > 0 &&
          !purgeHold &&
          ctx &&
          typeof ctx.waitUntil === "function"
        ) {
          // If newest rotation is older than 3 hours, refresh in background without delaying client
          const threeHoursAgo = Date.now() - 3 * 3600 * 1000;
          let isStale = false;
          for (const rot of rotations) {
            const updated = rot.updated_at
              ? new Date(rot.updated_at).getTime()
              : 0;
            if (updated < threeHoursAgo) {
              isStale = true;
              break;
            }
          }
          if (isStale) {
            ctx.waitUntil(syncAllVendors(env, (env as any).FETCH || fetch));
          }
        }

        // Fallback to baseline vendor data if remote fetch and DB had no records (unless under purge hold or baseline disabled)
        if (
          rotations.length === 0 &&
          !purgeHold &&
          (await isBaselineSourceEnabled(env.DB))
        ) {
          rotations = getBaselineVendorRotations();
        }

        return jsonResponse(rotations, 200, {
          "Cache-Control": purgeHold
            ? "no-store"
            : "public, max-age=600, s-maxage=1800",
        });
      } catch (err: any) {
        return jsonResponse(getBaselineVendorRotations(), 200, {
          "Cache-Control": "public, max-age=600, s-maxage=1800",
        });
      }
    }

    if (
      url.pathname.startsWith("/mundus/vendors/history/") ||
      url.pathname.startsWith("/mundus/api/v1/vendors/history/")
    ) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return errorResponse("Method not allowed", 405, "METHOD_NOT_ALLOWED");
      }
      let parts = url.pathname
        .replace("/mundus/api/v1/vendors/history/", "")
        .replace("/mundus/vendors/history/", "");
      if (parts.endsWith(".json")) {
        parts = parts.slice(0, -5);
      }
      const vendorId = parts === "infinite_archive" ? "filer_ool" : parts;
      try {
        const rows = await env.DB.prepare(
          "SELECT vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at FROM vendor_rotations WHERE vendor_id = ? OR (vendor_id = 'infinite_archive' AND ? = 'filer_ool') ORDER BY start_time ASC",
        )
          .bind(vendorId, vendorId)
          .all();

        let rotations = (rows.results || []).map((r: any) => {
          let items = [];
          try {
            items = JSON.parse(r.items_json);
          } catch {}
          return {
            vendor_id:
              r.vendor_id === "infinite_archive" ? "filer_ool" : r.vendor_id,
            rotation_id: r.rotation_id,
            start_time: r.start_time,
            end_time: r.end_time,
            items,
            source_url: r.source_url,
            updated_at: r.updated_at,
          };
        });

        const purgeHold = await isPurgeHoldActive(env.DB);
        if (
          rotations.length === 0 &&
          !purgeHold &&
          (await isBaselineSourceEnabled(env.DB))
        ) {
          rotations = getBaselineVendorHistory(vendorId);
        }

        // Annotate debut & appearances chronologically, then reverse to descending order
        rotations = computeRotationAppearances(rotations)
          .reverse()
          .slice(0, 20);

        return jsonResponse(rotations, 200, {
          "Cache-Control": purgeHold
            ? "no-store"
            : "public, max-age=1800, s-maxage=3600",
        });
      } catch {
        const baseline = computeRotationAppearances(
          getBaselineVendorHistory(vendorId),
        ).reverse();
        return jsonResponse(baseline, 200, {
          "Cache-Control": "public, max-age=1800, s-maxage=3600",
        });
      }
    }

    // Weekly Vendors Item Details Endpoint
    if (
      url.pathname === "/mundus/api/v1/vendors/item-details" ||
      url.pathname === "/mundus/vendors/item-details"
    ) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return errorResponse("Method not allowed", 405, "METHOD_NOT_ALLOWED");
      }
      const itemUrl = url.searchParams.get("url");
      if (!itemUrl || !itemUrl.startsWith("https://eso-hub.com/")) {
        return errorResponse("Invalid or missing item URL parameter", 400);
      }

      try {
        const details = await fetchAndCacheItemDetails(
          itemUrl,
          env.DB,
          (env as any).FETCH || fetch,
        );
        return jsonResponse(details, 200, {
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
        });
      } catch (err: any) {
        return errorResponse(
          err.message || "Failed to fetch item details",
          500,
        );
      }
    }

    // Public Weekly Vendors Web UI Routing: Proxy /mundus/vendors* (non-API) to Cloudflare Pages
    if (
      url.pathname === "/mundus/vendors" ||
      url.pathname.startsWith("/mundus/vendors/")
    ) {
      const sub = url.pathname.slice("/mundus/vendors".length);
      const isReservedApiPath =
        sub === "/current" ||
        sub === "/current.json" ||
        sub === "/item-details" ||
        sub === "/sync" ||
        sub.startsWith("/history/");

      if (!isReservedApiPath) {
        if (request.method !== "GET" && request.method !== "HEAD") {
          return errorResponse("Method not allowed", 405, "METHOD_NOT_ALLOWED");
        }

        if (url.pathname === "/mundus/vendors") {
          return Response.redirect(
            `${url.origin}/mundus/vendors/${url.search}`,
            302,
          );
        }

        const upstreamFetch: typeof fetch = (env as any).FETCH || fetch;
        const upstreamUrl = new URL(
          url.pathname + url.search,
          "https://mundus-1ah.pages.dev",
        );

        const safeHeaders = new Headers();
        const allowHeaderList = [
          "accept",
          "accept-encoding",
          "accept-language",
          "user-agent",
          "if-none-match",
          "if-modified-since",
        ];
        for (const [k, v] of request.headers.entries()) {
          if (allowHeaderList.includes(k.toLowerCase())) {
            safeHeaders.set(k, v);
          }
        }

        const upstreamRes = await upstreamFetch(upstreamUrl.toString(), {
          method: request.method,
          headers: safeHeaders,
          redirect: "manual",
        });

        if (upstreamRes.status === 404 && !url.pathname.includes(".")) {
          const fallbackRes = await upstreamFetch(
            "https://mundus-1ah.pages.dev/mundus/vendors/index.html",
            { method: request.method, headers: safeHeaders },
          );
          return new Response(fallbackRes.body, {
            status: fallbackRes.ok ? 200 : fallbackRes.status,
            headers: fallbackRes.headers,
          });
        }

        return upstreamRes;
      }
    }

    const { path, version } = normalizePath(url.pathname);

    // Security Hardening: Enforce dedicated /mundus/admin/api/ route prefix for all admin operations
    if (
      (path.startsWith("admin/") || path.startsWith("vendors/")) &&
      !url.pathname.includes("/admin/api/")
    ) {
      return errorResponse(
        "Admin endpoints must be accessed via /mundus/admin/api/",
        403,
        "INVALID_ADMIN_PATH",
      );
    }

    if (version !== 1) {
      return errorResponse(
        `Unsupported API version: v${version}`,
        400,
        "UNSUPPORTED_API_VERSION",
      );
    }
    const clientIP = request.headers.get("cf-connecting-ip") || "unknown";

    // 1. User Registration: POST users/register
    if (path === "users/register" && request.method === "POST") {
      if (!checkRateLimit(`reg:${clientIP}`, 5, 3600)) {
        return jsonResponse(
          { error: "Too many registration attempts. Please try again later." },
          429,
        );
      }

      let body: any;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }

      const rawHandle =
        typeof body.handle === "string"
          ? body.handle.trim().replace(/^@/, "")
          : "";
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(rawHandle)) {
        return jsonResponse(
          {
            error:
              "Handle must be 3-24 characters containing letters, numbers, dots, hyphens, or underscores",
          },
          400,
        );
      }

      const displayName =
        typeof body.display_name === "string" && body.display_name.trim()
          ? body.display_name.trim().slice(0, 64)
          : rawHandle;
      const email =
        typeof body.email === "string" && body.email.trim()
          ? body.email.trim().toLowerCase()
          : null;
      const discoverabilityMode = [
        "public",
        "friends_only",
        "private",
      ].includes(body.discoverability_mode)
        ? body.discoverability_mode
        : ["public", "friends_only", "private"].includes(body.privacy_mode)
          ? body.privacy_mode
          : "public";
      const sharingMode = ["public", "friends_only", "private"].includes(
        body.sharing_mode,
      )
        ? body.sharing_mode
        : ["public", "friends_only", "private"].includes(body.privacy_mode)
          ? body.privacy_mode
          : "public";
      const privacyMode = sharingMode;

      const tokenBytes = new Uint8Array(32);
      crypto.getRandomValues(tokenBytes);
      const token = Array.from(tokenBytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      const tokenHash = await hashToken(token);
      const userId = crypto.randomUUID();
      const now = Date.now();

      try {
        await env.DB.prepare(
          "INSERT INTO users (id, handle, display_name, email, token_hash, privacy_mode, discoverability_mode, sharing_mode, last_active_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
          .bind(
            userId,
            rawHandle,
            displayName,
            email,
            tokenHash,
            privacyMode,
            discoverabilityMode,
            sharingMode,
            now,
            now,
            now,
          )
          .run();

        // Auto-dispatch email verification if email provided
        if (email) {
          try {
            const code = generateSecureCode(6);
            const codeHash = await hashToken(code);
            const expiresAt = now + 15 * 60 * 1000;
            const codeId = crypto.randomUUID();

            await env.DB.prepare(
              "INSERT INTO recovery_codes (id, user_id, purpose, code_hash, attempts, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
              .bind(codeId, userId, "verify_email", codeHash, 0, now, expiresAt)
              .run();

            const sendVerification = async () => {
              try {
                const emailData = buildEmailVerificationEmail(
                  rawHandle,
                  code,
                  userId,
                );
                const emailResult = await sendTransactionalEmail(env, {
                  to: email,
                  ...emailData,
                });
                if (!emailResult.success) {
                  console.error(
                    "Failed to send verification email on registration:",
                    emailResult.error,
                  );
                }
              } catch (err: any) {
                console.error(
                  "Error dispatching verification email on registration:",
                  err,
                );
              }
            };

            if (ctx && typeof ctx.waitUntil === "function") {
              ctx.waitUntil(sendVerification());
            } else {
              await sendVerification();
            }
          } catch (err: any) {
            console.error(
              "Failed to initialize verification code on registration:",
              err,
            );
          }
        }

        return jsonResponse(
          {
            user: {
              id: userId,
              handle: rawHandle,
              display_name: displayName,
              email: email || undefined,
              email_verified: false,
              privacy_mode: privacyMode,
              discoverability_mode: discoverabilityMode,
              sharing_mode: sharingMode,
              created_at: now,
              updated_at: now,
            },
            token,
          },
          201,
        );
      } catch (err: any) {
        if (err.message && err.message.includes("UNIQUE")) {
          return jsonResponse(
            { error: "Handle or email is already taken" },
            409,
          );
        }
        return jsonResponse({ error: "Failed to create user profile" }, 500);
      }
    }

    // 1c. Account Recovery Request: POST users/recover/request
    if (path === "users/recover/request" && request.method === "POST") {
      if (!checkRateLimit(`rec_ip:${clientIP}`, 5, 900)) {
        return jsonResponse(
          {
            error:
              "Too many recovery attempts from this IP. Please try again later.",
          },
          429,
        );
      }

      let body: any;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }

      const identifier =
        typeof body.identifier === "string" ? body.identifier.trim() : "";
      if (!identifier) {
        return jsonResponse(
          { error: "Handle or email identifier is required" },
          400,
        );
      }

      const cleanHandle = identifier.replace(/^@/, "");
      const user: any = await env.DB.prepare(
        "SELECT id, handle, display_name, email, email_verified FROM users WHERE handle = ? COLLATE NOCASE OR email = ? COLLATE NOCASE LIMIT 1",
      )
        .bind(cleanHandle, identifier.toLowerCase())
        .first();

      if (!user) {
        return jsonResponse(
          { error: "No Mundus account found matching this handle or email" },
          404,
        );
      }

      if (!user.email) {
        return errorResponse(
          "This handle does not have a recovery email configured. Please use your exported Recovery Key or restore from a Mundus backup.",
          400,
          "NO_EMAIL_ON_ACCOUNT",
        );
      }

      if (!user.email_verified) {
        return errorResponse(
          "The email address on this account is not verified. Account recovery via email is only available for verified email addresses. Please use your exported Recovery Key or restore from a Mundus backup.",
          403,
          "EMAIL_NOT_VERIFIED",
        );
      }

      if (!checkRateLimit(`rec_user:${user.id}`, 3, 900)) {
        return jsonResponse(
          {
            error:
              "Too many recovery requests for this account. Please wait before trying again.",
          },
          429,
        );
      }

      // Generate cryptographically secure 6-digit numeric OTP
      const code = generateSecureCode(6);
      const codeHash = await hashToken(code);
      const now = Date.now();
      const expiresAt = now + 15 * 60 * 1000; // 15 minutes

      // Invalidate existing recovery codes for this user
      await env.DB.prepare(
        "DELETE FROM recovery_codes WHERE user_id = ? AND purpose = ?",
      )
        .bind(user.id, "recover")
        .run();

      const codeId = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO recovery_codes (id, user_id, purpose, code_hash, attempts, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
        .bind(codeId, user.id, "recover", codeHash, 0, now, expiresAt)
        .run();

      const emailData = buildRecoveryEmail(user.handle, code);
      const emailResult = await sendTransactionalEmail(env, {
        to: user.email,
        ...emailData,
      });

      if (!emailResult.success) {
        console.error("Failed to send recovery email:", emailResult.error);
      }

      return jsonResponse({
        success: true,
        message: "A 6-digit recovery code has been sent to your email address.",
      });
    }

    // 1d. Account Recovery Verification: POST users/recover/verify
    if (path === "users/recover/verify" && request.method === "POST") {
      if (!checkRateLimit(`rec_ver_ip:${clientIP}`, 10, 900)) {
        return jsonResponse(
          { error: "Too many verification attempts. Please try again later." },
          429,
        );
      }

      let body: any;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }

      const identifier =
        typeof body.identifier === "string" ? body.identifier.trim() : "";
      const code = typeof body.code === "string" ? body.code.trim() : "";

      if (!identifier || !code) {
        return jsonResponse(
          { error: "Identifier and 6-digit recovery code are required" },
          400,
        );
      }

      const cleanHandle = identifier.replace(/^@/, "");
      const user: any = await env.DB.prepare(
        "SELECT id, handle, display_name, email, privacy_mode, discoverability_mode, sharing_mode FROM users WHERE handle = ? COLLATE NOCASE OR email = ? COLLATE NOCASE LIMIT 1",
      )
        .bind(cleanHandle, identifier.toLowerCase())
        .first();

      if (!user) {
        return jsonResponse(
          { error: "Invalid identifier or recovery code" },
          400,
        );
      }

      const activeCode: any = await env.DB.prepare(
        "SELECT id, code_hash, attempts, expires_at FROM recovery_codes WHERE user_id = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1",
      )
        .bind(user.id, "recover")
        .first();

      const now = Date.now();
      if (!activeCode || activeCode.expires_at < now) {
        return jsonResponse(
          {
            error:
              "Recovery code has expired or was not requested. Please request a new code.",
          },
          400,
        );
      }

      if (activeCode.attempts >= 5) {
        await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
          .bind(activeCode.id)
          .run();
        return jsonResponse(
          {
            error:
              "Too many failed recovery attempts. Please request a new code.",
          },
          400,
        );
      }

      const incomingCodeHash = await hashToken(code);
      const isHashValid = await timingSafeEqualStr(
        incomingCodeHash,
        activeCode.code_hash,
      );
      if (!isHashValid) {
        const nextAttempts = activeCode.attempts + 1;
        if (nextAttempts >= 5) {
          await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
            .bind(activeCode.id)
            .run();
          return jsonResponse(
            {
              error:
                "Too many failed recovery attempts. Please request a new code.",
            },
            400,
          );
        }
        await env.DB.prepare(
          "UPDATE recovery_codes SET attempts = ? WHERE id = ?",
        )
          .bind(nextAttempts, activeCode.id)
          .run();
        return jsonResponse(
          {
            error:
              "Invalid recovery code. Please check your email and try again.",
          },
          400,
        );
      }

      // Success: delete code row
      await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
        .bind(activeCode.id)
        .run();

      // Generate new bearer token
      const tokenBytes = new Uint8Array(32);
      crypto.getRandomValues(tokenBytes);
      const token = Array.from(tokenBytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      const tokenHash = await hashToken(token);
      const rotateMasterKey = body.rotate_master_key === true;
      const deviceLabel =
        typeof body.device_label === "string" && body.device_label.trim()
          ? body.device_label.trim().slice(0, 64)
          : "device";

      if (rotateMasterKey) {
        await env.DB.prepare(
          "UPDATE users SET token_hash = ?, email_verified = 1, last_active_at = ?, dormancy_warned_at = NULL, updated_at = ? WHERE id = ?",
        )
          .bind(tokenHash, now, now, user.id)
          .run();

        try {
          await env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ?")
            .bind(user.id)
            .run();
        } catch {}

        // Revoke any existing NotificationHub sessions
        if (env.NOTIFICATION_HUB) {
          try {
            const doId = env.NOTIFICATION_HUB.idFromName(user.id);
            const hub = env.NOTIFICATION_HUB.get(doId);
            await hub.fetch("http://internal/revoke", { method: "POST" });
          } catch {}
        }
      } else {
        await env.DB.prepare(
          "UPDATE users SET email_verified = 1, last_active_at = ?, dormancy_warned_at = NULL, updated_at = ? WHERE id = ?",
        )
          .bind(now, now, user.id)
          .run();

        await env.DB.prepare(
          "INSERT INTO user_sessions (token_hash, user_id, device_label, created_at, last_active_at) VALUES (?, ?, ?, ?, ?)",
        )
          .bind(tokenHash, user.id, deviceLabel, now, now)
          .run();
      }

      const updatedUser: any = await env.DB.prepare(
        "SELECT id, handle, display_name, email, email_verified, privacy_mode, discoverability_mode, sharing_mode, created_at, updated_at FROM users WHERE id = ?",
      )
        .bind(user.id)
        .first();

      return jsonResponse({
        user: {
          ...updatedUser,
          email_verified: Boolean(updatedUser.email_verified),
          discoverability_mode:
            updatedUser.discoverability_mode ||
            updatedUser.privacy_mode ||
            "public",
          sharing_mode:
            updatedUser.sharing_mode || updatedUser.privacy_mode || "public",
        },
        token,
      });
    }

    // 1d. Web Verification Endpoint: GET users/verify-email/click
    if (path === "users/verify-email/click" && request.method === "GET") {
      const userId =
        url.searchParams.get("id")?.trim() ||
        url.searchParams.get("user_id")?.trim() ||
        "";
      const code = url.searchParams.get("code")?.trim() || "";

      if (!userId) {
        return htmlResponse(
          renderVerificationPage(
            "Invalid Verification Link",
            "This verification link is missing required user information. Please check your link or request a new verification email.",
            false,
            false,
          ),
          400,
        );
      }

      const user: any = await env.DB.prepare(
        "SELECT id, handle, email, email_verified FROM users WHERE id = ?",
      )
        .bind(userId)
        .first();

      if (!user) {
        return htmlResponse(
          renderVerificationPage(
            "Account Not Found",
            "We could not find a Mundus Social account matching this verification link.",
            false,
            false,
          ),
          404,
        );
      }

      if (user.email_verified) {
        return htmlResponse(
          renderVerificationPage(
            "Email Already Verified!",
            `Your email address is already verified for @${user.handle}. You're all set to use Mundus Social!`,
            true,
            true,
          ),
          200,
        );
      }

      if (!code) {
        return htmlResponse(
          renderVerificationPage(
            "Verification Code Missing",
            "This verification link does not contain a verification code. Please request a new verification email.",
            false,
            false,
          ),
          400,
        );
      }

      const activeCode: any = await env.DB.prepare(
        "SELECT id, code_hash, attempts, expires_at FROM recovery_codes WHERE user_id = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1",
      )
        .bind(user.id, "verify_email")
        .first();

      const now = Date.now();
      if (!activeCode || activeCode.expires_at < now) {
        return htmlResponse(
          renderVerificationPage(
            "Verification Link Expired",
            "This verification link has expired or was already used. Please request a new verification email from Mundus Desktop or CLI.",
            false,
            false,
          ),
          400,
        );
      }

      if (activeCode.attempts >= 5) {
        await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
          .bind(activeCode.id)
          .run();
        return htmlResponse(
          renderVerificationPage(
            "Too Many Attempts",
            "Too many failed verification attempts have been made. Please request a new verification email.",
            false,
            false,
          ),
          400,
        );
      }

      const incomingCodeHash = await hashToken(code);
      const isHashValid = await timingSafeEqualStr(
        incomingCodeHash,
        activeCode.code_hash,
      );
      if (!isHashValid) {
        const nextAttempts = activeCode.attempts + 1;
        if (nextAttempts >= 5) {
          await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
            .bind(activeCode.id)
            .run();
          return htmlResponse(
            renderVerificationPage(
              "Too Many Attempts",
              "Too many failed verification attempts have been made. Please request a new verification email.",
              false,
              false,
            ),
            400,
          );
        }
        await env.DB.prepare(
          "UPDATE recovery_codes SET attempts = ? WHERE id = ?",
        )
          .bind(nextAttempts, activeCode.id)
          .run();
        return htmlResponse(
          renderVerificationPage(
            "Invalid Verification Code",
            "The verification code in this link is incorrect. Please check your email or request a new verification link.",
            false,
            false,
          ),
          400,
        );
      }

      // Mark email as verified and delete code
      await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
        .bind(activeCode.id)
        .run();
      await env.DB.prepare(
        "UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?",
      )
        .bind(now, user.id)
        .run();

      return htmlResponse(
        renderVerificationPage(
          "Email Verified!",
          `Your email address has been successfully verified for @${user.handle}. You can now return to Mundus Desktop.`,
          true,
          true,
        ),
        200,
      );
    }

    // 1a. In-App Feedback Submission: POST feedback
    if (path === "feedback" && request.method === "POST") {
      const authCtx = await resolveAuthContext(request, env);
      const rateKey = authCtx
        ? `feedback:user:${authCtx.userId}`
        : `feedback:${clientIP}`;
      const rateLimit = authCtx ? 15 : 5;
      if (!checkRateLimit(rateKey, rateLimit, 3600)) {
        return errorResponse(
          "Too many feedback submissions. Please try again later.",
          429,
          "RATE_LIMITED",
        );
      }

      let body: any;
      try {
        body = await request.json();
      } catch {
        return errorResponse("Invalid JSON body", 400, "INVALID_JSON");
      }

      const categoryMap: Record<
        string,
        { label: string; gitlabLabel: string }
      > = {
        bug: { label: "Bug Report", gitlabLabel: "bug" },
        issue: { label: "Issue / Troubleshooting", gitlabLabel: "support" },
        suggestion: { label: "Feature Suggestion", gitlabLabel: "feature" },
        ui_ux: { label: "UI / UX Improvement", gitlabLabel: "enhancement" },
        other: { label: "Other Feedback", gitlabLabel: "user-feedback" },
      };

      const rawCategory =
        typeof body.category === "string"
          ? body.category.trim().toLowerCase()
          : "";
      const categoryMeta = categoryMap[rawCategory];
      if (!categoryMeta) {
        return errorResponse(
          "Invalid feedback category",
          400,
          "INVALID_CATEGORY",
        );
      }

      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (title.length < 3 || title.length > 200) {
        return errorResponse(
          "Title must be between 3 and 200 characters",
          400,
          "INVALID_TITLE",
        );
      }

      const description =
        typeof body.description === "string" ? body.description.trim() : "";
      if (description.length < 10 || description.length > 10000) {
        return errorResponse(
          "Description must be between 10 and 10000 characters",
          400,
          "INVALID_DESCRIPTION",
        );
      }

      if (!isGitHubFeedbackConfigured(env)) {
        return errorResponse(
          "Direct feedback submission is not configured on this server. Please use the pre-filled GitHub link.",
          503,
          "FEEDBACK_RELAY_UNCONFIGURED",
        );
      }

      const includeVersionInfo = body.include_version_info !== false;
      const includeSystemInfo = body.include_system_info !== false;
      const includeDiagnostics = body.include_diagnostics === true;

      const appVersion =
        includeVersionInfo && typeof body.app_version === "string"
          ? body.app_version.trim().slice(0, 64)
          : "";
      const submittedAtLocal =
        includeVersionInfo && typeof body.submitted_at_local === "string"
          ? body.submitted_at_local.trim().slice(0, 80)
          : "";
      const submittedAtIso =
        includeVersionInfo && typeof body.submitted_at_iso === "string"
          ? body.submitted_at_iso.trim().slice(0, 80)
          : "";
      const osName =
        includeSystemInfo && typeof body.os === "string"
          ? body.os.trim().slice(0, 32)
          : "";
      const archName =
        includeSystemInfo && typeof body.arch === "string"
          ? body.arch.trim().slice(0, 32)
          : "";
      const osVersion =
        includeSystemInfo && typeof body.os_version === "string"
          ? body.os_version.trim().slice(0, 100)
          : "";
      const cpuModel =
        includeSystemInfo && typeof body.cpu_model === "string"
          ? body.cpu_model.trim().slice(0, 120)
          : "";
      const cpuCores =
        includeSystemInfo &&
        typeof body.cpu_cores === "number" &&
        body.cpu_cores > 0
          ? Math.min(Math.floor(body.cpu_cores), 1024)
          : 0;
      const memoryGb =
        includeSystemInfo && typeof body.memory_gb === "string"
          ? body.memory_gb.trim().slice(0, 32)
          : "";
      const displayInfo =
        includeSystemInfo && typeof body.display === "string"
          ? body.display.trim().slice(0, 64)
          : "";

      const steps =
        typeof body.steps_to_reproduce === "string"
          ? body.steps_to_reproduce.trim().slice(0, 4000)
          : "";
      const expected =
        typeof body.expected_behavior === "string"
          ? body.expected_behavior.trim().slice(0, 4000)
          : "";
      const contactHandle =
        typeof body.contact_handle === "string"
          ? body.contact_handle.trim().slice(0, 64)
          : "";

      const mdLines: string[] = [
        "## Feedback Details",
        "",
        `- **Category**: ${categoryMeta.label} (\`${rawCategory}\`)`,
      ];

      if (
        includeVersionInfo &&
        (appVersion || submittedAtIso || submittedAtLocal)
      ) {
        if (appVersion) mdLines.push(`- **Mundus Version**: \`${appVersion}\``);
        if (submittedAtLocal)
          mdLines.push(`- **Date & Time (Local)**: \`${submittedAtLocal}\``);
        if (submittedAtIso)
          mdLines.push(`- **Date & Time (UTC)**: \`${submittedAtIso}\``);
      } else {
        mdLines.push(
          "- **Version & Timestamp**: *Omitted by user privacy preference*",
        );
      }

      if (includeSystemInfo && (osName || archName)) {
        const platBase = [osName, archName].filter(Boolean).join("/");
        const platFull = osVersion ? `${platBase} (${osVersion})` : platBase;
        mdLines.push(`- **Platform**: \`${platFull}\``);
        if (cpuModel && cpuCores > 0) {
          mdLines.push(
            `- **CPU**: \`${cpuModel} (${cpuCores} logical cores)\``,
          );
        } else if (cpuCores > 0) {
          mdLines.push(`- **CPU**: \`${cpuCores} logical cores\``);
        }
        if (memoryGb) {
          mdLines.push(`- **Memory**: \`${memoryGb}\``);
        }
        if (displayInfo) {
          mdLines.push(`- **Display**: \`${displayInfo}\``);
        }
      } else {
        mdLines.push(
          "- **Platform & Hardware**: *Omitted by user privacy preference*",
        );
      }

      if (contactHandle) {
        mdLines.push(`- **Contact / Handle**: \`${contactHandle}\``);
      }

      const gitlabProvider = authCtx?.linkedProviders?.find(
        (p) => p.provider === "gitlab",
      );
      const gitlabAccountId = gitlabProvider?.account_id || "";
      let gitlabUsername = "";
      if (
        gitlabAccountId &&
        !(env as any).FETCH &&
        /^\d+$/.test(gitlabAccountId)
      ) {
        try {
          const glUserRes = await fetch(
            `https://gitlab.com/api/v4/users/${encodeURIComponent(gitlabAccountId)}`,
            {
              headers: {
                Accept: "application/json",
                "User-Agent": "Mundus-Account-Worker/1.0",
              },
              signal: AbortSignal.timeout(3000),
            },
          );
          if (glUserRes.ok) {
            const glUser: any = await glUserRes.json();
            if (typeof glUser?.username === "string" && glUser.username) {
              gitlabUsername = glUser.username.trim().slice(0, 64);
            }
          }
        } catch {
          // Best-effort public username lookup; fall back to account ID attribution.
        }
      }

      if (authCtx) {
        if (gitlabUsername) {
          mdLines.push(
            `- **Submitted by**: \`@${authCtx.handle}\` (GitLab: [@${gitlabUsername}](https://gitlab.com/${encodeURIComponent(gitlabUsername)}))`,
          );
        } else if (gitlabProvider) {
          mdLines.push(
            `- **Submitted by**: \`@${authCtx.handle}\` (GitLab Linked${gitlabAccountId ? `, ID \`${gitlabAccountId}\`` : ""})`,
          );
        } else {
          mdLines.push(
            `- **Submitted by**: \`@${authCtx.handle}\` (Mundus Account)`,
          );
        }
      }

      mdLines.push("", "### Description", "", description);

      if (steps) {
        mdLines.push("", "### Steps to Reproduce", "", steps);
      }
      if (expected) {
        mdLines.push("", "### Expected Behavior", "", expected);
      }

      if (
        includeDiagnostics &&
        body.diagnostics &&
        typeof body.diagnostics === "object"
      ) {
        const d = body.diagnostics;
        mdLines.push(
          "",
          "### Diagnostic Summary (Redacted)",
          "",
          `- **Installed Addons**: ${Number(d.total_installed || 0)} (${Number(d.total_enabled || 0)} enabled)`,
          `- **Total Load Impact Score**: ${Number(d.total_impact_score || 0)}`,
          `- **Lua Error Logs**: ${Number(d.error_log_count || 0)} recorded`,
          `- **Hook Collisions**: ${Number(d.hook_collision_count || 0)} recorded`,
          `- **Companion Addons**: Profiler=${Boolean(d.profiler_installed)}, Reporter=${Boolean(d.reporter_installed)}, Inspector=${Boolean(d.inspector_installed)}`,
        );
        if (Array.isArray(d.recent_errors) && d.recent_errors.length > 0) {
          mdLines.push("- **Recent Error Previews**:");
          for (const errLine of d.recent_errors.slice(0, 3)) {
            if (typeof errLine === "string" && errLine.trim()) {
              mdLines.push(`  - \`${errLine.trim().slice(0, 220)}\``);
            }
          }
        }
      }

      const labels = Array.from(
        new Set([
          "user-feedback",
          categoryMeta.gitlabLabel,
          ...(gitlabProvider ? ["gitlab-linked"] : []),
        ]),
      );
      const formattedTitle = `[${categoryMeta.label}] ${title}`;
      const feedbackRepo = (
        env.GITHUB_FEEDBACK_REPO || "bherville/mundus"
      ).trim();
      const fetchFn: typeof fetch = (env as any).FETCH || fetch;

      let ghToken: string | null = null;
      try {
        ghToken = await resolveGitHubFeedbackToken(env, fetchFn);
      } catch (authErr: any) {
        console.error("GitHub App authentication error:", authErr);
        return errorResponse(
          "Failed to authenticate with GitHub App for feedback submission.",
          502,
          "GITHUB_AUTH_ERROR",
        );
      }

      if (!ghToken) {
        return errorResponse(
          "Direct feedback submission is not configured on this server. Please use the pre-filled GitHub link.",
          503,
          "FEEDBACK_RELAY_UNCONFIGURED",
        );
      }

      try {
        const ghRes = await fetchFn(
          `https://api.github.com/repos/${feedbackRepo}/issues`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/vnd.github+json",
              Authorization: `Bearer ${ghToken}`,
              "User-Agent": "MundusWorker/1.0",
            },
            body: JSON.stringify({
              title: formattedTitle,
              body: mdLines.join("\n"),
              labels,
            }),
          },
        );

        if (!ghRes.ok) {
          const errText = await ghRes.text().catch(() => "");
          console.error("GitHub issue creation failed:", ghRes.status, errText);
          return errorResponse(
            "Failed to create feedback ticket on GitHub. Please try opening the pre-filled GitHub link.",
            502,
            "GITHUB_UPSTREAM_ERROR",
          );
        }

        const created: any = await ghRes.json();
        return jsonResponse(
          {
            issue_iid: created.number,
            issue_url: created.html_url,
            title: created.title || formattedTitle,
            ...(authCtx
              ? {
                  submitted_as: {
                    handle: authCtx.handle,
                    gitlab_linked: Boolean(gitlabProvider),
                    ...(gitlabUsername
                      ? { gitlab_username: gitlabUsername }
                      : {}),
                  },
                }
              : {}),
          },
          201,
        );
      } catch (err: any) {
        console.error("Feedback submission error:", err);
        return errorResponse(
          "Unable to reach GitHub issue tracker.",
          502,
          "GITHUB_NETWORK_ERROR",
        );
      }
    }

    // 1b. Mundus Admin Endpoints: /mundus/admin/api/*
    if (
      path.startsWith("admin/") ||
      (path.startsWith("vendors/") && url.pathname.includes("/admin/api/"))
    ) {
      const auth = await verifyAdminAuth(request, env);
      if (!auth.authorized) {
        return jsonResponse({ error: auth.error }, auth.status || 401);
      }

      if (
        path.startsWith("admin/vendors/") ||
        path === "admin/vendors" ||
        path.startsWith("vendors/")
      ) {
        if (!checkRateLimit(`vendor-admin:${clientIP}`, 60, 60)) {
          return errorResponse("Rate limit exceeded for vendor admin API", 429);
        }
        const vendorRes = await handleVendorAdminRequest(
          request,
          env,
          path,
          auth.actor || "admin",
        );
        const body = await vendorRes.json().catch(() => ({}));
        const reqOrigin = request.headers.get("Origin") || "";
        const isAllowedAdminOrigin =
          reqOrigin === "https://apps.bherville.com" ||
          reqOrigin === "https://mundus-1ah.pages.dev" ||
          reqOrigin.startsWith("http://localhost:") ||
          reqOrigin.startsWith("http://127.0.0.1:");
        return jsonResponse(body, vendorRes.status, {
          "Access-Control-Allow-Origin": isAllowedAdminOrigin
            ? reqOrigin
            : "https://apps.bherville.com",
        });
      }

      // Stats: GET admin/stats
      if (path === "admin/stats" && request.method === "GET") {
        const now = Date.now();
        const [
          usersCount,
          sharesCount,
          unreadSharesCount,
          expiredSharesCount,
          friendshipsCount,
          pendingFriendshipsCount,
          blocksCount,
        ] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) as count FROM users").first(),
          env.DB.prepare("SELECT COUNT(*) as count FROM shares").first(),
          env.DB.prepare(
            "SELECT COUNT(*) as count FROM shares WHERE status = 'unread'",
          ).first(),
          env.DB.prepare(
            "SELECT COUNT(*) as count FROM shares WHERE expires_at < ?",
          )
            .bind(now)
            .first(),
          env.DB.prepare("SELECT COUNT(*) as count FROM friendships").first(),
          env.DB.prepare(
            "SELECT COUNT(*) as count FROM friendships WHERE status = 'pending'",
          ).first(),
          env.DB.prepare("SELECT COUNT(*) as count FROM blocks").first(),
        ]);

        return jsonResponse({
          stats: {
            total_users: Number(usersCount?.count || 0),
            total_shares: Number(sharesCount?.count || 0),
            unread_shares: Number(unreadSharesCount?.count || 0),
            expired_shares: Number(expiredSharesCount?.count || 0),
            total_friendships: Number(friendshipsCount?.count || 0),
            pending_friendships: Number(pendingFriendshipsCount?.count || 0),
            total_blocks: Number(blocksCount?.count || 0),
          },
        });
      }

      // User Token Rotation: POST admin/users/:id/rotate-token
      if (
        path.startsWith("admin/users/") &&
        path.endsWith("/rotate-token") &&
        request.method === "POST"
      ) {
        const userId = decodeURIComponent(
          path.slice("admin/users/".length, -"/rotate-token".length),
        );
        const user: any = await env.DB.prepare(
          "SELECT id, handle FROM users WHERE id = ?",
        )
          .bind(userId)
          .first();
        if (!user) {
          return errorResponse("User not found", 404, "USER_NOT_FOUND");
        }

        const tokenBytes = new Uint8Array(32);
        crypto.getRandomValues(tokenBytes);
        const newToken = Array.from(tokenBytes)
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        const newTokenHash = await hashToken(newToken);
        const now = Date.now();

        await env.DB.prepare(
          "UPDATE users SET token_hash = ?, updated_at = ? WHERE id = ?",
        )
          .bind(newTokenHash, now, userId)
          .run();

        // Revoke active sessions / outbox for this user
        if (env.NOTIFICATION_HUB) {
          try {
            const doId = env.NOTIFICATION_HUB.idFromName(userId);
            const hub = env.NOTIFICATION_HUB.get(doId);
            await hub.fetch("http://internal/revoke", { method: "POST" });
          } catch (e) {
            console.warn("Failed to notify hub of token rotation", e);
          }
        }

        return jsonResponse({
          success: true,
          user_id: user.id,
          handle: user.handle,
          token: newToken,
          message:
            "Token rotated successfully. Provide this token to the user for client configuration.",
        });
      }

      // User Management: GET admin/users, PATCH admin/users/:id, DELETE admin/users/:id
      if (path === "admin/users" && request.method === "GET") {
        const q = (url.searchParams.get("q") || "").trim().replace(/^@/, "");
        const limit = Math.min(
          Math.max(parseInt(url.searchParams.get("limit") || "50", 10), 1),
          100,
        );
        const offset = Math.max(
          parseInt(url.searchParams.get("offset") || "0", 10),
          0,
        );

        let usersQuery = `
          SELECT u.id, u.handle, u.display_name, u.email, u.privacy_mode, u.discoverability_mode, u.sharing_mode, u.created_at, u.updated_at,
                 (SELECT COUNT(*) FROM shares s WHERE s.sender_id = u.id) AS sent_shares_count,
                 (SELECT COUNT(*) FROM shares s WHERE s.recipient_id = u.id) AS received_shares_count,
                 (SELECT COUNT(*) FROM friendships f WHERE f.user_id = u.id AND f.status = 'accepted') AS friends_count
          FROM users u
        `;
        let countQuery = "SELECT COUNT(*) as total FROM users u";
        const params: any[] = [];

        if (q) {
          const filter =
            " WHERE u.handle LIKE '%' || ? || '%' OR u.display_name LIKE '%' || ? || '%' OR u.email LIKE '%' || ? || '%' OR u.id = ?";
          usersQuery += filter;
          countQuery += filter;
          params.push(q, q, q, q);
        }

        usersQuery += " ORDER BY u.created_at DESC LIMIT ? OFFSET ?";

        const [totalRes, listRes] = await Promise.all([
          env.DB.prepare(countQuery)
            .bind(...params)
            .first(),
          env.DB.prepare(usersQuery)
            .bind(...params, limit, offset)
            .all(),
        ]);

        return jsonResponse({
          users: listRes.results || [],
          total: Number(totalRes?.total || 0),
          limit,
          offset,
        });
      }

      if (path.startsWith("admin/users/") && request.method === "PATCH") {
        const userId = decodeURIComponent(path.slice("admin/users/".length));
        const user: any = await env.DB.prepare(
          "SELECT * FROM users WHERE id = ?",
        )
          .bind(userId)
          .first();
        if (!user) {
          return errorResponse("User not found", 404, "USER_NOT_FOUND");
        }

        const body: any = await request.json().catch(() => ({}));
        let newHandle = user.handle;
        if (typeof body.handle === "string") {
          const rawHandle = body.handle.trim().replace(/^@/, "");
          if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(rawHandle)) {
            return jsonResponse(
              {
                error:
                  "Handle must be 3-24 characters containing letters, numbers, dots, hyphens, or underscores",
              },
              400,
            );
          }
          const existing: any = await env.DB.prepare(
            "SELECT id FROM users WHERE LOWER(handle) = LOWER(?) AND id != ?",
          )
            .bind(rawHandle, userId)
            .first();
          if (existing) {
            return jsonResponse({ error: "Handle is already taken" }, 409);
          }
          newHandle = rawHandle;
        }

        let newEmail = user.email;
        if (body.email !== undefined) {
          newEmail =
            typeof body.email === "string" && body.email.trim()
              ? body.email.trim().toLowerCase()
              : null;
          if (newEmail) {
            const existingEmail: any = await env.DB.prepare(
              "SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?",
            )
              .bind(newEmail, userId)
              .first();
            if (existingEmail) {
              return jsonResponse({ error: "Email is already taken" }, 409);
            }
          }
        }

        const newDisplayName =
          typeof body.display_name === "string" && body.display_name.trim()
            ? body.display_name.trim()
            : user.display_name;
        const newDiscoverability = [
          "public",
          "friends_only",
          "private",
        ].includes(body.discoverability_mode)
          ? body.discoverability_mode
          : ["public", "friends_only", "private"].includes(body.privacy_mode)
            ? body.privacy_mode
            : user.discoverability_mode || user.privacy_mode || "public";
        const newSharing = ["public", "friends_only", "private"].includes(
          body.sharing_mode,
        )
          ? body.sharing_mode
          : ["public", "friends_only", "private"].includes(body.privacy_mode)
            ? body.privacy_mode
            : user.sharing_mode || user.privacy_mode || "public";
        const newPrivacy = newSharing;
        const now = Date.now();

        await env.DB.prepare(
          "UPDATE users SET handle = ?, display_name = ?, email = ?, privacy_mode = ?, discoverability_mode = ?, sharing_mode = ?, updated_at = ? WHERE id = ?",
        )
          .bind(
            newHandle,
            newDisplayName,
            newEmail,
            newPrivacy,
            newDiscoverability,
            newSharing,
            now,
            userId,
          )
          .run();

        return jsonResponse({
          user: {
            id: userId,
            handle: newHandle,
            display_name: newDisplayName,
            email: newEmail,
            privacy_mode: newPrivacy,
            discoverability_mode: newDiscoverability,
            sharing_mode: newSharing,
            created_at: user.created_at,
            updated_at: now,
          },
        });
      }

      if (path.startsWith("admin/users/") && request.method === "DELETE") {
        const userId = decodeURIComponent(path.slice("admin/users/".length));
        const user: any = await env.DB.prepare(
          "SELECT id, handle FROM users WHERE id = ?",
        )
          .bind(userId)
          .first();
        if (!user) {
          return errorResponse("User not found", 404, "USER_NOT_FOUND");
        }

        if (typeof env.DB.batch === "function") {
          await env.DB.batch([
            env.DB.prepare(
              "DELETE FROM shares WHERE sender_id = ? OR recipient_id = ?",
            ).bind(userId, userId),
            env.DB.prepare(
              "DELETE FROM friendships WHERE user_id = ? OR friend_id = ?",
            ).bind(userId, userId),
            env.DB.prepare(
              "DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?",
            ).bind(userId, userId),
            env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId),
          ]);
        } else {
          await env.DB.prepare(
            "DELETE FROM shares WHERE sender_id = ? OR recipient_id = ?",
          )
            .bind(userId, userId)
            .run();
          await env.DB.prepare(
            "DELETE FROM friendships WHERE user_id = ? OR friend_id = ?",
          )
            .bind(userId, userId)
            .run();
          await env.DB.prepare(
            "DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?",
          )
            .bind(userId, userId)
            .run();
          await env.DB.prepare("DELETE FROM users WHERE id = ?")
            .bind(userId)
            .run();
        }

        // Notify and purge user's NotificationHub Durable Object
        if (env.NOTIFICATION_HUB) {
          try {
            const doId = env.NOTIFICATION_HUB.idFromName(userId);
            const hub = env.NOTIFICATION_HUB.get(doId);
            await hub.fetch("http://internal/revoke", { method: "POST" });
          } catch (e) {
            console.warn("Failed to notify hub of account deletion", e);
          }
        }

        return jsonResponse({
          success: true,
          deleted_user_id: userId,
          handle: user.handle,
          message: `User @${user.handle} and all associated relationships permanently deleted.`,
        });
      }

      // Shares: GET admin/shares, DELETE admin/shares/:id
      if (path === "admin/shares" && request.method === "GET") {
        const limit = Math.min(
          Math.max(parseInt(url.searchParams.get("limit") || "50", 10), 1),
          100,
        );
        const offset = Math.max(
          parseInt(url.searchParams.get("offset") || "0", 10),
          0,
        );
        const status = url.searchParams.get("status");
        const kind = url.searchParams.get("kind");
        const senderId = url.searchParams.get("sender_id");
        const recipientId = url.searchParams.get("recipient_id");

        let query = `
          SELECT s.id, s.sender_id, u1.handle AS sender_handle, u1.display_name AS sender_display_name,
                 s.recipient_id, u2.handle AS recipient_handle, u2.display_name AS recipient_display_name,
                 s.kind, s.addon_id, s.addon_ids_json, s.message, s.status, s.created_at, s.expires_at
          FROM shares s
          LEFT JOIN users u1 ON s.sender_id = u1.id
          LEFT JOIN users u2 ON s.recipient_id = u2.id
        `;
        let countQuery = "SELECT COUNT(*) as total FROM shares s";
        const conditions: string[] = [];
        const params: any[] = [];

        if (status) {
          conditions.push("s.status = ?");
          params.push(status);
        }
        if (kind) {
          conditions.push("s.kind = ?");
          params.push(kind);
        }
        if (senderId) {
          conditions.push("s.sender_id = ?");
          params.push(senderId);
        }
        if (recipientId) {
          conditions.push("s.recipient_id = ?");
          params.push(recipientId);
        }

        if (conditions.length > 0) {
          const where = " WHERE " + conditions.join(" AND ");
          query += where;
          countQuery += where;
        }

        query += " ORDER BY s.created_at DESC LIMIT ? OFFSET ?";

        const [totalRes, listRes] = await Promise.all([
          env.DB.prepare(countQuery)
            .bind(...params)
            .first(),
          env.DB.prepare(query)
            .bind(...params, limit, offset)
            .all(),
        ]);

        const shares = (listRes.results || []).map((r: any) => ({
          ...r,
          addon_ids: r.addon_ids_json
            ? JSON.parse(r.addon_ids_json)
            : undefined,
        }));

        return jsonResponse({
          shares,
          total: Number(totalRes?.total || 0),
          limit,
          offset,
        });
      }

      if (path.startsWith("admin/shares/") && request.method === "DELETE") {
        const shareId = path.slice("admin/shares/".length);
        await env.DB.prepare("DELETE FROM shares WHERE id = ?")
          .bind(shareId)
          .run();
        return jsonResponse({ success: true, deleted_share_id: shareId });
      }

      // Friendships: GET admin/friendships, DELETE admin/friendships (or admin/friendships/:pair)
      if (path === "admin/friendships" && request.method === "GET") {
        const limit = Math.min(
          Math.max(parseInt(url.searchParams.get("limit") || "50", 10), 1),
          100,
        );
        const offset = Math.max(
          parseInt(url.searchParams.get("offset") || "0", 10),
          0,
        );
        const status = url.searchParams.get("status");
        const userId = url.searchParams.get("user_id");

        let query = `
          SELECT f.user_id, u1.handle AS user_handle, u1.display_name AS user_display_name,
                 f.friend_id, u2.handle AS friend_handle, u2.display_name AS friend_display_name,
                 f.status, f.requester_id, f.created_at, f.updated_at
          FROM friendships f
          LEFT JOIN users u1 ON f.user_id = u1.id
          LEFT JOIN users u2 ON f.friend_id = u2.id
        `;
        let countQuery = "SELECT COUNT(*) as total FROM friendships f";
        const conditions: string[] = [];
        const params: any[] = [];

        if (status) {
          conditions.push("f.status = ?");
          params.push(status);
        }
        if (userId) {
          conditions.push("(f.user_id = ? OR f.friend_id = ?)");
          params.push(userId, userId);
        }

        if (conditions.length > 0) {
          const where = " WHERE " + conditions.join(" AND ");
          query += where;
          countQuery += where;
        }

        query += " ORDER BY f.created_at DESC LIMIT ? OFFSET ?";

        const [totalRes, listRes] = await Promise.all([
          env.DB.prepare(countQuery)
            .bind(...params)
            .first(),
          env.DB.prepare(query)
            .bind(...params, limit, offset)
            .all(),
        ]);

        return jsonResponse({
          friendships: listRes.results || [],
          total: Number(totalRes?.total || 0),
          limit,
          offset,
        });
      }

      if (
        (path === "admin/friendships" ||
          path.startsWith("admin/friendships/")) &&
        request.method === "DELETE"
      ) {
        let u1 = url.searchParams.get("user_id") || "";
        let u2 = url.searchParams.get("friend_id") || "";
        if (!u1 && path.startsWith("admin/friendships/")) {
          const pair = path.slice("admin/friendships/".length).split(/[:_]/);
          u1 = pair[0] || "";
          u2 = pair[1] || "";
        }
        if (!u1 || !u2) {
          return jsonResponse({ error: "Missing user_id or friend_id" }, 400);
        }

        await env.DB.prepare(
          "DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)",
        )
          .bind(u1, u2, u2, u1)
          .run();

        return jsonResponse({ success: true });
      }

      // Blocks: GET admin/blocks, DELETE admin/blocks (or admin/blocks/:pair)
      if (path === "admin/blocks" && request.method === "GET") {
        const limit = Math.min(
          Math.max(parseInt(url.searchParams.get("limit") || "50", 10), 1),
          100,
        );
        const offset = Math.max(
          parseInt(url.searchParams.get("offset") || "0", 10),
          0,
        );

        const [totalRes, listRes] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) as total FROM blocks").first(),
          env.DB.prepare(
            `
            SELECT b.blocker_id, u1.handle AS blocker_handle, u1.display_name AS blocker_display_name,
                   b.blocked_id, u2.handle AS blocked_handle, u2.display_name AS blocked_display_name,
                   b.created_at
            FROM blocks b
            LEFT JOIN users u1 ON b.blocker_id = u1.id
            LEFT JOIN users u2 ON b.blocked_id = u2.id
            ORDER BY b.created_at DESC LIMIT ? OFFSET ?
          `,
          )
            .bind(limit, offset)
            .all(),
        ]);

        return jsonResponse({
          blocks: listRes.results || [],
          total: Number(totalRes?.total || 0),
          limit,
          offset,
        });
      }

      if (
        (path === "admin/blocks" || path.startsWith("admin/blocks/")) &&
        request.method === "DELETE"
      ) {
        let blockerId = url.searchParams.get("blocker_id") || "";
        let blockedId = url.searchParams.get("blocked_id") || "";
        if (!blockerId && path.startsWith("admin/blocks/")) {
          const pair = path.slice("admin/blocks/".length).split(/[:_]/);
          blockerId = pair[0] || "";
          blockedId = pair[1] || "";
        }
        if (!blockerId || !blockedId) {
          return jsonResponse(
            { error: "Missing blocker_id or blocked_id" },
            400,
          );
        }

        await env.DB.prepare(
          "DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?",
        )
          .bind(blockerId, blockedId)
          .run();
        return jsonResponse({ success: true });
      }

      // Maintenance: POST admin/maintenance/cleanup, POST admin/maintenance/purge-all
      if (path === "admin/maintenance/cleanup" && request.method === "POST") {
        const now = Date.now();
        const res: any = await env.DB.prepare(
          "DELETE FROM shares WHERE expires_at < ?",
        )
          .bind(now)
          .run();
        const deletedCount =
          typeof res?.meta?.changes === "number" ? res.meta.changes : 0;
        return jsonResponse({
          success: true,
          deleted_count: deletedCount,
          message: "Expired shares cleaned up successfully.",
        });
      }

      if (path === "admin/maintenance/purge-all" && request.method === "POST") {
        const body: any = await request.json().catch(() => ({}));
        if (body.confirm !== "PURGE_ALL") {
          return errorResponse(
            "Confirmation keyword PURGE_ALL required in body",
            400,
            "INVALID_CONFIRMATION",
          );
        }

        // Fetch all user IDs to revoke their hubs
        const allUsers: any = await env.DB.prepare(
          "SELECT id FROM users",
        ).all();
        const userIds: string[] = (allUsers.results || []).map(
          (u: any) => u.id,
        );

        if (typeof env.DB.batch === "function") {
          await env.DB.batch([
            env.DB.prepare("DELETE FROM shares"),
            env.DB.prepare("DELETE FROM friendships"),
            env.DB.prepare("DELETE FROM blocks"),
            env.DB.prepare("DELETE FROM users"),
          ]);
        } else {
          await env.DB.prepare("DELETE FROM shares").run();
          await env.DB.prepare("DELETE FROM friendships").run();
          await env.DB.prepare("DELETE FROM blocks").run();
          await env.DB.prepare("DELETE FROM users").run();
        }

        // Revoke all hubs
        if (env.NOTIFICATION_HUB && userIds.length > 0) {
          await Promise.allSettled(
            userIds.map((uid) => {
              const doId = env.NOTIFICATION_HUB.idFromName(uid);
              const hub = env.NOTIFICATION_HUB.get(doId);
              return hub.fetch("http://internal/revoke", { method: "POST" });
            }),
          );
        }

        return jsonResponse({
          success: true,
          message: "All database tables purged successfully.",
        });
      }

      return jsonResponse({ error: "Admin endpoint not found: " + path }, 404);
    }

    // Authenticate all remaining endpoints via unified auth (Better Auth session/bearer OR legacy social Bearer token)
    const authHeader = request.headers.get("Authorization");
    const cookieHeader = request.headers.get("Cookie");
    if (
      (!authHeader || !authHeader.startsWith("Bearer ")) &&
      (!cookieHeader || !cookieHeader.includes("better-auth"))
    ) {
      return jsonResponse({ error: "Unauthorized: Missing Bearer token" }, 401);
    }

    const authCtx = await resolveAuthContext(request, env);
    if (!authCtx) {
      return jsonResponse({ error: "Unauthorized: Invalid token" }, 401);
    }

    const currentUser: any = await env.DB.prepare(
      "SELECT id, handle, display_name, email, email_verified, privacy_mode, discoverability_mode, sharing_mode, last_active_at, created_at, updated_at FROM users WHERE id = ?",
    )
      .bind(authCtx.userId)
      .first();

    if (!currentUser) {
      return jsonResponse({ error: "Unauthorized: Invalid token" }, 401);
    }

    // Throttled activity tracking (once every 24 hours per active user)
    const now = Date.now();
    if (
      !currentUser.last_active_at ||
      now - currentUser.last_active_at > 86_400_000
    ) {
      const touchPromise = env.DB.prepare(
        "UPDATE users SET last_active_at = ?, dormancy_warned_at = NULL WHERE id = ?",
      )
        .bind(now, currentUser.id)
        .run()
        .catch((err: any) =>
          console.error("Failed to update last_active_at:", err),
        );
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(touchPromise);
      }
    }

    currentUser.email_verified = Boolean(currentUser.email_verified);
    currentUser.discoverability_mode =
      currentUser.discoverability_mode || currentUser.privacy_mode || "public";
    currentUser.sharing_mode =
      currentUser.sharing_mode || currentUser.privacy_mode || "public";

    // 2. Profile: GET users/me, PATCH users/me, DELETE users/me
    if (path === "users/me") {
      if (request.method === "GET") {
        return jsonResponse(currentUser);
      }
      if (request.method === "PATCH") {
        const body: any = await request.json().catch(() => ({}));
        let newHandle = currentUser.handle;
        if (typeof body.handle === "string") {
          const rawHandle = body.handle.trim().replace(/^@/, "");
          if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(rawHandle)) {
            return errorResponse(
              "Handle must be 3-24 characters containing letters, numbers, dots, hyphens, or underscores",
              400,
              "INVALID_HANDLE",
            );
          }
          const existing: any = await env.DB.prepare(
            "SELECT id FROM users WHERE handle = ? AND id != ?",
          )
            .bind(rawHandle, currentUser.id)
            .first();
          if (existing) {
            return errorResponse(
              "Handle is already taken",
              409,
              "HANDLE_TAKEN",
            );
          }
          newHandle = rawHandle;
        }

        let newEmail = currentUser.email;
        let newEmailVerified = currentUser.email_verified ? 1 : 0;
        if (body.email !== undefined) {
          newEmail =
            typeof body.email === "string" && body.email.trim()
              ? body.email.trim().toLowerCase()
              : null;
          if (newEmail !== currentUser.email) {
            newEmailVerified = 0;
          }
          if (newEmail) {
            const existingEmail: any = await env.DB.prepare(
              "SELECT id FROM users WHERE email = ? AND id != ?",
            )
              .bind(newEmail, currentUser.id)
              .first();
            if (existingEmail) {
              return errorResponse(
                "Email is already taken",
                409,
                "EMAIL_TAKEN",
              );
            }
          }
        }

        const newDisplayName =
          typeof body.display_name === "string" && body.display_name.trim()
            ? body.display_name.trim().slice(0, 64)
            : currentUser.display_name;
        const newDiscoverability = [
          "public",
          "friends_only",
          "private",
        ].includes(body.discoverability_mode)
          ? body.discoverability_mode
          : ["public", "friends_only", "private"].includes(body.privacy_mode)
            ? body.privacy_mode
            : currentUser.discoverability_mode ||
              currentUser.privacy_mode ||
              "public";
        const newSharing = ["public", "friends_only", "private"].includes(
          body.sharing_mode,
        )
          ? body.sharing_mode
          : ["public", "friends_only", "private"].includes(body.privacy_mode)
            ? body.privacy_mode
            : currentUser.sharing_mode || currentUser.privacy_mode || "public";
        const newPrivacy = newSharing;
        const patchNow = Date.now();

        try {
          await env.DB.prepare(
            "UPDATE users SET handle = ?, display_name = ?, email = ?, email_verified = ?, privacy_mode = ?, discoverability_mode = ?, sharing_mode = ?, updated_at = ? WHERE id = ?",
          )
            .bind(
              newHandle,
              newDisplayName,
              newEmail,
              newEmailVerified,
              newPrivacy,
              newDiscoverability,
              newSharing,
              patchNow,
              currentUser.id,
            )
            .run();
        } catch (err: any) {
          if (err.message && err.message.includes("UNIQUE")) {
            return errorResponse(
              "Handle or email is already taken",
              409,
              "CONFLICT",
            );
          }
          return errorResponse(
            "Failed to update profile",
            500,
            "INTERNAL_ERROR",
          );
        }

        // Auto-dispatch email verification if email provided and unverified
        if (
          body.email !== undefined &&
          newEmail &&
          (newEmail !== currentUser.email || !newEmailVerified)
        ) {
          try {
            const codeNum = 100000 + Math.floor(Math.random() * 900000);
            const code = String(codeNum);
            const codeHash = await hashToken(code);
            const expiresAt = patchNow + 15 * 60 * 1000;
            const codeId = crypto.randomUUID();

            await env.DB.prepare(
              "DELETE FROM recovery_codes WHERE user_id = ? AND purpose = ?",
            )
              .bind(currentUser.id, "verify_email")
              .run();

            await env.DB.prepare(
              "INSERT INTO recovery_codes (id, user_id, purpose, code_hash, attempts, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
              .bind(
                codeId,
                currentUser.id,
                "verify_email",
                codeHash,
                0,
                patchNow,
                expiresAt,
              )
              .run();

            const sendVerification = async () => {
              try {
                const emailData = buildEmailVerificationEmail(
                  newHandle,
                  code,
                  currentUser.id,
                );
                const emailResult = await sendTransactionalEmail(env, {
                  to: newEmail,
                  ...emailData,
                });
                if (!emailResult.success) {
                  console.error(
                    "Failed to send verification email on profile update:",
                    emailResult.error,
                  );
                }
              } catch (err: any) {
                console.error(
                  "Error dispatching verification email on profile update:",
                  err,
                );
              }
            };

            if (ctx && typeof ctx.waitUntil === "function") {
              ctx.waitUntil(sendVerification());
            } else {
              await sendVerification();
            }
          } catch (err: any) {
            console.error(
              "Failed to initialize verification email on profile update:",
              err,
            );
          }
        }

        return jsonResponse({
          ...currentUser,
          handle: newHandle,
          display_name: newDisplayName,
          email: newEmail,
          email_verified: Boolean(newEmailVerified),
          privacy_mode: newPrivacy,
          discoverability_mode: newDiscoverability,
          sharing_mode: newSharing,
          updated_at: patchNow,
        });
      }
      if (request.method === "DELETE") {
        const userId = currentUser.id;
        if (typeof env.DB.batch === "function") {
          await env.DB.batch([
            env.DB.prepare(
              "DELETE FROM shares WHERE sender_id = ? OR recipient_id = ?",
            ).bind(userId, userId),
            env.DB.prepare(
              "DELETE FROM friendships WHERE user_id = ? OR friend_id = ?",
            ).bind(userId, userId),
            env.DB.prepare(
              "DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?",
            ).bind(userId, userId),
            env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?").bind(
              userId,
            ),
            env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId),
          ]);
        } else {
          await env.DB.prepare(
            "DELETE FROM shares WHERE sender_id = ? OR recipient_id = ?",
          )
            .bind(userId, userId)
            .run();
          await env.DB.prepare(
            "DELETE FROM friendships WHERE user_id = ? OR friend_id = ?",
          )
            .bind(userId, userId)
            .run();
          await env.DB.prepare(
            "DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?",
          )
            .bind(userId, userId)
            .run();
          await env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?")
            .bind(userId)
            .run();
          await env.DB.prepare("DELETE FROM users WHERE id = ?")
            .bind(userId)
            .run();
        }

        if (env.NOTIFICATION_HUB) {
          try {
            const doId = env.NOTIFICATION_HUB.idFromName(userId);
            const hub = env.NOTIFICATION_HUB.get(doId);
            await hub.fetch("http://internal/revoke", { method: "POST" });
          } catch (e) {
            console.warn("Failed to notify hub of account deletion", e);
          }
        }

        return jsonResponse({
          success: true,
          deleted_user_id: userId,
          message:
            "Your social profile and all associated data have been permanently deleted.",
        });
      }
    }

    // 2a-1. Device Session Sign-Out: POST users/me/logout
    if (path === "users/me/logout" && request.method === "POST") {
      const authHdr = request.headers.get("Authorization") || "";
      if (authHdr.startsWith("Bearer ")) {
        const callerToken = authHdr.slice("Bearer ".length).trim();
        if (callerToken) {
          const callerHash = await hashToken(callerToken);
          try {
            await env.DB.prepare(
              "DELETE FROM user_sessions WHERE token_hash = ? AND user_id = ?",
            )
              .bind(callerHash, currentUser.id)
              .run();
          } catch {}
        }
      }
      return jsonResponse({ success: true });
    }

    // 2a-2. Master Key Rotation: POST users/me/rotate-token
    if (path === "users/me/rotate-token" && request.method === "POST") {
      const tokenBytes = new Uint8Array(32);
      crypto.getRandomValues(tokenBytes);
      const newToken = Array.from(tokenBytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      const newTokenHash = await hashToken(newToken);
      const rotateNow = Date.now();

      await env.DB.prepare(
        "UPDATE users SET token_hash = ?, updated_at = ? WHERE id = ?",
      )
        .bind(newTokenHash, rotateNow, currentUser.id)
        .run();

      try {
        await env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ?")
          .bind(currentUser.id)
          .run();
      } catch {}

      if (env.NOTIFICATION_HUB) {
        try {
          const doId = env.NOTIFICATION_HUB.idFromName(currentUser.id);
          const hub = env.NOTIFICATION_HUB.get(doId);
          await hub.fetch("http://internal/revoke", { method: "POST" });
        } catch {}
      }

      return jsonResponse({
        user: {
          ...currentUser,
          updated_at: rotateNow,
        },
        token: newToken,
      });
    }

    // 2b. Request Email Verification: POST users/verify-email/request
    if (path === "users/verify-email/request" && request.method === "POST") {
      if (!currentUser.email) {
        return jsonResponse(
          {
            error:
              "No email address configured on your profile. Please set an email address first.",
          },
          400,
        );
      }

      if (!checkRateLimit(`ver_ip:${clientIP}`, 5, 3600)) {
        return jsonResponse(
          {
            error:
              "Too many verification requests from this IP. Please wait before trying again.",
          },
          429,
        );
      }

      if (!checkRateLimit(`ver_user:${currentUser.id}`, 1, 60)) {
        return jsonResponse(
          {
            error:
              "Please wait 60 seconds before requesting another verification email.",
          },
          429,
        );
      }

      if (!checkRateLimit(`ver_req:${currentUser.id}`, 5, 3600)) {
        return jsonResponse(
          {
            error: "Too many verification requests. Please wait a few minutes.",
          },
          429,
        );
      }

      // Generate cryptographically secure 6-digit numeric OTP
      const code = generateSecureCode(6);
      const codeHash = await hashToken(code);
      const reqNow = Date.now();
      const expiresAt = reqNow + 15 * 60 * 1000;

      await env.DB.prepare(
        "DELETE FROM recovery_codes WHERE user_id = ? AND purpose = ?",
      )
        .bind(currentUser.id, "verify_email")
        .run();

      const codeId = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO recovery_codes (id, user_id, purpose, code_hash, attempts, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
        .bind(
          codeId,
          currentUser.id,
          "verify_email",
          codeHash,
          0,
          reqNow,
          expiresAt,
        )
        .run();

      const emailData = buildEmailVerificationEmail(
        currentUser.handle,
        code,
        currentUser.id,
      );
      const emailResult = await sendTransactionalEmail(env, {
        to: currentUser.email,
        ...emailData,
      });

      if (!emailResult.success) {
        console.error("Failed to send verification email:", emailResult.error);
      }

      return jsonResponse({
        success: true,
        message: "A verification code has been sent to your email address.",
      });
    }

    // 2c. Confirm Email Verification: POST users/verify-email/confirm
    if (path === "users/verify-email/confirm" && request.method === "POST") {
      let body: any;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }

      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (!code) {
        return jsonResponse({ error: "Verification code is required" }, 400);
      }

      const activeCode: any = await env.DB.prepare(
        "SELECT id, code_hash, attempts, expires_at FROM recovery_codes WHERE user_id = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1",
      )
        .bind(currentUser.id, "verify_email")
        .first();

      const confirmNow = Date.now();
      if (!activeCode || activeCode.expires_at < confirmNow) {
        return jsonResponse(
          {
            error:
              "Verification code has expired or was not requested. Please request a new code.",
          },
          400,
        );
      }

      if (activeCode.attempts >= 5) {
        await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
          .bind(activeCode.id)
          .run();
        return jsonResponse(
          {
            error:
              "Too many failed attempts. Please request a new verification code.",
          },
          400,
        );
      }

      const incomingCodeHash = await hashToken(code);
      const isHashValid = await timingSafeEqualStr(
        incomingCodeHash,
        activeCode.code_hash,
      );
      if (!isHashValid) {
        const nextAttempts = activeCode.attempts + 1;
        if (nextAttempts >= 5) {
          await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
            .bind(activeCode.id)
            .run();
          return jsonResponse(
            {
              error:
                "Too many failed attempts. Please request a new verification code.",
            },
            400,
          );
        }
        await env.DB.prepare(
          "UPDATE recovery_codes SET attempts = ? WHERE id = ?",
        )
          .bind(nextAttempts, activeCode.id)
          .run();
        return jsonResponse(
          { error: "Invalid verification code. Please try again." },
          400,
        );
      }

      await env.DB.prepare("DELETE FROM recovery_codes WHERE id = ?")
        .bind(activeCode.id)
        .run();
      await env.DB.prepare(
        "UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?",
      )
        .bind(confirmNow, currentUser.id)
        .run();

      currentUser.email_verified = true;
      currentUser.updated_at = confirmNow;
      return jsonResponse({
        success: true,
        user: currentUser,
      });
    }

    // 3. User Discovery Search: GET users/search?q={query}
    if (path === "users/search" && request.method === "GET") {
      if (!checkRateLimit(`search:${currentUser.id}`, 30, 60)) {
        return jsonResponse({ error: "Rate limit exceeded" }, 429);
      }

      const rawQ = (url.searchParams.get("q") || "").trim().replace(/^@/, "");
      if (!rawQ || rawQ.length < 2) {
        return jsonResponse({ users: [] });
      }

      // Escape SQL LIKE wildcard characters (_, %)
      const escapedQ = rawQ.replace(/([%_\\])/g, "\\$1");
      const q = rawQ;

      const results = await env.DB.prepare(
        `SELECT u.id, u.handle, u.display_name, u.privacy_mode, u.discoverability_mode, u.sharing_mode,
                EXISTS(SELECT 1 FROM friendships f WHERE f.user_id = ? AND f.friend_id = u.id AND f.status = 'accepted') AS is_friend
         FROM users u
         WHERE u.id != ?
           AND (
             u.discoverability_mode = 'public'
             OR (u.discoverability_mode = 'friends_only' AND EXISTS(SELECT 1 FROM friendships f2 WHERE f2.user_id = ? AND f2.friend_id = u.id AND f2.status = 'accepted'))
             OR (u.discoverability_mode IS NULL AND u.privacy_mode != 'private')
           )
           AND (u.handle = ? OR u.handle LIKE ? || '%' ESCAPE '\\' OR u.display_name LIKE ? || '%' ESCAPE '\\' OR u.handle LIKE '%' || ? || '%' ESCAPE '\\' OR u.display_name LIKE '%' || ? || '%' ESCAPE '\\' OR u.id = ?)
           AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = ?))
         ORDER BY
           CASE
             WHEN u.handle = ? THEN 1
             WHEN u.handle LIKE ? || '%' ESCAPE '\\' THEN 2
             ELSE 3
           END,
           u.handle ASC
         LIMIT 20`,
      )
        .bind(
          currentUser.id,
          currentUser.id,
          currentUser.id,
          q,
          escapedQ,
          escapedQ,
          escapedQ,
          escapedQ,
          q,
          currentUser.id,
          currentUser.id,
          currentUser.id,
          currentUser.id,
          q,
          escapedQ,
        )
        .all();

      return jsonResponse({
        users: (results.results || []).map((r: any) => ({
          id: r.id,
          handle: r.handle,
          display_name: r.display_name,
          privacy_mode: r.privacy_mode,
          discoverability_mode:
            r.discoverability_mode || r.privacy_mode || "public",
          sharing_mode: r.sharing_mode || r.privacy_mode || "public",
          is_friend: Boolean(r.is_friend),
        })),
      });
    }

    // 4. Send Share: POST social/share
    if (path === "social/share" && request.method === "POST") {
      if (!checkRateLimit(`share:${currentUser.id}`, 10, 60)) {
        return jsonResponse({ error: "Share rate limit exceeded" }, 429);
      }

      const body: any = await request.json().catch(() => ({}));
      const recipientId =
        typeof body.recipient_id === "string" ? body.recipient_id.trim() : "";
      const kind = body.kind === "list" ? "list" : "addon";
      const addonId =
        typeof body.addon_id === "string"
          ? body.addon_id.trim().slice(0, 100)
          : null;
      const addonIds = Array.isArray(body.addon_ids)
        ? body.addon_ids
            .map((s: any) => String(s).trim().slice(0, 100))
            .filter(Boolean)
            .slice(0, 200)
        : null;
      const message =
        typeof body.message === "string"
          ? body.message.trim().slice(0, 280)
          : "";

      if (!recipientId) {
        return jsonResponse({ error: "Missing recipient_id" }, 400);
      }
      if (kind === "addon" && !addonId) {
        return jsonResponse({ error: "Missing addon_id" }, 400);
      }
      if (kind === "list" && (!addonIds || addonIds.length === 0)) {
        return jsonResponse({ error: "Missing addon_ids" }, 400);
      }

      // Check recipient privacy & blocks
      const recipient: any = await env.DB.prepare(
        `SELECT id, privacy_mode, discoverability_mode, sharing_mode,
                EXISTS(SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ? AND status = 'accepted') AS is_friend,
                EXISTS(SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)) AS is_blocked
         FROM users WHERE id = ?`,
      )
        .bind(
          recipientId,
          currentUser.id,
          currentUser.id,
          recipientId,
          recipientId,
          currentUser.id,
          recipientId,
        )
        .first();

      if (!recipient) {
        return jsonResponse({ error: "Recipient not found" }, 404);
      }
      if (recipient.is_blocked) {
        return jsonResponse({ error: "Unable to share with this user" }, 403);
      }
      const recipientSharing =
        recipient.sharing_mode || recipient.privacy_mode || "public";
      if (recipientSharing === "private") {
        return jsonResponse({ error: "This user does not accept shares" }, 403);
      }
      if (recipientSharing === "friends_only" && !recipient.is_friend) {
        return jsonResponse(
          { error: "This user only accepts shares from friends" },
          403,
        );
      }

      const shareId = crypto.randomUUID();
      const now = Date.now();
      const expiresAt = now + 30 * 86400 * 1000; // 30-day data retention
      const addonIdsJson = addonIds ? JSON.stringify(addonIds) : null;

      await env.DB.prepare(
        `INSERT INTO shares (id, sender_id, recipient_id, kind, addon_id, addon_ids_json, message, status, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'unread', ?, ?)`,
      )
        .bind(
          shareId,
          currentUser.id,
          recipientId,
          kind,
          addonId,
          addonIdsJson,
          message,
          now,
          expiresAt,
        )
        .run();

      const notification = {
        id: shareId,
        sender_id: currentUser.id,
        sender_handle: currentUser.handle,
        sender_display_name: currentUser.display_name,
        recipient_id: recipientId,
        kind,
        addon_id: addonId || undefined,
        addon_ids: addonIds || undefined,
        message,
        status: "unread",
        created_at: now,
        expires_at: expiresAt,
      };

      // Push real-time event to recipient's Durable Object
      if (env.NOTIFICATION_HUB) {
        try {
          const doId = env.NOTIFICATION_HUB.idFromName(recipientId);
          const hub = env.NOTIFICATION_HUB.get(doId);
          await hub.fetch("http://internal/notify", {
            method: "POST",
            body: JSON.stringify({
              id: crypto.randomUUID(),
              type: "share:received",
              notification,
              timestamp: now,
            }),
          });
        } catch {
          // If DO push fails, notification is safely stored in D1
        }
      }

      return jsonResponse(notification, 201);
    }

    // 5. Notifications Inbox: GET, PATCH, DELETE
    if (path === "social/notifications") {
      if (request.method === "GET") {
        const now = Date.now();
        const records = await env.DB.prepare(
          `SELECT s.id, s.sender_id, u.handle AS sender_handle, u.display_name AS sender_display_name,
                  s.recipient_id, s.kind, s.addon_id, s.addon_ids_json, s.message, s.status, s.created_at, s.expires_at
           FROM shares s
           JOIN users u ON s.sender_id = u.id
           WHERE s.recipient_id = ? AND s.expires_at > ?
           ORDER BY s.created_at DESC LIMIT 100`,
        )
          .bind(currentUser.id, now)
          .all();

        const notifications = (records.results || []).map((r: any) => ({
          id: r.id,
          sender_id: r.sender_id,
          sender_handle: r.sender_handle,
          sender_display_name: r.sender_display_name,
          recipient_id: r.recipient_id,
          kind: r.kind,
          addon_id: r.addon_id || undefined,
          addon_ids: r.addon_ids_json
            ? JSON.parse(r.addon_ids_json)
            : undefined,
          message: r.message || "",
          status: r.status,
          created_at: r.created_at,
          expires_at: r.expires_at,
        }));

        return jsonResponse({ notifications });
      }
    }

    if (path.startsWith("social/notifications/")) {
      const shareId = decodeURIComponent(
        path.slice("social/notifications/".length),
      );
      if (request.method === "PATCH") {
        const body: any = await request.json().catch(() => ({}));
        const status = ["read", "installed", "dismissed"].includes(body.status)
          ? body.status
          : "read";
        await env.DB.prepare(
          "UPDATE shares SET status = ? WHERE id = ? AND recipient_id = ?",
        )
          .bind(status, shareId, currentUser.id)
          .run();
        return jsonResponse({ success: true, status });
      }
      if (request.method === "DELETE") {
        await env.DB.prepare(
          "DELETE FROM shares WHERE id = ? AND recipient_id = ?",
        )
          .bind(shareId, currentUser.id)
          .run();
        return jsonResponse({ success: true });
      }
    }

    // 6. Real-Time Stream (WebSocket or SSE): GET social/notifications/stream
    if (path === "social/notifications/stream") {
      if (env.NOTIFICATION_HUB) {
        const doId = env.NOTIFICATION_HUB.idFromName(currentUser.id);
        const hub = env.NOTIFICATION_HUB.get(doId);
        return hub.fetch(request);
      }

      // Fallback (e.g. unit tests without durable object): SSE text/event-stream
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      writer.write(encoder.encode("data: ping\n\n"));

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 7. Friends Lifecycle: GET/POST/DELETE social/friends
    if (path === "social/friends") {
      if (request.method === "GET") {
        const friends = await env.DB.prepare(
          `SELECT u.id, u.handle, u.display_name, u.privacy_mode, u.discoverability_mode, u.sharing_mode, 1 as is_friend
           FROM friendships f
           JOIN users u ON f.friend_id = u.id
           WHERE f.user_id = ? AND f.status = 'accepted'`,
        )
          .bind(currentUser.id)
          .all();

        const incoming = await env.DB.prepare(
          `SELECT u.id as user_id, u.handle, u.display_name, f.created_at
           FROM friendships f
           JOIN users u ON f.requester_id = u.id
           WHERE f.friend_id = ? AND f.status = 'pending' AND f.requester_id != ?`,
        )
          .bind(currentUser.id, currentUser.id)
          .all();

        const outgoing = await env.DB.prepare(
          `SELECT u.id as user_id, u.handle, u.display_name, f.created_at
           FROM friendships f
           JOIN users u ON f.friend_id = u.id
           WHERE f.requester_id = ? AND f.status = 'pending' AND f.friend_id != ?`,
        )
          .bind(currentUser.id, currentUser.id)
          .all();

        const blocked = await env.DB.prepare(
          `SELECT u.id, u.handle, u.display_name, u.privacy_mode, u.discoverability_mode, u.sharing_mode, 0 as is_friend
           FROM blocks b
           JOIN users u ON b.blocked_id = u.id
           WHERE b.blocker_id = ?`,
        )
          .bind(currentUser.id)
          .all();

        return jsonResponse({
          friends: (friends.results || []).map((r: any) => ({
            ...r,
            discoverability_mode:
              r.discoverability_mode || r.privacy_mode || "public",
            sharing_mode: r.sharing_mode || r.privacy_mode || "public",
            is_friend: Boolean(r.is_friend),
          })),
          incoming_requests: incoming.results || [],
          outgoing_requests: outgoing.results || [],
          blocked_users: (blocked.results || []).map((r: any) => ({
            ...r,
            discoverability_mode:
              r.discoverability_mode || r.privacy_mode || "public",
            sharing_mode: r.sharing_mode || r.privacy_mode || "public",
            is_friend: Boolean(r.is_friend),
          })),
        });
      }
    }

    if (path === "social/friends/request" && request.method === "POST") {
      if (!checkRateLimit(`freq:${currentUser.id}`, 20, 60)) {
        return jsonResponse(
          { error: "Friend request rate limit exceeded" },
          429,
        );
      }

      const body: any = await request.json().catch(() => ({}));
      const targetId =
        typeof body.user_id === "string" ? body.user_id.trim() : "";
      if (!targetId || targetId === currentUser.id) {
        return jsonResponse({ error: "Invalid target user" }, 400);
      }

      // Check target existence & discoverability
      const targetUser: any = await env.DB.prepare(
        "SELECT id, discoverability_mode, privacy_mode FROM users WHERE id = ?",
      )
        .bind(targetId)
        .first();
      if (!targetUser) {
        return errorResponse("User not found", 404, "USER_NOT_FOUND");
      }

      const targetDiscoverability =
        targetUser.discoverability_mode || targetUser.privacy_mode || "public";
      if (targetDiscoverability === "private") {
        return errorResponse(
          "Unable to send friend request to this user",
          403,
          "USER_PRIVATE",
        );
      }

      // Check if blocked in either direction
      const blockCheck = await env.DB.prepare(
        "SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)",
      )
        .bind(currentUser.id, targetId, targetId, currentUser.id)
        .first();
      if (blockCheck) {
        return errorResponse(
          "Unable to send friend request to this user",
          403,
          "BLOCKED",
        );
      }

      // Check if friendship is already accepted (prevent downgrading accepted friendship back to pending)
      const existingFriendship: any = await env.DB.prepare(
        "SELECT status FROM friendships WHERE user_id = ? AND friend_id = ?",
      )
        .bind(currentUser.id, targetId)
        .first();

      if (existingFriendship?.status === "accepted") {
        return jsonResponse({ success: true, message: "Already friends" });
      }

      const now = Date.now();
      await env.DB.prepare(
        `INSERT OR REPLACE INTO friendships (user_id, friend_id, status, requester_id, created_at, updated_at)
         VALUES (?, ?, 'pending', ?, ?, ?)`,
      )
        .bind(currentUser.id, targetId, currentUser.id, now, now)
        .run();

      await env.DB.prepare(
        `INSERT OR REPLACE INTO friendships (user_id, friend_id, status, requester_id, created_at, updated_at)
         VALUES (?, ?, 'pending', ?, ?, ?)`,
      )
        .bind(targetId, currentUser.id, currentUser.id, now, now)
        .run();

      // Push real-time event to recipient's Durable Object
      if (env.NOTIFICATION_HUB) {
        try {
          const doId = env.NOTIFICATION_HUB.idFromName(targetId);
          const hub = env.NOTIFICATION_HUB.get(doId);
          await hub.fetch("http://internal/notify", {
            method: "POST",
            body: JSON.stringify({
              id: crypto.randomUUID(),
              type: "friend:request",
              sender: {
                id: currentUser.id,
                handle: currentUser.handle,
                display_name: currentUser.display_name,
                privacy_mode: currentUser.privacy_mode,
                discoverability_mode:
                  currentUser.discoverability_mode ||
                  currentUser.privacy_mode ||
                  "public",
                sharing_mode:
                  currentUser.sharing_mode ||
                  currentUser.privacy_mode ||
                  "public",
                is_friend: false,
              },
              timestamp: now,
            }),
          });
        } catch (e) {
          console.warn(
            "Failed to push real-time friend:request event to hub",
            e,
          );
        }
      }

      return jsonResponse({ success: true });
    }

    if (path === "social/friends/respond" && request.method === "POST") {
      const body: any = await request.json().catch(() => ({}));
      const requesterId =
        typeof body.requester_id === "string" ? body.requester_id.trim() : "";
      if (!requesterId || requesterId === currentUser.id) {
        return jsonResponse({ error: "Invalid requester user" }, 400);
      }

      // Check if blocked in either direction
      const blockCheck = await env.DB.prepare(
        "SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)",
      )
        .bind(currentUser.id, requesterId, requesterId, currentUser.id)
        .first();
      if (blockCheck) {
        return errorResponse(
          "Unable to respond to friend request from this user",
          403,
          "BLOCKED",
        );
      }

      // Validate that an incoming pending friend request actually exists from requesterId to currentUser
      const pendingRequest = await env.DB.prepare(
        "SELECT status, requester_id FROM friendships WHERE user_id = ? AND friend_id = ? AND status = 'pending' AND requester_id = ?",
      )
        .bind(currentUser.id, requesterId, requesterId)
        .first();

      if (!pendingRequest) {
        return errorResponse(
          "No pending friend request found from this user",
          404,
          "NO_PENDING_REQUEST",
        );
      }

      const accept = Boolean(body.accept);
      const now = Date.now();

      if (accept) {
        await env.DB.prepare(
          `INSERT OR REPLACE INTO friendships (user_id, friend_id, status, requester_id, created_at, updated_at)
           VALUES (?, ?, 'accepted', ?, ?, ?)`,
        )
          .bind(currentUser.id, requesterId, requesterId, now, now)
          .run();

        await env.DB.prepare(
          `INSERT OR REPLACE INTO friendships (user_id, friend_id, status, requester_id, created_at, updated_at)
           VALUES (?, ?, 'accepted', ?, ?, ?)`,
        )
          .bind(requesterId, currentUser.id, requesterId, now, now)
          .run();

        // Push real-time event to original requester's Durable Object
        if (env.NOTIFICATION_HUB) {
          try {
            const doId = env.NOTIFICATION_HUB.idFromName(requesterId);
            const hub = env.NOTIFICATION_HUB.get(doId);
            await hub.fetch("http://internal/notify", {
              method: "POST",
              body: JSON.stringify({
                id: crypto.randomUUID(),
                type: "friend:accepted",
                sender: {
                  id: currentUser.id,
                  handle: currentUser.handle,
                  display_name: currentUser.display_name,
                  privacy_mode: currentUser.privacy_mode,
                  discoverability_mode:
                    currentUser.discoverability_mode ||
                    currentUser.privacy_mode ||
                    "public",
                  sharing_mode:
                    currentUser.sharing_mode ||
                    currentUser.privacy_mode ||
                    "public",
                  is_friend: true,
                },
                timestamp: now,
              }),
            });
          } catch (e) {
            console.warn(
              "Failed to push real-time friend:accepted event to hub",
              e,
            );
          }
        }
      } else {
        await env.DB.prepare(
          `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
        )
          .bind(currentUser.id, requesterId, requesterId, currentUser.id)
          .run();
      }

      return jsonResponse({ success: true, accepted: accept });
    }

    if (path.startsWith("social/friends/") && request.method === "DELETE") {
      const friendId = decodeURIComponent(path.slice("social/friends/".length));
      await env.DB.prepare(
        `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
      )
        .bind(currentUser.id, friendId, friendId, currentUser.id)
        .run();
      return jsonResponse({ success: true });
    }

    // 8. Blocks: POST social/blocks, DELETE social/blocks/:id
    if (path === "social/blocks" && request.method === "POST") {
      const body: any = await request.json().catch(() => ({}));
      const targetId =
        typeof body.user_id === "string" ? body.user_id.trim() : "";
      if (!targetId || targetId === currentUser.id) {
        return jsonResponse({ error: "Invalid target user" }, 400);
      }
      const now = Date.now();
      await env.DB.prepare(
        "INSERT OR REPLACE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)",
      )
        .bind(currentUser.id, targetId, now)
        .run();

      // Remove any existing friendships
      await env.DB.prepare(
        `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`,
      )
        .bind(currentUser.id, targetId, targetId, currentUser.id)
        .run();

      // Immediately purge any shares sent from the blocked user to current user
      await env.DB.prepare(
        "DELETE FROM shares WHERE sender_id = ? AND recipient_id = ?",
      )
        .bind(targetId, currentUser.id)
        .run();

      return jsonResponse({ success: true });
    }

    if (path.startsWith("social/blocks/") && request.method === "DELETE") {
      const targetId = decodeURIComponent(path.slice("social/blocks/".length));
      await env.DB.prepare(
        "DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?",
      )
        .bind(currentUser.id, targetId)
        .run();
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: "Endpoint not found: " + path }, 404);
  },

  // Daily cron trigger for share cleanup, dormancy warnings & account expiration
  async scheduled(event: any, env: Env, ctx: any) {
    const now = Date.now();

    // 1. Purge expired shares
    await env.DB.prepare("DELETE FROM shares WHERE expires_at < ?")
      .bind(now)
      .run();

    // 2. Purge expired recovery & verification codes
    await env.DB.prepare("DELETE FROM recovery_codes WHERE expires_at < ?")
      .bind(now)
      .run();

    // 3. Send dormancy warnings to users inactive >= DORMANCY_WARN_DAYS (default 335 days)
    const warnDays = parseInt(env.DORMANCY_WARN_DAYS || "335", 10);
    const expireDays = parseInt(env.DORMANCY_EXPIRE_DAYS || "365", 10);
    const warnThreshold = now - warnDays * 86_400_000;
    const daysRemaining = Math.max(1, expireDays - warnDays);

    const warnUsersRes: any = await env.DB.prepare(
      "SELECT id, handle, email FROM users WHERE last_active_at > 0 AND last_active_at < ? AND dormancy_warned_at IS NULL AND email IS NOT NULL",
    )
      .bind(warnThreshold)
      .all();

    const warnUsers = warnUsersRes?.results || [];
    for (const u of warnUsers) {
      const emailData = buildDormancyWarningEmail(u.handle, daysRemaining);
      await sendTransactionalEmail(env, {
        to: u.email,
        ...emailData,
      });
      await env.DB.prepare(
        "UPDATE users SET dormancy_warned_at = ? WHERE id = ?",
      )
        .bind(now, u.id)
        .run();
    }

    // 4. Reclaim handles of users inactive >= DORMANCY_EXPIRE_DAYS (default 365 days)
    // If user has email, requires that dormancy_warned_at was recorded at least 30 days ago
    const expireThreshold = now - expireDays * 86_400_000;
    const thirtyDaysAgo = now - 30 * 86_400_000;

    const expiredUsersRes: any = await env.DB.prepare(
      "SELECT id, handle FROM users WHERE last_active_at > 0 AND last_active_at < ? AND (email IS NULL OR (dormancy_warned_at IS NOT NULL AND dormancy_warned_at < ?))",
    )
      .bind(expireThreshold, thirtyDaysAgo)
      .all();

    const expiredUsers = expiredUsersRes?.results || [];
    for (const u of expiredUsers) {
      await env.DB.prepare(
        "DELETE FROM shares WHERE sender_id = ? OR recipient_id = ?",
      )
        .bind(u.id, u.id)
        .run();
      await env.DB.prepare(
        "DELETE FROM friendships WHERE user_id = ? OR friend_id = ?",
      )
        .bind(u.id, u.id)
        .run();
      await env.DB.prepare(
        "DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?",
      )
        .bind(u.id, u.id)
        .run();
      await env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?")
        .bind(u.id)
        .run();
      await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(u.id).run();

      if (env.NOTIFICATION_HUB) {
        try {
          const doId = env.NOTIFICATION_HUB.idFromName(u.id);
          const hub = env.NOTIFICATION_HUB.get(doId);
          await hub.fetch("http://internal/revoke", { method: "POST" });
        } catch {}
      }
    }

    // 5. Synchronize weekly rotating vendors (Golden, Luxury, Infinite Archive, Tel Var, Scribing)
    try {
      if (!(await isPurgeHoldActive(env.DB))) {
        await syncAllVendors(env, (env as any).FETCH || fetch);
      }
    } catch (err) {
      console.error("Scheduled vendor sync failed:", err);
    }
  },
};
