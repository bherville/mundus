import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearGitHubAppTokenCache,
  createGitHubAppJwt,
  isGitHubFeedbackConfigured,
  resolveGitHubFeedbackToken,
  wrapPkcs1ToPkcs8,
} from "./githubAppAuth";
import type { Env } from "./types";

function bytesToBase64Lines(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  return b64.match(/.{1,64}/g)?.join("\n") || b64;
}

function readDerLen(
  bytes: Uint8Array,
  offset: number,
): { len: number; next: number } {
  const first = bytes[offset];
  if ((first & 0x80) === 0) {
    return { len: first, next: offset + 1 };
  }
  const numBytes = first & 0x7f;
  let len = 0;
  for (let i = 0; i < numBytes; i++) {
    len = (len << 8) | bytes[offset + 1 + i];
  }
  return { len, next: offset + 1 + numBytes };
}

function extractPkcs1FromPkcs8(pkcs8: Uint8Array): Uint8Array {
  // SEQUENCE
  let pos = readDerLen(pkcs8, 1).next;
  // version INTEGER
  const verLen = readDerLen(pkcs8, pos + 1);
  pos = verLen.next + verLen.len;
  // privateKeyAlgorithm SEQUENCE
  const algLen = readDerLen(pkcs8, pos + 1);
  pos = algLen.next + algLen.len;
  // privateKey OCTET STRING
  const keyLen = readDerLen(pkcs8, pos + 1);
  return pkcs8.subarray(keyLen.next, keyLen.next + keyLen.len);
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  const binary = atob(full);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function generateEphemeralRsaPemPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const pkcs8Buf = new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", keyPair.privateKey),
  );
  const pkcs1Bytes = extractPkcs1FromPkcs8(pkcs8Buf);
  const pkcs8Pem = [
    "-----BEGIN PRIVATE KEY-----",
    bytesToBase64Lines(pkcs8Buf),
    "-----END PRIVATE KEY-----",
  ].join("\n");
  const pkcs1Pem = [
    "-----BEGIN RSA PRIVATE KEY-----",
    bytesToBase64Lines(pkcs1Bytes),
    "-----END RSA PRIVATE KEY-----",
  ].join("\n");
  return { keyPair, pkcs8Buf, pkcs1Bytes, pkcs8Pem, pkcs1Pem };
}

function makeBaseEnv(overrides: Partial<Env> = {}): Env {
  return {
    DB: {},
    NOTIFICATION_HUB: {},
    ...overrides,
  };
}

describe("githubAppAuth", () => {
  beforeEach(() => {
    clearGitHubAppTokenCache();
  });

  it("detects configured GitHub App or PAT credentials", () => {
    expect(isGitHubFeedbackConfigured(makeBaseEnv())).toBe(false);
    expect(
      isGitHubFeedbackConfigured(
        makeBaseEnv({ GITHUB_FEEDBACK_TOKEN: "ghp_test" }),
      ),
    ).toBe(true);
    expect(
      isGitHubFeedbackConfigured(
        makeBaseEnv({
          GITHUB_APP_ID: "12345",
          GITHUB_APP_INSTALLATION_ID: "67890",
        }),
      ),
    ).toBe(false);
    expect(
      isGitHubFeedbackConfigured(
        makeBaseEnv({
          GITHUB_APP_ID: "12345",
          GITHUB_APP_INSTALLATION_ID: "67890",
          GITHUB_APP_PRIVATE_KEY: "pem",
        }),
      ),
    ).toBe(true);
  });

  it("wraps PKCS#1 into RFC 5208 PKCS#8 and signs verifiable RS256 JWTs for both PEM formats", async () => {
    const { keyPair, pkcs8Buf, pkcs1Bytes, pkcs8Pem, pkcs1Pem } =
      await generateEphemeralRsaPemPair();

    const wrapped = wrapPkcs1ToPkcs8(pkcs1Bytes);
    expect(wrapped).toEqual(pkcs8Buf);

    for (const pem of [pkcs8Pem, pkcs1Pem, pkcs1Pem.replace(/\n/g, "\\n")]) {
      const jwt = await createGitHubAppJwt("987654", pem, 1700000000);
      const parts = jwt.split(".");
      expect(parts).toHaveLength(3);

      const header = JSON.parse(
        new TextDecoder().decode(base64UrlToBytes(parts[0])),
      );
      const payload = JSON.parse(
        new TextDecoder().decode(base64UrlToBytes(parts[1])),
      );
      expect(header).toEqual({ alg: "RS256", typ: "JWT" });
      expect(payload).toEqual({
        iat: 1700000000 - 60,
        exp: 1700000000 + 540,
        iss: "987654",
      });

      const valid = await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        keyPair.publicKey,
        base64UrlToBytes(parts[2]),
        new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
      );
      expect(valid).toBe(true);
    }
  });

  it("exchanges JWT for an installation token, caches it, and refreshes near expiry", async () => {
    const { pkcs1Pem } = await generateEphemeralRsaPemPair();
    let callCount = 0;
    const mockFetch = vi.fn(async (url: any, init: any) => {
      callCount++;
      expect(String(url)).toBe(
        "https://api.github.com/app/installations/554433/access_tokens",
      );
      expect(init.method).toBe("POST");
      expect(init.headers.Authorization).toMatch(/^Bearer [A-Za-z0-9_-]+\./);
      expect(JSON.parse(init.body)).toEqual({
        permissions: { issues: "write" },
      });
      return new Response(
        JSON.stringify({
          token: `ghs_token_${callCount}`,
          expires_at: "2026-12-14T22:00:00.000Z",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    });

    const appEnv = makeBaseEnv({
      GITHUB_APP_ID: "112233",
      GITHUB_APP_INSTALLATION_ID: "554433",
      GITHUB_APP_PRIVATE_KEY: pkcs1Pem,
    });

    const t0 = Date.parse("2026-12-14T21:10:00.000Z");
    const tok1 = await resolveGitHubFeedbackToken(appEnv, mockFetch, t0);
    expect(tok1).toBe("ghs_token_1");
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // 10 minutes later -> still within validity buffer -> returns cached token
    const tok2 = await resolveGitHubFeedbackToken(
      appEnv,
      mockFetch,
      t0 + 10 * 60 * 1000,
    );
    expect(tok2).toBe("ghs_token_1");
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Within 5-minute buffer before expiry -> fetches fresh token
    const tok3 = await resolveGitHubFeedbackToken(
      appEnv,
      mockFetch,
      Date.parse("2026-12-14T21:56:00.000Z"),
    );
    expect(tok3).toBe("ghs_token_2");
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("falls back to GITHUB_FEEDBACK_TOKEN when App config is absent", async () => {
    const mockFetch = vi.fn();
    const patEnv = makeBaseEnv({ GITHUB_FEEDBACK_TOKEN: "ghp_fallback_pat" });
    const tok = await resolveGitHubFeedbackToken(patEnv, mockFetch);
    expect(tok).toBe("ghp_fallback_pat");
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
