import { describe, it, expect, beforeEach } from "vitest";
import worker from "./index";
import { hashToken } from "./middleware/auth";

class AccountMockStatement {
  constructor(
    private db: AccountMockD1,
    private sql: string,
    private params: any[] = [],
  ) {}

  bind(...params: any[]) {
    return new AccountMockStatement(this.db, this.sql, params);
  }

  async run() {
    return this.db.execute(this.sql, this.params);
  }

  async first() {
    const res = await this.db.execute(this.sql, this.params);
    return res.results && res.results.length > 0 ? res.results[0] : null;
  }

  async all() {
    return this.db.execute(this.sql, this.params);
  }
}

class AccountMockD1 {
  tables: Record<string, any[]> = {
    users: [],
    friendships: [],
    blocks: [],
    shares: [],
    ba_verification: [],
  };

  prepare(sql: string) {
    return new AccountMockStatement(this, sql);
  }

  async execute(sql: string, params: any[]) {
    const s = sql.trim();

    if (
      s.startsWith("SELECT") &&
      s.includes("FROM users WHERE auth_user_id = ?")
    ) {
      return {
        results: this.tables.users.filter((u) => u.auth_user_id === params[0]),
      };
    }
    if (s.startsWith("SELECT") && s.includes("FROM users WHERE id = ?")) {
      return {
        results: this.tables.users.filter((u) => u.id === params[0]),
      };
    }
    if (
      s.startsWith("SELECT") &&
      s.includes("FROM users WHERE token_hash = ?")
    ) {
      return {
        results: this.tables.users.filter((u) => u.token_hash === params[0]),
      };
    }
    if (s.startsWith("SELECT") && s.includes("FROM users WHERE email = ?")) {
      return {
        results: this.tables.users.filter((u) => u.email === params[0]),
      };
    }
    if (s.startsWith("SELECT") && s.includes("FROM users WHERE handle = ?")) {
      return {
        results: this.tables.users.filter(
          (u) =>
            String(u.handle).toLowerCase() === String(params[0]).toLowerCase(),
        ),
      };
    }
    if (s.startsWith("INSERT INTO users")) {
      const [
        id,
        handle,
        display_name,
        email,
        email_verified,
        token_hash,
        last_active_at,
        created_at,
        updated_at,
        auth_user_id,
      ] = params;
      this.tables.users.push({
        id,
        handle,
        display_name,
        email,
        email_verified,
        token_hash,
        privacy_mode: "public",
        discoverability_mode: "public",
        sharing_mode: "public",
        last_active_at,
        created_at,
        updated_at,
        auth_user_id,
      });
      return { success: true };
    }
    if (
      s.startsWith(
        "UPDATE users SET auth_user_id = ?, updated_at = ? WHERE id = ?",
      )
    ) {
      const [auth_user_id, updated_at, id] = params;
      const u = this.tables.users.find((x) => x.id === id);
      if (u) {
        u.auth_user_id = auth_user_id;
        u.updated_at = updated_at;
      }
      return { success: true };
    }
    if (s.startsWith("DELETE FROM users WHERE id = ?")) {
      this.tables.users = this.tables.users.filter((u) => u.id !== params[0]);
      return { success: true };
    }
    if (s.includes("FROM friendships WHERE user_id = ? OR friend_id = ?")) {
      return {
        results: this.tables.friendships.filter(
          (f) => f.user_id === params[0] || f.friend_id === params[1],
        ),
      };
    }
    if (s.includes("FROM shares WHERE sender_id = ? OR recipient_id = ?")) {
      return {
        results: this.tables.shares.filter(
          (sh) => sh.sender_id === params[0] || sh.recipient_id === params[1],
        ),
      };
    }
    if (s.includes("FROM blocks WHERE blocker_id = ? OR blocked_id = ?")) {
      return {
        results: this.tables.blocks.filter(
          (b) => b.blocker_id === params[0] || b.blocked_id === params[1],
        ),
      };
    }
    if (s.startsWith("INSERT INTO ba_verification")) {
      const [id, identifier, value, expiresAt, createdAt, updatedAt] = params;
      this.tables.ba_verification.push({
        id,
        identifier,
        value,
        expiresAt,
        createdAt,
        updatedAt,
      });
      return { success: true };
    }
    if (s.includes("FROM ba_verification WHERE identifier = ?")) {
      return {
        results: this.tables.ba_verification.filter(
          (v) => v.identifier === params[0],
        ),
      };
    }
    if (s.startsWith("DELETE FROM ba_verification WHERE id = ?")) {
      this.tables.ba_verification = this.tables.ba_verification.filter(
        (v) => v.id !== params[0],
      );
      return { success: true };
    }

    return { results: [], success: true };
  }
}

