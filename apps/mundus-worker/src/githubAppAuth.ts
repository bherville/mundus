import type { Env } from "./types";

interface CachedInstallationToken {
  cacheKey: string;
  token: string;
  expiresAtMs: number;
}

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const DEFAULT_TOKEN_TTL_MS = 55 * 60 * 1000;

let cachedInstallationToken: CachedInstallationToken | null = null;

export function clearGitHubAppTokenCache(): void {
  cachedInstallationToken = null;
}

export function isGitHubFeedbackConfigured(env: Env): boolean {
  const hasAppConfig = Boolean(
    env.GITHUB_APP_ID?.trim() &&
      env.GITHUB_APP_INSTALLATION_ID?.trim() &&
      env.GITHUB_APP_PRIVATE_KEY?.trim(),
  );
  const hasPat = Boolean(env.GITHUB_FEEDBACK_TOKEN?.trim());
  return hasAppConfig || hasPat;
}

function encodeDerLength(len: number): Uint8Array {
  if (len < 0x80) {
    return new Uint8Array([len]);
  }
  if (len <= 0xff) {
    return new Uint8Array([0x81, len]);
  }
  if (len <= 0xffff) {
    return new Uint8Array([0x82, (len >> 8) & 0xff, len & 0xff]);
  }
  return new Uint8Array([
    0x83,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
  ]);
}

export function wrapPkcs1ToPkcs8(pkcs1: Uint8Array): Uint8Array {
  // RFC 5208 PrivateKeyInfo wrapper for rsaEncryption (1.2.840.113549.1.1.1)
  const versionAndAlgId = new Uint8Array([
    0x02, 0x01, 0x00, 0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7,
    0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
  ]);
  const pkcs1LenBytes = encodeDerLength(pkcs1.length);
  const octetHeader = new Uint8Array(1 + pkcs1LenBytes.length);
  octetHeader[0] = 0x04;
  octetHeader.set(pkcs1LenBytes, 1);

  const innerLen =
    versionAndAlgId.length + octetHeader.length + pkcs1.length;
  const seqLenBytes = encodeDerLength(innerLen);
  const out = new Uint8Array(1 + seqLenBytes.length + innerLen);

  let offset = 0;
  out[offset++] = 0x30;
  out.set(seqLenBytes, offset);
  offset += seqLenBytes.length;
  out.set(versionAndAlgId, offset);
  offset += versionAndAlgId.length;
  out.set(octetHeader, offset);
  offset += octetHeader.length;
  out.set(pkcs1, offset);

  return out;
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlEncodeString(value: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function parsePrivateKeyDer(privateKeyPem: string): Uint8Array {
  const normalized = privateKeyPem.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  const isPkcs1 = normalized.includes("-----BEGIN RSA PRIVATE KEY-----");
  const base64Body = normalized
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, "")
    .replace(/-----END [A-Z0-9 ]+-----/g, "")
    .replace(/\s+/g, "");

  if (!base64Body) {
    throw new Error("GitHub App private key PEM is empty or invalid");
  }

  const binary = atob(base64Body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return isPkcs1 ? wrapPkcs1ToPkcs8(bytes) : bytes;
}

export async function createGitHubAppJwt(
  appId: string,
  privateKeyPem: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<string> {
  const trimmedAppId = appId.trim();
  if (!trimmedAppId) {
    throw new Error("GITHUB_APP_ID is required to mint a GitHub App JWT");
  }

  const pkcs8Der = parsePrivateKeyDer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    pkcs8Der.buffer.slice(
      pkcs8Der.byteOffset,
      pkcs8Der.byteOffset + pkcs8Der.byteLength,
    ) as ArrayBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const header = base64UrlEncodeString(
    JSON.stringify({ alg: "RS256", typ: "JWT" }),
  );
  const payload = base64UrlEncodeString(
    JSON.stringify({
      iat: nowSec - 60,
      exp: nowSec + 540,
      iss: trimmedAppId,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );

  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

export async function resolveGitHubFeedbackToken(
  env: Env,
  fetchFn: typeof fetch = fetch,
  nowMs = Date.now(),
): Promise<string | null> {
  const appId = env.GITHUB_APP_ID?.trim();
  const installationId = env.GITHUB_APP_INSTALLATION_ID?.trim();
  const privateKey = env.GITHUB_APP_PRIVATE_KEY?.trim();

  if (appId && installationId && privateKey) {
    const cacheKey = `${appId}:${installationId}:${privateKey.slice(-24)}`;
    if (
      cachedInstallationToken &&
      cachedInstallationToken.cacheKey === cacheKey &&
      nowMs < cachedInstallationToken.expiresAtMs - TOKEN_REFRESH_BUFFER_MS
    ) {
      return cachedInstallationToken.token;
    }

    const jwt = await createGitHubAppJwt(
      appId,
      privateKey,
      Math.floor(nowMs / 1000),
    );
    const tokenRes = await fetchFn(
      `https://api.github.com/app/installations/${encodeURIComponent(installationId)}/access_tokens`,
      {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${jwt}`,
          "Content-Type": "application/json",
          "User-Agent": "MundusWorker/1.0",
        },
        body: JSON.stringify({ permissions: { issues: "write" } }),
      },
    );

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => "");
      throw new Error(
        `GitHub App installation token exchange failed (${tokenRes.status}): ${errText}`,
      );
    }

    const tokenData: any = await tokenRes.json();
    if (typeof tokenData?.token !== "string" || !tokenData.token) {
      throw new Error(
        "GitHub App installation token response missing token field",
      );
    }

    const parsedExpiry =
      typeof tokenData.expires_at === "string"
        ? Date.parse(tokenData.expires_at)
        : NaN;
    const expiresAtMs = Number.isFinite(parsedExpiry)
      ? parsedExpiry
      : nowMs + DEFAULT_TOKEN_TTL_MS;

    cachedInstallationToken = {
      cacheKey,
      token: tokenData.token,
      expiresAtMs,
    };
    return tokenData.token;
  }

  const pat = env.GITHUB_FEEDBACK_TOKEN?.trim();
  return pat || null;
}
