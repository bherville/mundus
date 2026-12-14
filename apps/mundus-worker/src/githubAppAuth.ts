import type { Env } from "./types";

interface CachedInstallationToken {
  cacheKey: string;
  token: string;
  expiresAtMs: number;
}

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const DEFAULT_TOKEN_TTL_MS = 55 * 60 * 1000;

// RFC 5208 PrivateKeyInfo prefix for rsaEncryption (1.2.840.113549.1.1.1)
const RSA_PKCS8_PREFIX_HEX = "020100300d06092a864886f70d0101010500";

let cachedInstallationToken: CachedInstallationToken | null = null;

export function clearGitHubAppTokenCache(): void {
  cachedInstallationToken = null;
}

export function isGitHubFeedbackConfigured(env: Env): boolean {
  const hasAppId = Boolean(env.GITHUB_APP_ID?.trim());
  const hasInstallId = Boolean(env.GITHUB_APP_INSTALLATION_ID?.trim());
  const hasKey = Boolean(env.GITHUB_APP_PRIVATE_KEY?.trim());
  const hasPat = Boolean(env.GITHUB_FEEDBACK_TOKEN?.trim());
  return (hasAppId && hasInstallId && hasKey) || hasPat;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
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
  const prefix = hexToBytes(RSA_PKCS8_PREFIX_HEX);
  const pkcs1LenBytes = encodeDerLength(pkcs1.length);
  const octetHeader = new Uint8Array(1 + pkcs1LenBytes.length);
  octetHeader[0] = 0x04;
  octetHeader.set(pkcs1LenBytes, 1);

  const innerLen = prefix.length + octetHeader.length + pkcs1.length;
  const seqLenBytes = encodeDerLength(innerLen);
  const out = new Uint8Array(1 + seqLenBytes.length + innerLen);

  let offset = 0;
  out[offset++] = 0x30;
  out.set(seqLenBytes, offset);
  offset += seqLenBytes.length;
  out.set(prefix, offset);
  offset += prefix.length;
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
  const b64 = btoa(binary);
  return b64
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlEncodeString(value: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function parsePrivateKeyDer(privateKeyPem: string): Uint8Array {
  const unescaped = privateKeyPem.replace(/\\n/g, "\n");
  const normalized = unescaped.replace(/\r\n/g, "\n");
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
  const keyBuf = pkcs8Der.slice().buffer as ArrayBuffer;
  const alg = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBuf,
    alg,
    false,
    ["sign"],
  );

  const headerJson = JSON.stringify({ alg: "RS256", typ: "JWT" });
  const header = base64UrlEncodeString(headerJson);
  const claims = { iat: nowSec - 60, exp: nowSec + 540, iss: trimmedAppId };
  const payload = base64UrlEncodeString(JSON.stringify(claims));
  const signingInput = `${header}.${payload}`;
  const data = new TextEncoder().encode(signingInput);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cryptoKey, data);

  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(sig))}`;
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
    const refreshBefore =
      cachedInstallationToken?.expiresAtMs !== undefined
        ? cachedInstallationToken.expiresAtMs - TOKEN_REFRESH_BUFFER_MS
        : 0;
    if (
      cachedInstallationToken &&
      cachedInstallationToken.cacheKey === cacheKey &&
      nowMs < refreshBefore
    ) {
      return cachedInstallationToken.token;
    }

    const nowSec = Math.floor(nowMs / 1000);
    const jwt = await createGitHubAppJwt(appId, privateKey, nowSec);
    const encodedId = encodeURIComponent(installationId);
    const apiBase = "https://api.github.com/app/installations";
    const tokenUrl = `${apiBase}/${encodedId}/access_tokens`;
    const tokenRes = await fetchFn(tokenUrl, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt}`,
        "Content-Type": "application/json",
        "User-Agent": "MundusWorker/1.0",
      },
      body: JSON.stringify({ permissions: { issues: "write" } }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => "");
      const msg = `GitHub App token error (${tokenRes.status}): ${errText}`;
      throw new Error(msg);
    }

    const tokenData: any = await tokenRes.json();
    if (typeof tokenData?.token !== "string" || !tokenData.token) {
      const msg = "GitHub App response missing token field";
      throw new Error(msg);
    }

    const token: string = tokenData.token;
    const rawExpiry = tokenData.expires_at;
    let parsedExpiry = NaN;
    if (typeof rawExpiry === "string") {
      parsedExpiry = Date.parse(rawExpiry);
    }
    const expiresAtMs = Number.isFinite(parsedExpiry)
      ? parsedExpiry
      : nowMs + DEFAULT_TOKEN_TTL_MS;

    cachedInstallationToken = { cacheKey, token, expiresAtMs };
    return token;
  }

  const pat = env.GITHUB_FEEDBACK_TOKEN?.trim();
  return pat || null;
}