function createMemoryAuthDb() {
  return {
    ba_user: [] as any[],
    ba_session: [] as any[],
    ba_account: [] as any[],
    ba_verification: [] as any[],
    ba_device_code: [] as any[],
  };
}

describe("Mundus Account & Better Auth Integration", () => {
  let db: AccountMockD1;
  let memDb: ReturnType<typeof createMemoryAuthDb>;
  let env: any;

  beforeEach(() => {
    db = new AccountMockD1();
    memDb = createMemoryAuthDb();
    env = {
      DB: db,
      NOTIFICATION_HUB: null,
      BETTER_AUTH_SECRET: "test-secret-for-unit-tests-at-least-32-chars",
      BETTER_AUTH_URL: "https://apps.bherville.com",
      GOOGLE_CLIENT_ID: "google-client-id",
      GOOGLE_CLIENT_SECRET: "google-client-secret",
      GITLAB_CLIENT_ID: "gitlab-client-id",
      GITLAB_CLIENT_SECRET: "gitlab-client-secret",
      __AUTH_MEMORY_DB: memDb,
    };
  });

  function seedAuthSession(opts?: {
    userId?: string;
    email?: string;
    name?: string;
    token?: string;
    providers?: Array<{
      providerId: string;
      accountId: string;
      scope?: string;
    }>;
  }) {
    const authUserId = opts?.userId || "ba_user_1";
    const token = opts?.token || "ba_session_token_123";
    const now = new Date();
    const expires = new Date(Date.now() + 3600_000);

    memDb.ba_user.push({
      id: authUserId,
      name: opts?.name || "Aldmeri Healer",
      email: opts?.email || "healer@example.com",
      emailVerified: true,
      image: null,
      createdAt: now,
      updatedAt: now,
    });
    memDb.ba_session.push({
      id: `sess_${authUserId}`,
      userId: authUserId,
      token,
      expiresAt: expires,
      createdAt: now,
      updatedAt: now,
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    const providers = opts?.providers || [
      {
        providerId: "google",
        accountId: "g-111",
        scope: "openid email profile",
      },
    ];
    for (const p of providers) {
      memDb.ba_account.push({
        id: `acc_${authUserId}_${p.providerId}`,
        userId: authUserId,
        providerId: p.providerId,
        accountId: p.accountId,
        scope: p.scope || "read_user",
        createdAt: now,
        updatedAt: now,
      });
    }

    return { authUserId, token };
  }

  it("exposes Better Auth session endpoint and device verification HTML page", async () => {
    const sessionRes = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/auth/get-session"),
      env,
      {},
    );
    expect(sessionRes.status).toBe(200);
    expect(await sessionRes.json()).toBeNull();

    const devicePage = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/device?user_code=ABCD-EFGH",
      ),
      env,
      {},
    );
    expect(devicePage.status).toBe(200);
    const html = await devicePage.text();
    expect(html).toContain("Authorize CLI / Device");
    expect(html).toContain("ABCD-EFGH");
  });

  it("supports Better Auth RFC 8628 device code issuance for CLI login", async () => {
    const res = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/auth/device/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: "mundus-cli" }),
      }),
      env,
      {},
    );
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.device_code).toBeTruthy();
    expect(data.user_code).toBeTruthy();
    expect(data.verification_uri).toContain("/mundus/api/v1/account/device");
  });

  it("auto-provisions social user on GET /account/session and works on /users/me", async () => {
    const { token } = seedAuthSession({
      providers: [
        { providerId: "google", accountId: "g-111", scope: "openid email" },
        { providerId: "gitlab", accountId: "gl-222", scope: "read_user" },
      ],
    });

    const res = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/account/session", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      {},
    );
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.handle).toBe("aldmerihealer");
    expect(body.email).toBe("healer@example.com");
    expect(body.auth_method).toBe("better_auth");
    expect(body.linked_providers).toHaveLength(2);
    expect(body.linked_providers.map((p: any) => p.provider)).toEqual([
      "google",
      "gitlab",
    ]);

    // Same Better Auth Bearer token works on legacy social endpoints
    const meRes = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/users/me", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      {},
    );
    expect(meRes.status).toBe(200);
    const me: any = await meRes.json();
    expect(me.handle).toBe("aldmerihealer");
  });

  it("links an existing legacy social @handle preserving friends and blocks", async () => {
    const legacyToken = "legacy-secret-token-xyz";
    const legacyHash = await hashToken(legacyToken);
    db.tables.users.push({
      id: "legacy-user-1",
      handle: "legacy_hero",
      display_name: "Legacy Hero",
      email: "legacy@example.com",
      email_verified: 1,
      token_hash: legacyHash,
      privacy_mode: "public",
      discoverability_mode: "public",
      sharing_mode: "public",
      last_active_at: Date.now(),
      created_at: Date.now(),
      updated_at: Date.now(),
      auth_user_id: null,
    });
    db.tables.friendships.push({
      user_id: "legacy-user-1",
      friend_id: "friend-99",
      status: "accepted",
    });

    const { authUserId, token } = seedAuthSession({
      userId: "ba_user_migrating",
      name: "New Name",
      email: "new@example.com",
      token: "sess_migrating",
    });

    // First session auto-provisions an empty placeholder social row
    const firstSess = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/account/session", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      {},
    );
    expect(firstSess.status).toBe(200);
    expect(db.tables.users).toHaveLength(2);

    // Link legacy handle onto authenticated Mundus Account
    const linkRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/link-legacy",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ legacy_token: legacyToken }),
        },
      ),
      env,
      {},
    );
    expect(linkRes.status).toBe(200);
    const linkData: any = await linkRes.json();
    expect(linkData.handle).toBe("legacy_hero");
    expect(linkData.user_id).toBe("legacy-user-1");

    // Empty placeholder row was cleaned up and legacy row now carries auth_user_id
    expect(db.tables.users).toHaveLength(1);
    expect(db.tables.users[0].auth_user_id).toBe(authUserId);
    expect(db.tables.friendships).toHaveLength(1);

    // Subsequent /account/session resolves the migrated legacy handle
    const afterSess = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/account/session", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      {},
    );
    const afterData: any = await afterSess.json();
    expect(afterData.handle).toBe("legacy_hero");
    expect(afterData.user_id).toBe("legacy-user-1");
  });

  it("prevents unlinking the last sign-in provider and allows unlinking a secondary provider", async () => {
    const { token } = seedAuthSession({
      providers: [{ providerId: "google", accountId: "g-111" }],
    });

    // Cannot unlink last remaining provider
    const denyRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/identities/google",
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      ),
      env,
      {},
    );
    expect(denyRes.status).toBe(400);

    // Add second provider (gitlab)
    memDb.ba_account.push({
      id: "acc_ba_user_1_gitlab",
      userId: "ba_user_1",
      providerId: "gitlab",
      accountId: "gl-222",
      scope: "read_user",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const allowRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/identities/gitlab",
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      ),
      env,
      {},
    );
    expect(allowRes.status).toBe(200);
    const allowData: any = await allowRes.json();
    expect(allowData.unlinked).toBe("gitlab");
  });

  it("exchanges a desktop loopback code once and validates redirect_uri", async () => {
    const { authUserId, token } = seedAuthSession();
    const redirectUri = "http://127.0.0.1:54321/callback";
    const code = "one-time-code-abc";
    db.tables.ba_verification.push({
      id: "ver-1",
      identifier: `desktop_code:${code}`,
      value: JSON.stringify({
        sessionToken: token,
        authUserId,
        redirectUri,
        linked: false,
      }),
      expiresAt: Date.now() + 60_000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Wrong redirect_uri fails
    const badRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/desktop-exchange",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            redirect_uri: "http://127.0.0.1:9999/callback",
          }),
        },
      ),
      env,
      {},
    );
    expect(badRes.status).toBe(400);

    // Valid exchange succeeds and consumes code
    const okRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/desktop-exchange",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, redirect_uri: redirectUri }),
        },
      ),
      env,
      {},
    );
    expect(okRes.status).toBe(200);
    const okData: any = await okRes.json();
    expect(okData.token).toBe(token);
    expect(okData.account.handle).toBe("aldmerihealer");

    // Replaying the same single-use code fails
    const replayRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/desktop-exchange",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, redirect_uri: redirectUri }),
        },
      ),
      env,
      {},
    );
    expect(replayRes.status).toBe(400);
  });

  it("validates loopback redirect_uri on desktop-start and creates link-intent when authenticated", async () => {
    const badStart = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/desktop-start?provider=google&redirect_uri=https://evil.example/cb&state=xyz",
      ),
      env,
      {},
    );
    expect(badStart.status).toBe(400);

    const { token } = seedAuthSession();
    const intentRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/link-intent",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            provider: "gitlab",
            redirect_uri: "http://127.0.0.1:41234/callback",
            state: "st-1",
          }),
        },
      ),
      env,
      {},
    );
    expect(intentRes.status).toBe(200);
    const intentData: any = await intentRes.json();
    expect(intentData.url).toContain(
      "/mundus/api/v1/account/desktop-link?intent=",
    );
  });

  it("resolves desktop-callback via link_callback_session bridge without browser cookies and forwards OAuth errors", async () => {
    const { token } = seedAuthSession();
    const redirectUri = "http://127.0.0.1:41235/callback";

    // Forward OAuth errors directly back to loopback listener
    const errRes = await worker.fetch(
      new Request(
        `https://apps.bherville.com/mundus/api/v1/account/desktop-callback?redirect_uri=${encodeURIComponent(redirectUri)}&state=s1&error=invalid_code`,
      ),
      env,
      {},
    );
    expect(errRes.status).toBe(302);
    const errLocation = errRes.headers.get("Location") || "";
    expect(errLocation).toContain("error=invalid_code");
    expect(errLocation).toContain("state=s1");

    // Link callback without browser cookie resolves session via link_callback_session:<intent>
    const intentId = "intent-abc-123";
    await db
      .prepare(
        `INSERT INTO ba_verification (id, identifier, value, expiresAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        "bridge-1",
        `link_callback_session:${intentId}`,
        JSON.stringify({ authUserId: "ba_user_1", sessionToken: token }),
        Date.now() + 60_000,
        Date.now(),
        Date.now(),
      )
      .run();

    const okRes = await worker.fetch(
      new Request(
        `https://apps.bherville.com/mundus/api/v1/account/desktop-callback?redirect_uri=${encodeURIComponent(redirectUri)}&state=s2&linked=1&intent=${intentId}`,
      ),
      env,
      {},
    );
    expect(okRes.status).toBe(302);
    const okLoc = new URL(okRes.headers.get("Location") || "");
    expect(okLoc.searchParams.get("code")).toBeTruthy();
    expect(okLoc.searchParams.get("state")).toBe("s2");
    expect(okLoc.searchParams.get("linked")).toBe("1");
  });

  it("returns Google Drive token and refreshes expired access tokens for linked Google accounts", async () => {
    // 1. GitLab-only account receives 404
    const { token: glToken } = seedAuthSession({
      userId: "ba_gl_only",
      email: "gl@example.com",
      token: "tok_gl_only",
      providers: [
        { providerId: "gitlab", accountId: "999", scope: "read_user" },
      ],
    });
    const notLinkedRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/providers/google/token",
        { headers: { Authorization: `Bearer ${glToken}` } },
      ),
      env,
      {},
    );
    expect(notLinkedRes.status).toBe(404);

    // 2. Account with Google + drive.file returns active access token
    const { token: gToken } = seedAuthSession({
      userId: "ba_google_drive",
      email: "drive@example.com",
      token: "tok_gdrive_1",
      providers: [
        {
          providerId: "google",
          accountId: "g-777",
          scope:
            "openid email profile https://www.googleapis.com/auth/drive.file",
        },
      ],
    });
    const acc = memDb.ba_account.find((a) => a.userId === "ba_google_drive");
    acc.accessToken = "ya29.fresh-token";
    acc.accessTokenExpiresAt = Date.now() + 1800_000;

    const tokRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/providers/google/token",
        { headers: { Authorization: `Bearer ${gToken}` } },
      ),
      env,
      {},
    );
    expect(tokRes.status).toBe(200);
    const tokData: any = await tokRes.json();
    expect(tokData.access_token).toBe("ya29.fresh-token");
    expect(tokData.has_drive_scope).toBe(true);

    // 3. Expired access token triggers OAuth refresh using Worker secret
    acc.accessToken = "ya29.stale-token";
    acc.refreshToken = "1//refresh-token";
    acc.accessTokenExpiresAt = Date.now() - 10_000;
    env.GOOGLE_CLIENT_ID = "g-cid";
    env.GOOGLE_CLIENT_SECRET = "g-sec";

    const origFetch = globalThis.fetch;
    globalThis.fetch = async (input: any) => {
      if (String(input).includes("oauth2.googleapis.com/token")) {
        return new Response(
          JSON.stringify({
            access_token: "ya29.refreshed-token",
            expires_in: 3600,
            token_type: "Bearer",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return origFetch(input);
    };

    try {
      const refRes = await worker.fetch(
        new Request(
          "https://apps.bherville.com/mundus/api/v1/account/providers/google/token",
          { headers: { Authorization: `Bearer ${gToken}` } },
        ),
        env,
        {},
      );
      expect(refRes.status).toBe(200);
      const refData: any = await refRes.json();
      expect(refData.access_token).toBe("ya29.refreshed-token");
      expect(acc.accessToken).toBe("ya29.refreshed-token");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("serves Google OAuth verification Privacy Policy and Terms of Service pages", async () => {
    for (const path of ["/mundus/privacy", "/privacy"]) {
      const res = await worker.fetch(
        new Request(`https://apps.bherville.com${path}`),
        env,
        {},
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("text/html");
      const html = await res.text();
      expect(html).toContain("Privacy Policy");
      expect(html).toContain("Google API Services User Data Policy");
      expect(html).toContain("Limited Use");
      expect(html).toContain("https://www.googleapis.com/auth/drive.file");
      expect(html).toContain("https://apps.bherville.com/mundus/terms");
    }

    for (const path of ["/mundus/terms", "/terms"]) {
      const res = await worker.fetch(
        new Request(`https://apps.bherville.com${path}`),
        env,
        {},
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("text/html");
      const html = await res.text();
      expect(html).toContain("Terms of Service");
      expect(html).toContain("MIT License");
      expect(html).toContain("https://apps.bherville.com/mundus/privacy");
    }
  });

  it("attributes feedback to the authenticated Mundus Account and linked GitLab identity", async () => {
    const { token } = seedAuthSession({
      name: "GitLab Hero",
      providers: [{ providerId: "gitlab", accountId: "998877" }],
    });

    let capturedPayload: any = null;
    const mockFetch = async (_url: any, init: any) => {
      capturedPayload = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          iid: 123,
          web_url: "https://gitlab.com/bherville/apps/mundus/-/issues/123",
          title: capturedPayload.title,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    };

    const feedbackEnv = {
      ...env,
      GITLAB_FEEDBACK_TOKEN: "glpat-test-token",
      GITLAB_PROJECT_ID: "83372077",
      FETCH: mockFetch,
    };

    const res = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "cf-connecting-ip": "10.0.0.105",
        },
        body: JSON.stringify({
          category: "suggestion",
          title: "Allow exporting loadouts cleanly",
          description: "Please add a quick export button on the profiles tab.",
          include_version_info: false,
          include_system_info: false,
        }),
      }),
      feedbackEnv,
      {},
    );

    expect(res.status).toBe(201);
    const body: any = await res.json();
    expect(body.submitted_as).toEqual({
      handle: "gitlabhero",
      gitlab_linked: true,
    });
    expect(capturedPayload.labels).toContain("gitlab-linked");
    expect(capturedPayload.description).toContain("@gitlabhero");
    expect(capturedPayload.description).toContain("998877");
  });

  it("returns OneDrive token, has_onedrive_scope flag, and refreshes expired Microsoft access tokens", async () => {
    // 1. Account without Microsoft linked receives 404
    const { token: gToken } = seedAuthSession({
      userId: "ba_no_ms",
      email: "noms@example.com",
      token: "tok_no_ms",
      providers: [{ providerId: "google", accountId: "g-99", scope: "email" }],
    });
    const notLinkedRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/providers/microsoft/token",
        { headers: { Authorization: `Bearer ${gToken}` } },
      ),
      env,
      {},
    );
    expect(notLinkedRes.status).toBe(404);

    // 2. Account with Microsoft + Files.ReadWrite reports has_onedrive_scope and returns active token
    const { token: msToken } = seedAuthSession({
      userId: "ba_ms_onedrive",
      email: "onedrive@example.com",
      token: "tok_onedrive_1",
      providers: [
        {
          providerId: "microsoft",
          accountId: "ms-777",
          scope:
            "openid profile email offline_access User.Read Files.ReadWrite",
        },
      ],
    });
    const sessRes = await worker.fetch(
      new Request("https://apps.bherville.com/mundus/api/v1/account/session", {
        headers: { Authorization: `Bearer ${msToken}` },
      }),
      env,
      {},
    );
    expect(sessRes.status).toBe(200);
    const sessData: any = await sessRes.json();
    const msProv = sessData.linked_providers.find(
      (p: any) => p.provider === "microsoft",
    );
    expect(msProv?.has_onedrive_scope).toBe(true);

    const acc = memDb.ba_account.find((a) => a.userId === "ba_ms_onedrive");
    acc.accessToken = "ms-fresh-token";
    acc.accessTokenExpiresAt = Date.now() + 1800_000;

    const tokRes = await worker.fetch(
      new Request(
        "https://apps.bherville.com/mundus/api/v1/account/providers/microsoft/token",
        { headers: { Authorization: `Bearer ${msToken}` } },
      ),
      env,
      {},
    );
    expect(tokRes.status).toBe(200);
    const tokData: any = await tokRes.json();
    expect(tokData.provider).toBe("microsoft");
    expect(tokData.access_token).toBe("ms-fresh-token");
    expect(tokData.has_onedrive_scope).toBe(true);

    // 3. Expired Microsoft access token triggers refresh and rotates refreshToken
    acc.accessToken = "ms-stale-token";
    acc.refreshToken = "ms-refresh-1";
    acc.accessTokenExpiresAt = Date.now() - 10_000;
    env.MICROSOFT_CLIENT_ID = "ms-cid";
    env.MICROSOFT_CLIENT_SECRET = "ms-sec";

    const origFetch = globalThis.fetch;
    globalThis.fetch = async (input: any) => {
      if (
        String(input).includes(
          "login.microsoftonline.com/common/oauth2/v2.0/token",
        )
      ) {
        return new Response(
          JSON.stringify({
            access_token: "ms-refreshed-token",
            refresh_token: "ms-refresh-2",
            expires_in: 3600,
            token_type: "Bearer",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return origFetch(input);
    };

    try {
      const refRes = await worker.fetch(
        new Request(
          "https://apps.bherville.com/mundus/api/v1/account/providers/microsoft/token",
          { headers: { Authorization: `Bearer ${msToken}` } },
        ),
        env,
        {},
      );
      expect(refRes.status).toBe(200);
      const refData: any = await refRes.json();
      expect(refData.access_token).toBe("ms-refreshed-token");
      expect(acc.accessToken).toBe("ms-refreshed-token");
      expect(acc.refreshToken).toBe("ms-refresh-2");
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
