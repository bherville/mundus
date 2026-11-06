import { describe, it, expect, beforeEach } from "vitest";
import worker from "./index";

class MockD1PreparedStatement {
  sql: string;
  params: any[];
  db: MockD1Database;

  constructor(db: MockD1Database, sql: string) {
    this.db = db;
    this.sql = sql;
    this.params = [];
  }

  bind(...params: any[]) {
    this.params = params;
    return this;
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

class MockD1Database {
  tables: Record<string, any[]> = {
    users: [],
    friendships: [],
    blocks: [],
    shares: [],
  };

  prepare(sql: string) {
    return new MockD1PreparedStatement(this, sql);
  }

  async execute(sql: string, params: any[]) {
    const s = sql.trim();
    if (s.startsWith("INSERT INTO users")) {
      const [id, handle, display_name, email, token_hash, privacy_mode, created_at, updated_at] = params;
      if (this.tables.users.some((u) => u.handle.toLowerCase() === handle.toLowerCase())) {
        throw new Error("UNIQUE constraint failed: users.handle");
      }
      this.tables.users.push({ id, handle, display_name, email, token_hash, privacy_mode, created_at, updated_at });
      return { success: true };
    }
    if (s.includes("FROM users WHERE token_hash = ?")) {
      const user = this.tables.users.find((u) => u.token_hash === params[0]);
      return { results: user ? [user] : [] };
    }
    if (s.includes("FROM users u") && s.includes("ORDER BY")) {
      const q = params[2];
      const found = this.tables.users.filter(
        (u) =>
          u.id !== params[0] &&
          u.privacy_mode !== "private" &&
          (u.handle.toLowerCase().includes(q.toLowerCase()) ||
            u.display_name.toLowerCase().includes(q.toLowerCase()) ||
            u.email === q ||
            u.id === q),
      );
      return { results: found };
    }
    if (s.startsWith("INSERT INTO shares")) {
      const [id, sender_id, recipient_id, kind, addon_id, addon_ids_json, message, now, expires_at] = params;
      this.tables.shares.push({ id, sender_id, recipient_id, kind, addon_id, addon_ids_json, message, status: "unread", created_at: now, expires_at });
      return { success: true };
    }
    if (s.includes("FROM users WHERE id = ?")) {
      const user = this.tables.users.find((u) => u.id === params[6] || u.id === params[0]);
      return { results: user ? [user] : [] };
    }
    if (s.includes("FROM shares s")) {
      const found = this.tables.shares.filter((sh) => sh.recipient_id === params[0]);
      return {
        results: found.map((sh) => {
          const sender = this.tables.users.find((u) => u.id === sh.sender_id);
          return {
            ...sh,
            sender_handle: sender?.handle || "unknown",
            sender_display_name: sender?.display_name || "Unknown",
          };
        }),
      };
    }
    if (s.startsWith("DELETE FROM shares WHERE expires_at < ?")) {
      this.tables.shares = this.tables.shares.filter((sh) => sh.expires_at >= params[0]);
      return { success: true };
    }
    return { results: [] };
  }
}

describe("Social Worker Endpoints", () => {
  let mockDb: MockD1Database;
  let env: any;

  beforeEach(() => {
    mockDb = new MockD1Database();
    env = {
      DB: mockDb,
      NOTIFICATION_HUB: null,
    };
  });

  it("registers a new user and returns a token", async () => {
    const req = new Request("http://localhost/mundus/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle: "testuser",
        display_name: "Test User",
        privacy_mode: "public",
      }),
    });

    const res = await worker.fetch(req, env, {});
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.user.handle).toBe("testuser");
    expect(body.token).toBeDefined();
    expect(typeof body.token).toBe("string");
  });

  it("authenticates profile request with Bearer token", async () => {
    // 1. Register
    const regReq = new Request("http://localhost/mundus/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: "alice", display_name: "Alice" }),
    });
    const regRes = await worker.fetch(regReq, env, {});
    const { token } = await regRes.json();

    // 2. Fetch profile
    const profileReq = new Request("http://localhost/mundus/api/users/me", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    const profileRes = await worker.fetch(profileReq, env, {});
    expect(profileRes.status).toBe(200);
    const profile = await profileRes.json();
    expect(profile.handle).toBe("alice");
  });

  it("cleans up expired shares in scheduled handler", async () => {
    mockDb.tables.shares.push({
      id: "expired-share",
      sender_id: "user1",
      recipient_id: "user2",
      expires_at: 1000,
    });
    mockDb.tables.shares.push({
      id: "active-share",
      sender_id: "user1",
      recipient_id: "user2",
      expires_at: Date.now() + 1000000,
    });

    await worker.scheduled({}, env, {});
    expect(mockDb.tables.shares.length).toBe(1);
    expect(mockDb.tables.shares[0].id).toBe("active-share");
  });
});
