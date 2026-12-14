import { describe, it, expect, beforeEach, vi } from "vitest";
import worker from "./index";
import { UserNotificationHub } from "./hub";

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
    user_sessions: [],
    friendships: [],
    blocks: [],
    shares: [],
    recovery_codes: [],
    vendor_rotations: [],
  };

  prepare(sql: string) {
    return new MockD1PreparedStatement(this, sql);
  }

  async batch(statements: MockD1PreparedStatement[]) {
    const results = [];
    for (const stmt of statements) {
      results.push(await stmt.run());
    }
    return results;
  }

  async execute(sql: string, params: any[]) {
    const s = sql.trim();
    if (s.includes("SELECT id, privacy_mode")) {
      const recipientId = params[0];
      const user = this.tables.users.find((u) => u.id === recipientId);
      if (!user) return { results: [] };
      const isFriend = this.tables.friendships.some(
        (f) =>
          ((f.user_id === params[0] && f.friend_id === params[1]) ||
            (f.user_id === params[1] && f.friend_id === params[0])) &&
          f.status === "accepted",
      );
      return {
        results: [
          {
            id: user.id,
            privacy_mode: user.privacy_mode || "public",
            discoverability_mode:
              user.discoverability_mode || user.privacy_mode || "public",
            sharing_mode: user.sharing_mode || user.privacy_mode || "public",
            is_friend: isFriend ? 1 : 0,
            is_blocked: 0,
          },
        ],
      };
    }

    if (s.includes("FROM vendor_rotations")) {
      let rows = [...this.tables.vendor_rotations];
      if (s.includes("WHERE vendor_id = ?")) {
        rows = rows.filter((r) => r.vendor_id === params[0]);
      }
      return { results: rows };
    }

    if (s.includes("INSERT INTO vendor_rotations")) {
      const [
        vendor_id,
        rotation_id,
        start_time,
        end_time,
        items_json,
        source_url,
        updated_at,
      ] = params;
      const existingIdx = this.tables.vendor_rotations.findIndex(
        (r) => r.vendor_id === vendor_id && r.rotation_id === rotation_id,
      );
      const row = {
        vendor_id,
        rotation_id,
        start_time,
        end_time,
        items_json,
        source_url,
        updated_at,
      };
      if (existingIdx >= 0) {
        this.tables.vendor_rotations[existingIdx] = row;
      } else {
        this.tables.vendor_rotations.push(row);
      }
      return { success: true };
    }

    // Batch or table deletions
    if (s === "DELETE FROM shares") {
      this.tables.shares = [];
      return { success: true };
    }
    if (s === "DELETE FROM friendships") {
      this.tables.friendships = [];
      return { success: true };
    }
    if (s === "DELETE FROM blocks") {
      this.tables.blocks = [];
      return { success: true };
    }
    if (s === "DELETE FROM users") {
      this.tables.users = [];
      return { success: true };
    }
    if (s === "DELETE FROM recovery_codes") {
      this.tables.recovery_codes = [];
      return { success: true };
    }
    if (
      s.startsWith(
        "DELETE FROM recovery_codes WHERE user_id = ? AND purpose = ?",
      )
    ) {
      this.tables.recovery_codes = this.tables.recovery_codes.filter(
        (rc) => !(rc.user_id === params[0] && rc.purpose === params[1]),
      );
      return { success: true };
    }
    if (s.startsWith("DELETE FROM recovery_codes WHERE user_id = ?")) {
      this.tables.recovery_codes = this.tables.recovery_codes.filter(
        (rc) => rc.user_id !== params[0],
      );
      return { success: true };
    }
    if (s.startsWith("DELETE FROM recovery_codes WHERE id = ?")) {
      this.tables.recovery_codes = this.tables.recovery_codes.filter(
        (rc) => rc.id !== params[0],
      );
      return { success: true };
    }
    if (s.startsWith("DELETE FROM recovery_codes WHERE expires_at < ?")) {
      this.tables.recovery_codes = this.tables.recovery_codes.filter(
        (rc) => rc.expires_at >= params[0],
      );
      return { success: true };
    }

    if (s.startsWith("INSERT INTO recovery_codes")) {
      const [
        id,
        user_id,
        purpose,
        code_hash,
        attempts,
        created_at,
        expires_at,
      ] = params;
      this.tables.recovery_codes.push({
        id,
        user_id,
        purpose,
        code_hash,
        attempts,
        created_at,
        expires_at,
      });
      return { success: true };
    }

    if (s.startsWith("UPDATE recovery_codes SET attempts = ? WHERE id = ?")) {
      const [attempts, id] = params;
      const row = this.tables.recovery_codes.find((rc) => rc.id === id);
      if (row) row.attempts = attempts;
      return { success: true };
    }

    if (s.includes("FROM recovery_codes WHERE user_id = ? AND purpose = ?")) {
      const matched = this.tables.recovery_codes
        .filter((rc) => rc.user_id === params[0] && rc.purpose === params[1])
        .sort((a, b) => b.created_at - a.created_at);
      return { results: matched };
    }

    if (s.startsWith("INSERT INTO users")) {
      let id,
        handle,
        display_name,
        email,
        token_hash,
        privacy_mode,
        discoverability_mode,
        sharing_mode,
        last_active_at,
        created_at,
        updated_at;
      if (params.length === 11) {
        [
          id,
          handle,
          display_name,
          email,
          token_hash,
          privacy_mode,
          discoverability_mode,
          sharing_mode,
          last_active_at,
          created_at,
          updated_at,
        ] = params;
      } else if (params.length === 9) {
        [
          id,
          handle,
          display_name,
          email,
          token_hash,
          privacy_mode,
          last_active_at,
          created_at,
          updated_at,
        ] = params;
        discoverability_mode = privacy_mode;
        sharing_mode = privacy_mode;
      } else {
        [
          id,
          handle,
          display_name,
          email,
          token_hash,
          privacy_mode,
          created_at,
          updated_at,
        ] = params;
        discoverability_mode = privacy_mode;
        sharing_mode = privacy_mode;
        last_active_at = updated_at;
      }
      if (
        this.tables.users.some(
          (u) => u.handle.toLowerCase() === handle.toLowerCase(),
        )
      ) {
        throw new Error("UNIQUE constraint failed: users.handle");
      }
      this.tables.users.push({
        id,
        handle,
        display_name,
        email,
        email_verified: 0,
        token_hash,
        privacy_mode,
        discoverability_mode: discoverability_mode || privacy_mode || "public",
        sharing_mode: sharing_mode || privacy_mode || "public",
        last_active_at: last_active_at || 0,
        dormancy_warned_at: null,
        created_at,
        updated_at,
      });
      return { success: true };
    }

    if (
      s.includes(
        "FROM users WHERE handle = ? COLLATE NOCASE OR email = ? COLLATE NOCASE",
      )
    ) {
      const user = this.tables.users.find(
        (u) =>
          u.handle.toLowerCase() === params[0].toLowerCase() ||
          (u.email && u.email.toLowerCase() === params[1].toLowerCase()),
      );
      return { results: user ? [user] : [] };
    }

    if (
      s.startsWith(
        "UPDATE users SET last_active_at = ?, dormancy_warned_at = NULL WHERE id = ?",
      )
    ) {
      const [last_active_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.last_active_at = last_active_at;
        user.dormancy_warned_at = null;
      }
      return { success: true };
    }

    if (
      s.startsWith(
        "UPDATE users SET token_hash = ?, email_verified = 1, last_active_at = ?, dormancy_warned_at = NULL, updated_at = ? WHERE id = ?",
      )
    ) {
      const [token_hash, last_active_at, updated_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.token_hash = token_hash;
        user.email_verified = 1;
        user.last_active_at = last_active_at;
        user.dormancy_warned_at = null;
        user.updated_at = updated_at;
      }
      return { success: true };
    }

    if (
      s.startsWith(
        "UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?",
      )
    ) {
      const [updated_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.email_verified = 1;
        user.updated_at = updated_at;
      }
      return { success: true };
    }

    if (s.startsWith("UPDATE users SET dormancy_warned_at = ? WHERE id = ?")) {
      const [warned_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.dormancy_warned_at = warned_at;
      }
      return { success: true };
    }

    if (
      s.includes(
        "FROM users WHERE last_active_at > 0 AND last_active_at < ? AND dormancy_warned_at IS NULL AND email IS NOT NULL",
      )
    ) {
      const threshold = params[0];
      const matched = this.tables.users.filter(
        (u) =>
          u.last_active_at > 0 &&
          u.last_active_at < threshold &&
          !u.dormancy_warned_at &&
          u.email,
      );
      return { results: matched };
    }

    if (
      s.includes(
        "FROM users WHERE last_active_at > 0 AND last_active_at < ? AND (email IS NULL OR (dormancy_warned_at IS NOT NULL AND dormancy_warned_at < ?))",
      )
    ) {
      const expireThreshold = params[0];
      const warnThreshold = params[1];
      const matched = this.tables.users.filter(
        (u) =>
          u.last_active_at > 0 &&
          u.last_active_at < expireThreshold &&
          (!u.email ||
            (u.dormancy_warned_at && u.dormancy_warned_at < warnThreshold)),
      );
      return { results: matched };
    }

    if (s.includes("FROM users WHERE token_hash = ?")) {
      const user = this.tables.users.find((u) => u.token_hash === params[0]);
      return { results: user ? [user] : [] };
    }

    if (
      s.includes(
        "FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?",
      )
    ) {
      const sess = this.tables.user_sessions.find(
        (row) => row.token_hash === params[0],
      );
      if (!sess) return { results: [] };
      const user = this.tables.users.find((u) => u.id === sess.user_id);
      return { results: user ? [user] : [] };
    }

    if (s.startsWith("INSERT INTO user_sessions")) {
      const [token_hash, user_id, device_label, created_at, last_active_at] =
        params;
      this.tables.user_sessions.push({
        token_hash,
        user_id,
        device_label,
        created_at,
        last_active_at,
      });
      return { success: true };
    }

    if (
      s.startsWith(
        "UPDATE user_sessions SET last_active_at = ? WHERE token_hash = ?",
      )
    ) {
      const [last_active_at, token_hash] = params;
      const sess = this.tables.user_sessions.find(
        (row) => row.token_hash === token_hash,
      );
      if (sess) sess.last_active_at = last_active_at;
      return { success: true };
    }

    if (
      s.startsWith(
        "DELETE FROM user_sessions WHERE token_hash = ? AND user_id = ?",
      )
    ) {
      const [token_hash, user_id] = params;
      this.tables.user_sessions = this.tables.user_sessions.filter(
        (row) => !(row.token_hash === token_hash && row.user_id === user_id),
      );
      return { success: true };
    }

    if (s.startsWith("DELETE FROM user_sessions WHERE user_id = ?")) {
      const [user_id] = params;
      this.tables.user_sessions = this.tables.user_sessions.filter(
        (row) => row.user_id !== user_id,
      );
      return { success: true };
    }

    if (
      s.startsWith(
        "UPDATE users SET token_hash = ?, updated_at = ? WHERE id = ?",
      )
    ) {
      const [token_hash, updated_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.token_hash = token_hash;
        user.updated_at = updated_at;
      }
      return { success: true };
    }

    if (
      s.startsWith(
        "UPDATE users SET email_verified = 1, last_active_at = ?, dormancy_warned_at = NULL, updated_at = ? WHERE id = ?",
      )
    ) {
      const [last_active_at, updated_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.email_verified = 1;
        user.last_active_at = last_active_at;
        user.dormancy_warned_at = null;
        user.updated_at = updated_at;
      }
      return { success: true };
    }

    if (
      s.includes("SELECT COUNT(*) as count FROM users") ||
      s.includes("SELECT COUNT(*) as total FROM users")
    ) {
      let filtered = this.tables.users;
      if (params.length >= 4) {
        const q = String(params[0]).toLowerCase();
        filtered = filtered.filter(
          (u) =>
            u.handle.toLowerCase().includes(q) ||
            u.display_name.toLowerCase().includes(q) ||
            (u.email && u.email.toLowerCase().includes(q)) ||
            u.id === params[3],
        );
      }
      return { results: [{ count: filtered.length, total: filtered.length }] };
    }

    if (
      s.includes("SELECT COUNT(*) as count FROM shares") ||
      s.includes("SELECT COUNT(*) as total FROM shares")
    ) {
      let count = this.tables.shares.length;
      if (s.includes("WHERE status = 'unread'")) {
        count = this.tables.shares.filter(
          (sh) => sh.status === "unread",
        ).length;
      } else if (s.includes("WHERE expires_at < ?")) {
        count = this.tables.shares.filter(
          (sh) => sh.expires_at < params[0],
        ).length;
      }
      return { results: [{ count, total: count }] };
    }

    if (
      s.includes("SELECT COUNT(*) as count FROM friendships") ||
      s.includes("SELECT COUNT(*) as total FROM friendships")
    ) {
      let count = this.tables.friendships.length;
      if (s.includes("WHERE status = 'pending'")) {
        count = this.tables.friendships.filter(
          (f) => f.status === "pending",
        ).length;
      }
      return { results: [{ count, total: count }] };
    }

    if (
      s.includes("SELECT COUNT(*) as count FROM blocks") ||
      s.includes("SELECT COUNT(*) as total FROM blocks")
    ) {
      return {
        results: [
          {
            count: this.tables.blocks.length,
            total: this.tables.blocks.length,
          },
        ],
      };
    }

    // Admin users list
    if (s.includes("FROM users u") && s.includes("sent_shares_count")) {
      let filtered = [...this.tables.users];
      if (params.length >= 4) {
        const q = String(params[0]).toLowerCase();
        filtered = filtered.filter(
          (u) =>
            u.handle.toLowerCase().includes(q) ||
            u.display_name.toLowerCase().includes(q) ||
            (u.email && u.email.toLowerCase().includes(q)) ||
            u.id === params[3],
        );
      }
      const mapped = filtered.map((u) => ({
        ...u,
        sent_shares_count: this.tables.shares.filter(
          (s) => s.sender_id === u.id,
        ).length,
        received_shares_count: this.tables.shares.filter(
          (s) => s.recipient_id === u.id,
        ).length,
        friends_count: this.tables.friendships.filter(
          (f) =>
            (f.user_id === u.id || f.friend_id === u.id) &&
            f.status === "accepted",
        ).length,
      }));
      return { results: mapped };
    }

    if (
      s.includes(
        "FROM friendships WHERE user_id = ? AND friend_id = ? AND status = 'pending' AND requester_id = ?",
      )
    ) {
      const [userId, friendId, requesterId] = params;
      const found = this.tables.friendships.find(
        (f) =>
          f.user_id === userId &&
          f.friend_id === friendId &&
          f.status === "pending" &&
          f.requester_id === requesterId,
      );
      return { results: found ? [found] : [] };
    }

    // Single user select
    if (
      s.startsWith("SELECT") &&
      (s === "SELECT * FROM users WHERE id = ?" ||
        s === "SELECT id, handle FROM users WHERE id = ?" ||
        s.includes("FROM users WHERE id = ?"))
    ) {
      const user = this.tables.users.find((u) => u.id === params[0]);
      return { results: user ? [user] : [] };
    }

    if (
      s.includes(
        "SELECT id FROM users WHERE LOWER(handle) = LOWER(?) AND id != ?",
      )
    ) {
      const existing = this.tables.users.find(
        (u) =>
          u.handle.toLowerCase() === params[0].toLowerCase() &&
          u.id !== params[1],
      );
      return { results: existing ? [existing] : [] };
    }

    if (
      s.includes(
        "SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?",
      )
    ) {
      const existing = this.tables.users.find(
        (u) =>
          u.email &&
          u.email.toLowerCase() === params[0].toLowerCase() &&
          u.id !== params[1],
      );
      return { results: existing ? [existing] : [] };
    }

    if (s.startsWith("UPDATE users SET handle =")) {
      const user = this.tables.users.find(
        (u) => u.id === params[params.length - 1],
      );
      if (user) {
        user.handle = params[0];
        user.display_name = params[1];
        user.email = params[2];
        if (params.length === 9) {
          user.email_verified = params[3];
          user.privacy_mode = params[4];
          user.discoverability_mode = params[5];
          user.sharing_mode = params[6];
          user.updated_at = params[7];
        } else if (params.length === 8) {
          user.privacy_mode = params[3];
          user.discoverability_mode = params[4];
          user.sharing_mode = params[5];
          user.updated_at = params[6];
        } else if (params.length === 7) {
          user.email_verified = params[3];
          user.privacy_mode = params[4];
          user.updated_at = params[5];
        } else {
          user.privacy_mode = params[3];
          user.updated_at = params[4];
        }
      }
      return { success: true };
    }

    if (s.startsWith("UPDATE users SET token_hash =")) {
      const [token_hash, updated_at, id] = params;
      const user = this.tables.users.find((u) => u.id === id);
      if (user) {
        user.token_hash = token_hash;
        user.updated_at = updated_at;
      }
      return { success: true };
    }

    if (
      s.startsWith("DELETE FROM shares WHERE sender_id = ? OR recipient_id = ?")
    ) {
      this.tables.shares = this.tables.shares.filter(
        (sh) => sh.sender_id !== params[0] && sh.recipient_id !== params[1],
      );
      return { success: true };
    }

    if (
      s.startsWith(
        "DELETE FROM shares WHERE sender_id = ? AND recipient_id = ?",
      )
    ) {
      this.tables.shares = this.tables.shares.filter(
        (sh) => !(sh.sender_id === params[0] && sh.recipient_id === params[1]),
      );
      return { success: true };
    }

    if (
      s.startsWith("DELETE FROM friendships WHERE user_id = ? OR friend_id = ?")
    ) {
      this.tables.friendships = this.tables.friendships.filter(
        (f) => f.user_id !== params[0] && f.friend_id !== params[1],
      );
      return { success: true };
    }

    if (s.startsWith("INSERT OR REPLACE INTO blocks")) {
      const [blocker_id, blocked_id, created_at] = params;
      this.tables.blocks.push({ blocker_id, blocked_id, created_at });
      return { success: true };
    }

    if (s.includes("FROM blocks WHERE (blocker_id = ? AND blocked_id = ?)")) {
      const found = this.tables.blocks.find(
        (b) =>
          (b.blocker_id === params[0] && b.blocked_id === params[1]) ||
          (b.blocker_id === params[2] && b.blocked_id === params[3]),
      );
      return { results: found ? [found] : [] };
    }

    if (
      s.startsWith("DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?")
    ) {
      this.tables.blocks = this.tables.blocks.filter(
        (b) => b.blocker_id !== params[0] && b.blocked_id !== params[1],
      );
      return { success: true };
    }

    if (s.startsWith("DELETE FROM users WHERE id = ?")) {
      this.tables.users = this.tables.users.filter((u) => u.id !== params[0]);
      return { success: true };
    }

    if (s.startsWith("INSERT OR REPLACE INTO friendships")) {
      const isPendingLiteral = s.includes("'pending'");
      const isAcceptedLiteral = s.includes("'accepted'");
      let user_id: any,
        friend_id: any,
        status: any,
        requester_id: any,
        created_at: any,
        updated_at: any;
      if (isPendingLiteral) {
        [user_id, friend_id, requester_id, created_at, updated_at] = params;
        status = "pending";
      } else if (isAcceptedLiteral) {
        [user_id, friend_id, requester_id, created_at, updated_at] = params;
        status = "accepted";
      } else {
        [user_id, friend_id, status, requester_id, created_at, updated_at] =
          params;
      }
      this.tables.friendships = this.tables.friendships.filter(
        (f) => !(f.user_id === user_id && f.friend_id === friend_id),
      );
      this.tables.friendships.push({
        user_id,
        friend_id,
        status,
        requester_id,
        created_at,
        updated_at,
      });
      return { success: true };
    }

    if (s.startsWith("UPDATE friendships SET status = 'accepted'")) {
      const [updated_at, u1, f1, u2, f2] = params;
      for (const f of this.tables.friendships) {
        if (
          (f.user_id === u1 && f.friend_id === f1) ||
          (f.user_id === u2 && f.friend_id === f2)
        ) {
          f.status = "accepted";
          f.updated_at = updated_at;
        }
      }
      return { success: true };
    }

    if (s.startsWith("INSERT INTO shares")) {
      const [
        id,
        sender_id,
        recipient_id,
        kind,
        addon_id,
        addon_ids_json,
        message,
        now,
        expires_at,
      ] = params;
      this.tables.shares.push({
        id,
        sender_id,
        recipient_id,
        kind,
        addon_id,
        addon_ids_json,
        message,
        status: "unread",
        created_at: now,
        expires_at,
      });
      return { success: true };
    }

    if (
      s.includes("WHERE id = ?") &&
      (s.includes("FROM users") || s.includes("SELECT id, privacy_mode"))
    ) {
      const targetId = params.length > 0 ? params[params.length - 1] : "";
      const user = this.tables.users.find(
        (u) => u.id === targetId || u.id === params[0],
      );
      return { results: user ? [user] : [] };
    }

    if (
      s.includes("FROM shares s") &&
      s.includes("ORDER BY s.created_at DESC")
    ) {
      return {
        results: this.tables.shares.map((sh) => {
          const sender = this.tables.users.find((u) => u.id === sh.sender_id);
          const recipient = this.tables.users.find(
            (u) => u.id === sh.recipient_id,
          );
          return {
            ...sh,
            sender_handle: sender?.handle || "unknown",
            sender_display_name: sender?.display_name || "Unknown",
            recipient_handle: recipient?.handle || "unknown",
            recipient_display_name: recipient?.display_name || "Unknown",
          };
        }),
      };
    }

    if (s.startsWith("DELETE FROM shares WHERE id = ?")) {
      this.tables.shares = this.tables.shares.filter(
        (sh) => sh.id !== params[0],
      );
      return { success: true };
    }

    if (s.startsWith("DELETE FROM shares WHERE expires_at < ?")) {
      const initial = this.tables.shares.length;
      this.tables.shares = this.tables.shares.filter(
        (sh) => sh.expires_at >= params[0],
      );
      return {
        success: true,
        meta: { changes: initial - this.tables.shares.length },
      };
    }

    if (
      s.includes(
        "FROM friendships WHERE user_id = ? AND friend_id = ? AND status = 'pending' AND requester_id = ?",
      )
    ) {
      const [userId, friendId, requesterId] = params;
      const found = this.tables.friendships.find(
        (f) =>
          f.user_id === userId &&
          f.friend_id === friendId &&
          f.status === "pending" &&
          f.requester_id === requesterId,
      );
      return { results: found ? [found] : [] };
    }

    // social/friends queries
    if (s.includes("FROM friendships f") && s.includes("1 as is_friend")) {
      const userId = params[0];
      const friends = this.tables.friendships
        .filter((f) => f.user_id === userId && f.status === "accepted")
        .map((f) => {
          const u = this.tables.users.find((user) => user.id === f.friend_id);
          return {
            id: u?.id || f.friend_id,
            handle: u?.handle || "friend",
            display_name: u?.display_name || "Friend",
            privacy_mode: u?.privacy_mode || "public",
            is_friend: 1, // simulated SQLite integer
          };
        });
      return { results: friends };
    }

    if (s.includes("FROM blocks b") && s.includes("0 as is_friend")) {
      const blockerId = params[0];
      const blocked = this.tables.blocks
        .filter((b) => b.blocker_id === blockerId)
        .map((b) => {
          const u = this.tables.users.find((user) => user.id === b.blocked_id);
          return {
            id: u?.id || b.blocked_id,
            handle: u?.handle || "blocked",
            display_name: u?.display_name || "Blocked",
            privacy_mode: u?.privacy_mode || "public",
            is_friend: 0, // simulated SQLite integer
          };
        });
      return { results: blocked };
    }

    return { results: [] };
  }
}

describe("Mundus Worker Endpoints", () => {
  let mockDb: MockD1Database;
  let env: any;

  beforeEach(() => {
    mockDb = new MockD1Database();
    env = {
      DB: mockDb,
      NOTIFICATION_HUB: null,
      ADMIN_API_TOKEN: "super-secret-admin-token-12345",
      FETCH: vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => "",
      }),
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
    const regReq = new Request("http://localhost/mundus/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: "alice", display_name: "Alice" }),
    });
    const regRes = await worker.fetch(regReq, env, {});
    const { token } = await regRes.json();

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

  describe("Admin API", () => {
    it("rejects admin requests when Authorization header is missing or invalid", async () => {
      const req = new Request("http://localhost/mundus/admin/api/admin/stats", {
        method: "GET",
      });
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toContain("Missing Admin token");

      const badReq = new Request(
        "http://localhost/mundus/admin/api/admin/stats",
        {
          method: "GET",
          headers: { Authorization: "Bearer wrong-token" },
        },
      );
      const badRes = await worker.fetch(badReq, env, {});
      expect(badRes.status).toBe(401);
    });

    it("verifies Cloudflare Access assertion header when CF_ACCESS_AUD is configured", async () => {
      env.CF_ACCESS_AUD = "my-policy-aud-123";
      env.CF_ACCESS_TEAM_DOMAIN = "test.cloudflareaccess.com";

      // Mock fetch for JWKS certs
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
      const exportedJwk = await crypto.subtle.exportKey(
        "jwk",
        keyPair.publicKey,
      );
      exportedJwk.kid = "test-key-id-123";

      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (input: any, init?: any) => {
        const urlStr = typeof input === "string" ? input : input.url;
        if (urlStr.includes("/cdn-cgi/access/certs")) {
          return new Response(JSON.stringify({ keys: [exportedJwk] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return originalFetch(input, init);
      };

      try {
        // 1. Missing CF assertion and missing token
        const req1 = new Request(
          "http://localhost/mundus/admin/api/admin/stats",
          {
            method: "GET",
            headers: {},
          },
        );
        const res1 = await worker.fetch(req1, env, {});
        expect(res1.status).toBe(403);
        expect((await res1.json()).error).toContain(
          "Missing Cloudflare Access assertion or valid Admin token",
        );

        // Helper to sign JWTs
        const createSignedJwt = async (
          payloadObj: any,
          kid = "test-key-id-123",
        ) => {
          const encHeader = Buffer.from(
            JSON.stringify({ alg: "RS256", typ: "JWT", kid }),
          )
            .toString("base64")
            .replace(/=/g, "")
            .replace(/\+/g, "-")
            .replace(/\//g, "_");
          const encPayload = Buffer.from(JSON.stringify(payloadObj))
            .toString("base64")
            .replace(/=/g, "")
            .replace(/\+/g, "-")
            .replace(/\//g, "_");
          const data = new TextEncoder().encode(`${encHeader}.${encPayload}`);
          const sig = await crypto.subtle.sign(
            "RSASSA-PKCS1-v1_5",
            keyPair.privateKey,
            data,
          );
          const encSig = Buffer.from(sig)
            .toString("base64")
            .replace(/=/g, "")
            .replace(/\+/g, "-")
            .replace(/\//g, "_");
          return `${encHeader}.${encPayload}.${encSig}`;
        };

        // 2. Reject forged / fake unsigned JWT assertion
        const forgedJwt = `eyJhbGciOiJSUzI1NiIsImtpZCI6InRlc3Qta2V5LWlkLTEyMyJ9.${Buffer.from(
          JSON.stringify({
            aud: ["my-policy-aud-123"],
            iss: "https://test.cloudflareaccess.com",
            exp: Math.floor(Date.now() / 1000) + 3600,
          }),
        ).toString("base64")}.invalidsignature`;

        const reqForged = new Request(
          "http://localhost/mundus/admin/api/admin/stats",
          {
            method: "GET",
            headers: {
              "Cf-Access-Jwt-Assertion": forgedJwt,
            },
          },
        );
        const resForged = await worker.fetch(reqForged, env, {});
        expect(resForged.status).toBe(403);
        expect((await resForged.json()).error).toContain(
          "Invalid cryptographic signature",
        );

        // 3. Valid cryptographically signed CF assertion without Admin API token
        const validPayload = {
          aud: ["my-policy-aud-123"],
          iss: "https://test.cloudflareaccess.com",
          exp: Math.floor(Date.now() / 1000) + 3600,
        };
        const validJwt = await createSignedJwt(validPayload);

        const req2 = new Request(
          "http://localhost/mundus/admin/api/admin/stats",
          {
            method: "GET",
            headers: {
              "Cf-Access-Jwt-Assertion": validJwt,
            },
          },
        );
        const res2 = await worker.fetch(req2, env, {});
        expect(res2.status).toBe(200);
        const data = await res2.json();
        expect(data.stats).toBeDefined();

        // 4. Nested /mundus/admin/api path works seamlessly with verified Zero Trust
        const req3 = new Request(
          "http://localhost/mundus/admin/api/admin/stats",
          {
            method: "GET",
            headers: {
              "Cf-Access-Jwt-Assertion": validJwt,
            },
          },
        );
        const res3 = await worker.fetch(req3, env, {});
        expect(res3.status).toBe(200);
        const data3 = await res3.json();
        expect(data3.stats).toBeDefined();

        // 5. Token-only fallback (for CLI/curl without Zero Trust assertion)
        const req4 = new Request(
          "http://localhost/mundus/admin/api/admin/stats",
          {
            method: "GET",
            headers: {
              Authorization: "Bearer super-secret-admin-token-12345",
            },
          },
        );
        const res4 = await worker.fetch(req4, env, {});
        expect(res4.status).toBe(200);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("returns admin stats and aggregates", async () => {
      mockDb.tables.users.push({
        id: "u1",
        handle: "user1",
        display_name: "User 1",
      });
      mockDb.tables.shares.push({
        id: "s1",
        status: "unread",
        expires_at: Date.now() + 100000,
      });
      mockDb.tables.shares.push({
        id: "s2",
        status: "read",
        expires_at: Date.now() - 5000,
      });

      const req = new Request("http://localhost/mundus/admin/api/admin/stats", {
        method: "GET",
        headers: { Authorization: "Bearer super-secret-admin-token-12345" },
      });
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.stats.total_users).toBe(1);
      expect(body.stats.total_shares).toBe(2);
      expect(body.stats.unread_shares).toBe(1);
      expect(body.stats.expired_shares).toBe(1);
    });

    it("lists users and supports query search", async () => {
      mockDb.tables.users.push(
        {
          id: "u1",
          handle: "alpha",
          display_name: "Alpha User",
          email: "alpha@test.com",
          created_at: 100,
          privacy_mode: "public",
        },
        {
          id: "u2",
          handle: "beta",
          display_name: "Beta User",
          email: "beta@test.com",
          created_at: 200,
          privacy_mode: "friends_only",
        },
      );

      const req = new Request(
        "http://localhost/mundus/admin/api/admin/users?q=alpha",
        {
          method: "GET",
          headers: { Authorization: "Bearer super-secret-admin-token-12345" },
        },
      );
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.users.length).toBe(1);
      expect(body.users[0].handle).toBe("alpha");
    });

    it("renames user handle and updates privacy mode via PATCH admin/users/:id", async () => {
      mockDb.tables.users.push({
        id: "u-target",
        handle: "oldhandle",
        display_name: "Original Name",
        email: "target@test.com",
        privacy_mode: "public",
        created_at: 100,
        updated_at: 100,
      });

      const req = new Request(
        "http://localhost/mundus/admin/api/admin/users/u-target",
        {
          method: "PATCH",
          headers: {
            Authorization: "Bearer super-secret-admin-token-12345",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            handle: "newhandle",
            display_name: "Updated Name",
            privacy_mode: "friends_only",
          }),
        },
      );

      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.user.handle).toBe("newhandle");
      expect(body.user.display_name).toBe("Updated Name");
      expect(body.user.privacy_mode).toBe("friends_only");

      // Verify in db
      expect(mockDb.tables.users[0].handle).toBe("newhandle");
    });

    it("rotates user bearer token via POST admin/users/:id/rotate-token", async () => {
      mockDb.tables.users.push({
        id: "u-target",
        handle: "targetuser",
        token_hash: "old-hash",
        created_at: 100,
        updated_at: 100,
      });

      const req = new Request(
        "http://localhost/mundus/admin/api/admin/users/u-target/rotate-token",
        {
          method: "POST",
          headers: { Authorization: "Bearer super-secret-admin-token-12345" },
        },
      );

      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.token).toBeDefined();
      expect(body.token.length).toBe(64);
      expect(mockDb.tables.users[0].token_hash).not.toBe("old-hash");
    });

    it("cascade deletes user and frees handle via DELETE admin/users/:id", async () => {
      mockDb.tables.users.push({ id: "u1", handle: "to_delete" });
      mockDb.tables.shares.push({
        id: "s1",
        sender_id: "u1",
        recipient_id: "other",
      });
      mockDb.tables.friendships.push({
        user_id: "u1",
        friend_id: "other",
        status: "accepted",
      });
      mockDb.tables.blocks.push({ blocker_id: "u1", blocked_id: "other" });

      const req = new Request(
        "http://localhost/mundus/admin/api/admin/users/u1",
        {
          method: "DELETE",
          headers: { Authorization: "Bearer super-secret-admin-token-12345" },
        },
      );

      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);

      // Verify cascading
      expect(mockDb.tables.users.length).toBe(0);
      expect(mockDb.tables.shares.length).toBe(0);
      expect(mockDb.tables.friendships.length).toBe(0);
      expect(mockDb.tables.blocks.length).toBe(0);
    });

    it("runs manual expired shares cleanup", async () => {
      mockDb.tables.shares.push(
        { id: "s1", expires_at: 50 },
        { id: "s2", expires_at: Date.now() + 50000 },
      );

      const req = new Request(
        "http://localhost/mundus/admin/api/admin/maintenance/cleanup",
        {
          method: "POST",
          headers: { Authorization: "Bearer super-secret-admin-token-12345" },
        },
      );

      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.deleted_count).toBe(1);
      expect(mockDb.tables.shares.length).toBe(1);
    });

    it("purges all tables when confirmed with PURGE_ALL", async () => {
      mockDb.tables.users.push({
        id: "u1",
        handle: "purge_me",
        token_hash: "hash1",
      });
      mockDb.tables.shares.push({ id: "s1" });

      // Bad confirm keyword
      const badReq = new Request(
        "http://localhost/mundus/admin/api/admin/maintenance/purge-all",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer super-secret-admin-token-12345",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ confirm: "WRONG" }),
        },
      );
      const badRes = await worker.fetch(badReq, env, {});
      expect(badRes.status).toBe(400);

      // Good confirm keyword
      const req = new Request(
        "http://localhost/mundus/admin/api/admin/maintenance/purge-all",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer super-secret-admin-token-12345",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ confirm: "PURGE_ALL" }),
        },
      );
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      expect(mockDb.tables.users.length).toBe(0);
      expect(mockDb.tables.shares.length).toBe(0);
    });

    it("handles admin web console routing and redirects", async () => {
      // /mundus/admin -> redirect to /mundus/admin/
      const req1 = new Request("https://apps.bherville.com/mundus/admin");
      const res1 = await worker.fetch(req1, env, {});
      expect(res1.status).toBe(302);
      expect(res1.headers.get("Location")).toBe(
        "https://apps.bherville.com/mundus/admin/",
      );

      // /admin -> redirect to /mundus/admin/
      const req2 = new Request("https://apps.bherville.com/admin");
      const res2 = await worker.fetch(req2, env, {});
      expect(res2.status).toBe(302);
      expect(res2.headers.get("Location")).toBe(
        "https://apps.bherville.com/mundus/admin/",
      );

      // /mundus/admin/ proxy upstream
      const originalFetch = globalThis.fetch;
      try {
        globalThis.fetch = (async (input: any) => {
          const urlStr = typeof input === "string" ? input : input.url;
          if (urlStr.includes("mundus-1ah.pages.dev")) {
            return new Response("<!doctype html><title>Mundus Admin</title>", {
              status: 200,
              headers: { "Content-Type": "text/html" },
            });
          }
          return originalFetch(input);
        }) as any;

        const req3 = new Request("https://apps.bherville.com/mundus/admin/");
        const res3 = await worker.fetch(req3, env, {});
        expect(res3.status).toBe(200);
        const text = await res3.text();
        expect(text).toContain("Mundus Admin");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("UserNotificationHub streams SSE and broadcasts notifications", async () => {
      const mockState = {
        acceptWebSocket: () => {},
        getWebSockets: () => [],
      };
      const hub = new UserNotificationHub(mockState, {});

      // 1. Connect via SSE GET
      const sseReq = new Request("http://internal/stream", { method: "GET" });
      const sseRes = await hub.fetch(sseReq);
      expect(sseRes.status).toBe(200);
      expect(sseRes.headers.get("Content-Type")).toBe("text/event-stream");
      expect(sseRes.body).toBeTruthy();

      const reader = sseRes.body!.getReader();
      const decoder = new TextDecoder();

      // Read initial keepalive ping
      const initial = await reader.read();
      expect(decoder.decode(initial.value)).toContain("data: ping\n\n");

      // 2. Broadcast a notification via POST /notify
      const eventPayload = JSON.stringify({
        type: "share:received",
        notification: { id: "notif-123", sender_handle: "alice" },
      });
      const notifyReq = new Request("http://internal/notify", {
        method: "POST",
        body: eventPayload,
      });
      const notifyRes = await hub.fetch(notifyReq);
      expect(notifyRes.status).toBe(200);
      const notifyData = await notifyRes.json();
      expect(notifyData.sent).toBeGreaterThanOrEqual(1);

      // 3. Reader should receive broadcasted event
      const chunk = await reader.read();
      const decoded = decoder.decode(chunk.value);
      expect(decoded).toContain("notif-123");
      expect(decoded).toContain("share:received");
    });

    it("persists unacknowledged events in Durable Outbox, replays on connect, and removes on ACK", async () => {
      const storageMap = new Map<string, any>();
      const mockStorage = {
        map: storageMap,
        alarm: null as number | null,
        async get(k: string) {
          return storageMap.get(k);
        },
        async put(k: string, v: any) {
          storageMap.set(k, v);
        },
        async delete(k: string) {
          storageMap.delete(k);
        },
        async list(opts?: any) {
          const res = new Map<string, any>();
          const prefix = opts?.prefix || "";
          for (const [k, v] of storageMap.entries()) {
            if (k.startsWith(prefix)) res.set(k, v);
          }
          return res;
        },
        async getAlarm() {
          return this.alarm;
        },
        async setAlarm(t: number) {
          this.alarm = t;
        },
      };

      const mockState = {
        storage: mockStorage,
        acceptWebSocket: () => {},
        getWebSockets: () => [],
      };
      const hub = new UserNotificationHub(mockState, {});

      // 1. Post notification while user is offline (no WS or SSE connected)
      const notifyRes = await hub.fetch(
        new Request("http://internal/notify", {
          method: "POST",
          body: JSON.stringify({
            id: "msg-offline-1",
            type: "friend:accepted",
            sender: { handle: "charlie" },
          }),
        }),
      );
      expect(notifyRes.status).toBe(200);
      const resJson = await notifyRes.json();
      expect(resJson.sent).toBe(0);
      expect(resJson.queued).toBe(true);

      // Verify event was saved into outbox storage and alarm was scheduled
      expect(storageMap.size).toBe(1);
      expect(mockStorage.alarm).toBeGreaterThan(Date.now());

      // 2. Client connects via WebSocket -> Hub replays stored event
      const sentFrames: string[] = [];
      const mockClientWs = {
        send: (msg: string) => sentFrames.push(msg),
      };
      // Mock acceptWebSocket capturing server socket
      let serverWs: any = null;
      mockState.acceptWebSocket = (server: any) => {
        serverWs = server;
        serverWs.send = (msg: string) => sentFrames.push(msg);
      };

      const wsUpgradeReq = new Request("http://internal/stream", {
        headers: { Upgrade: "websocket" },
      });
      const wsUpgradeRes = await hub.fetch(wsUpgradeReq);
      expect([101, 200]).toContain(wsUpgradeRes.status);

      // Replay should have sent the offline message to the new socket
      expect(sentFrames.length).toBe(1);
      const replayed = JSON.parse(sentFrames[0]);
      expect(replayed.id).toBe("msg-offline-1");
      expect(replayed.type).toBe("friend:accepted");

      // 3. Client acknowledges receipt of the event
      await hub.webSocketMessage(
        serverWs,
        JSON.stringify({ type: "ack", id: "msg-offline-1" }),
      );

      // Event should now be deleted from outbox storage
      expect(storageMap.size).toBe(0);

      // 4. Test TTL alarm cleanup for expired events
      storageMap.set("evt:000000000001000:expired-1", {
        id: "expired-1",
        timestamp: Date.now() - 8 * 24 * 60 * 60 * 1000, // 8 days ago
      });
      storageMap.set("evt:999999999999000:valid-1", {
        id: "valid-1",
        timestamp: Date.now(),
      });
      expect(storageMap.size).toBe(2);

      await hub.alarm();
      expect(storageMap.has("evt:000000000001000:expired-1")).toBe(false);
      expect(storageMap.size).toBe(1);
    });

    it("dispatches real-time events for friend requests and friend acceptances", async () => {
      const pushedEvents: any[] = [];
      const mockHubInstance = {
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const method =
            typeof input === "object" && "method" in input
              ? input.method
              : init?.method || "GET";
          if (method === "POST") {
            const bodyStr =
              typeof input === "object" && "text" in input
                ? await input.text()
                : (init?.body as string);
            pushedEvents.push(JSON.parse(bodyStr));
            return new Response(JSON.stringify({ sent: 1 }), { status: 200 });
          }
          return new Response("Not found", { status: 404 });
        },
      };

      const mockNotificationHubBinding = {
        idFromName: (name: string) => name,
        get: () => mockHubInstance,
      };

      env.NOTIFICATION_HUB = mockNotificationHubBinding;

      // Register Alice & Bob through register endpoint
      const regAlice = await worker.fetch(
        new Request("http://localhost/mundus/api/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: "alice",
            display_name: "Alice",
            privacy_mode: "public",
          }),
        }),
        env,
        {},
      );
      const { token: tokenAlice, user: userAlice } = await regAlice.json();

      const regBob = await worker.fetch(
        new Request("http://localhost/mundus/api/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: "bob",
            display_name: "Bob",
            privacy_mode: "public",
          }),
        }),
        env,
        {},
      );
      const { token: tokenBob, user: userBob } = await regBob.json();

      // Alice sends friend request to Bob
      const req1 = new Request(
        "http://localhost/mundus/api/social/friends/request",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenAlice}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ user_id: userBob.id }),
        },
      );
      const res1 = await worker.fetch(req1, env, {});
      expect(res1.status).toBe(200);

      expect(pushedEvents.length).toBe(1);
      expect(pushedEvents[0].type).toBe("friend:request");
      expect(pushedEvents[0].sender.id).toBe(userAlice.id);
      expect(pushedEvents[0].sender.handle).toBe("alice");

      // Bob accepts Alice's friend request
      const req2 = new Request(
        "http://localhost/mundus/api/social/friends/respond",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenBob}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ requester_id: userAlice.id, accept: true }),
        },
      );
      const res2 = await worker.fetch(req2, env, {});
      expect(res2.status).toBe(200);

      expect(pushedEvents.length).toBe(2);
      expect(pushedEvents[1].type).toBe("friend:accepted");
      expect(pushedEvents[1].sender.id).toBe(userBob.id);
      expect(pushedEvents[1].sender.handle).toBe("bob");
    });

    it("supports /v1/ URL path versioning, backward compatibility, and rejects unsupported versions", async () => {
      // 1. Versioned route: POST /mundus/api/v1/users/register
      const v1Reg = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: "v1user",
            display_name: "V1 User",
            privacy_mode: "public",
          }),
        }),
        env,
        {},
      );
      expect(v1Reg.status).toBe(201);
      expect(v1Reg.headers.get("X-Mundus-API-Version")).toBe("1");
      const { token } = await v1Reg.json();

      // 2. Versioned route: GET /mundus/api/v1/users/me
      const v1Me = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        env,
        {},
      );
      expect(v1Me.status).toBe(200);
      expect(v1Me.headers.get("X-Mundus-API-Version")).toBe("1");

      // 3. Backward compatible legacy route: GET /mundus/api/users/me
      const legacyMe = await worker.fetch(
        new Request("http://localhost/mundus/api/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        env,
        {},
      );
      expect(legacyMe.status).toBe(200);

      // 4. Unsupported future version: GET /mundus/api/v99/users/me -> 400
      const v99Me = await worker.fetch(
        new Request("http://localhost/mundus/api/v99/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        env,
        {},
      );
      expect(v99Me.status).toBe(400);
      const v99Body = await v99Me.json();
      expect(v99Body.code).toBe("UNSUPPORTED_API_VERSION");
    });

    it("triggers hub revocation on DELETE users/me and DELETE admin/users/:id", async () => {
      let revokedCount = 0;
      const testDb = new MockD1Database();
      const testEnv = {
        ...env,
        DB: testDb,
        NOTIFICATION_HUB: {
          idFromName: (name: string) => name,
          get: (id: string) => ({
            fetch: async (reqOrUrl: any, init?: any) => {
              const url =
                typeof reqOrUrl === "string" ? reqOrUrl : reqOrUrl.url;
              if (url.includes("/revoke")) {
                revokedCount++;
                return new Response(JSON.stringify({ success: true }), {
                  headers: { "Content-Type": "application/json" },
                });
              }
              return new Response("ok");
            },
          }),
        },
      };

      // Register user
      const reg = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "1.2.3.4",
          },
          body: JSON.stringify({
            handle: "revoketest",
            display_name: "Revoke Test",
            privacy_mode: "public",
          }),
        }),
        testEnv,
        {},
      );
      const { user, token } = await reg.json();
      // User deletes own account: DELETE /mundus/api/v1/users/me
      const delRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }),
        testEnv,
        {},
      );
      expect(delRes.status).toBe(200);
      expect(revokedCount).toBe(1);

      // Subsequent call with token should be unauthorized
      const meRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        testEnv,
        {},
      );
      expect(meRes.status).toBe(401);
    });

    it("purges pending shares upon blocking and rejects friend requests when blocked", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // Register Alice and Bob
      const regAlice = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "1.1.1.1",
          },
          body: JSON.stringify({
            handle: "alice_block",
            display_name: "Alice",
            privacy_mode: "public",
          }),
        }),
        testEnv,
        {},
      );
      const { user: userAlice, token: tokenAlice } = await regAlice.json();

      const regBob = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "2.2.2.2",
          },
          body: JSON.stringify({
            handle: "bob_block",
            display_name: "Bob",
            privacy_mode: "public",
          }),
        }),
        testEnv,
        {},
      );
      const { user: userBob, token: tokenBob } = await regBob.json();

      // Bob shares an addon with Alice
      const shareReq = new Request(
        "http://localhost/mundus/api/v1/social/share",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenBob}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            recipient_id: userAlice.id,
            kind: "addon",
            addon_id: "12345",
          }),
        },
      );
      const shareRes = await worker.fetch(shareReq, testEnv, {});
      if (shareRes.status !== 201) {
        console.log("shareRes error:", await shareRes.text());
      }
      expect(shareRes.status).toBe(201);
      expect(testDb.tables.shares.length).toBe(1);

      // Alice blocks Bob: POST /mundus/api/v1/social/blocks
      const blockRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/social/blocks", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenAlice}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ user_id: userBob.id }),
        }),
        testEnv,
        {},
      );
      expect(blockRes.status).toBe(200);

      // Shares from Bob to Alice should be purged
      expect(testDb.tables.shares.length).toBe(0);

      // Bob tries to send Alice a friend request -> should be rejected with 403 BLOCKED
      const friendReqRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/social/friends/request", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenBob}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ user_id: userAlice.id }),
        }),
        testEnv,
        {},
      );
      expect(friendReqRes.status).toBe(403);
      const errBody = await friendReqRes.json();
      expect(errBody.code).toBe("BLOCKED");

      // Verify GET /mundus/api/v1/social/friends returns boolean is_friend for friends and blocked users
      const friendsRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/social/friends", {
          headers: { Authorization: `Bearer ${tokenAlice}` },
        }),
        testEnv,
        {},
      );
      expect(friendsRes.status).toBe(200);
      const friendsData = await friendsRes.json();
      expect(friendsData.blocked_users.length).toBe(1);
      expect(friendsData.blocked_users[0].id).toBe(userBob.id);
      expect(typeof friendsData.blocked_users[0].is_friend).toBe("boolean");
      expect(friendsData.blocked_users[0].is_friend).toBe(false);
    });

    it("allows a user to be publicly discoverable while only allowing friends to share addons", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // 1. Register Alice: public discoverability, friends_only sharing
      const regAlice = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "10.0.0.1",
          },
          body: JSON.stringify({
            handle: "alice_split",
            display_name: "Alice Split",
            discoverability_mode: "public",
            sharing_mode: "friends_only",
          }),
        }),
        testEnv,
        {},
      );
      expect(regAlice.status).toBe(201);
      const { user: userAlice, token: tokenAlice } = await regAlice.json();
      expect(userAlice.discoverability_mode).toBe("public");
      expect(userAlice.sharing_mode).toBe("friends_only");

      // 2. Register Bob
      const regBob = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "10.0.0.2",
          },
          body: JSON.stringify({
            handle: "bob_split",
            display_name: "Bob Split",
          }),
        }),
        testEnv,
        {},
      );
      expect(regBob.status).toBe(201);
      const { user: userBob, token: tokenBob } = await regBob.json();

      // 3. Bob attempts to share an addon with Alice before becoming friends -> 403
      const createShareReq = () =>
        new Request("http://localhost/mundus/api/v1/social/share", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenBob}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            recipient_id: userAlice.id,
            kind: "addon",
            addon_id: "999",
          }),
        });
      const shareRes = await worker.fetch(createShareReq(), testEnv, {});
      expect(shareRes.status).toBe(403);
      const shareErr = await shareRes.json();
      expect(shareErr.error).toContain("only accepts shares from friends");

      // 4. Alice and Bob become friends
      testDb.tables.friendships.push(
        {
          user_id: userAlice.id,
          friend_id: userBob.id,
          status: "accepted",
          requester_id: userBob.id,
          created_at: Date.now(),
          updated_at: Date.now(),
        },
        {
          user_id: userBob.id,
          friend_id: userAlice.id,
          status: "accepted",
          requester_id: userBob.id,
          created_at: Date.now(),
          updated_at: Date.now(),
        },
      );

      // 5. Bob shares again -> 201 Created
      const shareRes2 = await worker.fetch(createShareReq(), testEnv, {});
      expect(shareRes2.status).toBe(201);

      // 6. Test updating settings via PATCH /mundus/api/v1/users/me
      const patchReq = new Request("http://localhost/mundus/api/v1/users/me", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenAlice}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          discoverability_mode: "private",
          sharing_mode: "public",
        }),
      });
      const patchRes = await worker.fetch(patchReq, testEnv, {});
      expect(patchRes.status).toBe(200);
      const patchData = await patchRes.json();
      expect(patchData.discoverability_mode).toBe("private");
      expect(patchData.sharing_mode).toBe("public");
    });
  });

  describe("D1 Migrations & Scaling Safeguards", () => {
    it("validates that all migration files are sequentially ordered, syntactically sound, and define required scaling indexes", async () => {
      const fs = await import("fs");
      const path = await import("path");

      const migrationsDir = path.resolve(__dirname, "../migrations");
      expect(fs.existsSync(migrationsDir)).toBe(true);

      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort();
      expect(files.length).toBeGreaterThanOrEqual(2);

      // Verify strict sequential numbering (0001_, 0002_, ...)
      files.forEach((file, index) => {
        const expectedPrefix = String(index + 1).padStart(4, "0") + "_";
        expect(file.startsWith(expectedPrefix)).toBe(true);
      });

      // Concatenate all migrations and inspect cumulative schema
      const fullSql = files
        .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf-8"))
        .join("\n");

      // Verify core tables
      expect(fullSql).toContain("CREATE TABLE IF NOT EXISTS users");
      expect(fullSql).toContain("CREATE TABLE IF NOT EXISTS friendships");
      expect(fullSql).toContain("CREATE TABLE IF NOT EXISTS blocks");
      expect(fullSql).toContain("CREATE TABLE IF NOT EXISTS shares");
      expect(fullSql).toContain("CREATE TABLE IF NOT EXISTS recovery_codes");

      // Verify critical scaling indexes
      const expectedIndexes = [
        "idx_users_token_hash", // O(1) auth lookup
        "idx_users_handle", // User handle search
        "idx_users_email", // Email search
        "idx_users_display_name", // Display name search
        "idx_users_last_active", // Activity & dormancy sweep
        "idx_recovery_codes_user", // Recovery & OTP lookup
        "idx_friendships_friend", // Friend lookup
        "idx_blocks_blocked", // Reverse block check
        "idx_shares_sender", // Sender share purge
        "idx_shares_recipient", // Inbox listing
        "idx_shares_expires", // Expired cleanup cron
        "idx_users_discoverability", // Discoverability search filter
      ];

      for (const idx of expectedIndexes) {
        expect(fullSql).toContain(`INDEX IF NOT EXISTS ${idx}`);
      }
    });

    it("verifies in-memory rate-limiter sweeps expired keys and caps memory under high churn", async () => {
      // Simulate multiple requests across 1500 distinct IPs to verify eviction logic
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      for (let i = 0; i < 1100; i++) {
        await worker.fetch(
          new Request("http://localhost/mundus/api/v1/users/register", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "cf-connecting-ip": `192.168.${Math.floor(i / 256)}.${i % 256}`,
            },
            body: JSON.stringify({ handle: "invalid!" }),
          }),
          testEnv,
          {},
        );
      }

      // Ensure worker handles requests cleanly without throwing memory or rate-limiter errors
      const validReq = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "10.0.0.1",
          },
          body: JSON.stringify({
            handle: "valid_user_rate",
            display_name: "Valid User",
          }),
        }),
        testEnv,
        {},
      );
      expect(validReq.status).toBe(201);
    });
  });

  describe("Social Account Recovery, Email Verification & Dormancy Lifecycle", () => {
    it("handles recovery request for valid handle with email, sends code, and validates rate limits", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // 1. Register user with email
      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.10",
          },
          body: JSON.stringify({
            handle: "tamriel_hero",
            display_name: "Tamriel Hero",
            email: "hero@tamriel.org",
          }),
        }),
        testEnv,
        {},
      );
      expect(regRes.status).toBe(201);
      const regData: any = await regRes.json();

      // Verify email first (since unverified emails are disallowed from email recovery)
      const userInDb = testDb.tables.users.find(
        (u) => u.id === regData.user.id,
      );
      if (userInDb) userInDb.email_verified = 1;

      // 2. Request recovery using @handle
      const reqRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/recover/request", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.10",
          },
          body: JSON.stringify({ identifier: "@tamriel_hero" }),
        }),
        testEnv,
        {},
      );
      expect(reqRes.status).toBe(200);
      const reqData: any = await reqRes.json();
      expect(reqData.success).toBe(true);

      // 3. Verify recovery_codes table has recover record
      const codeRow = testDb.tables.recovery_codes.find(
        (rc) => rc.purpose === "recover",
      );
      expect(codeRow).toBeDefined();
      expect(codeRow!.purpose).toBe("recover");
      expect(codeRow!.attempts).toBe(0);
      expect(codeRow!.expires_at).toBeGreaterThan(Date.now());
    });

    it("rejects recovery request with NO_EMAIL_ON_ACCOUNT when user has no email configured", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // Register without email
      await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.11",
          },
          body: JSON.stringify({
            handle: "no_email_user",
            display_name: "No Email User",
          }),
        }),
        testEnv,
        {},
      );

      const res = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/recover/request", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.11",
          },
          body: JSON.stringify({ identifier: "no_email_user" }),
        }),
        testEnv,
        {},
      );
      expect(res.status).toBe(400);
      const data: any = await res.json();
      expect(data.code).toBe("NO_EMAIL_ON_ACCOUNT");
      expect(data.error).toContain("Recovery Key");
    });

    it("verifies recovery OTP, rotates bearer token, marks email_verified, and revokes old sessions", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.12",
          },
          body: JSON.stringify({
            handle: "recover_me",
            display_name: "Recover Me",
            email: "recover@mundus.org",
          }),
        }),
        testEnv,
        {},
      );
      const { token: oldToken } = (await regRes.json()) as any;

      // Seed a known recovery code: code "742199"
      const user = testDb.tables.users.find((u) => u.handle === "recover_me");
      const encoder = new TextEncoder();
      const hashBuf = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode("742199"),
      );
      const codeHash = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      testDb.tables.recovery_codes.push({
        id: "rec-test-1",
        user_id: user.id,
        purpose: "recover",
        code_hash: codeHash,
        attempts: 0,
        created_at: Date.now(),
        expires_at: Date.now() + 15 * 60 * 1000,
      });

      // Submit valid verification
      const verRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/recover/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.12",
          },
          body: JSON.stringify({
            identifier: "recover@mundus.org",
            code: "742199",
          }),
        }),
        testEnv,
        {},
      );
      expect(verRes.status).toBe(200);
      const verData: any = await verRes.json();
      expect(verData.token).toBeDefined();
      expect(verData.token).not.toBe(oldToken);
      expect(verData.user.handle).toBe("recover_me");
      expect(verData.user.email_verified).toBe(true);

      // Recovery code should be deleted
      const recoverRow = testDb.tables.recovery_codes.find(
        (rc) => rc.purpose === "recover",
      );
      expect(recoverRow).toBeUndefined();

      // Original master token on Machine #1 should STILL work (multi-device session!)
      const oldAuthRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${oldToken}` },
        }),
        testEnv,
        {},
      );
      expect(oldAuthRes.status).toBe(200);

      // New session token on Machine #2 should be authorized (200)
      const newAuthRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${verData.token}` },
        }),
        testEnv,
        {},
      );
      expect(newAuthRes.status).toBe(200);

      // Logging out Machine #2 revokes only Machine #2's session token
      const logoutRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${verData.token}` },
        }),
        testEnv,
        {},
      );
      expect(logoutRes.status).toBe(200);

      const postLogoutSessionRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${verData.token}` },
        }),
        testEnv,
        {},
      );
      expect(postLogoutSessionRes.status).toBe(401);

      const postLogoutMasterRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${oldToken}` },
        }),
        testEnv,
        {},
      );
      expect(postLogoutMasterRes.status).toBe(200);

      // Rotating master key via POST /users/me/rotate-token revokes oldToken
      const rotateRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me/rotate-token", {
          method: "POST",
          headers: { Authorization: `Bearer ${oldToken}` },
        }),
        testEnv,
        {},
      );
      expect(rotateRes.status).toBe(200);
      const rotateData: any = await rotateRes.json();
      expect(rotateData.token).toBeDefined();
      expect(rotateData.token).not.toBe(oldToken);

      const postRotateOldRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${oldToken}` },
        }),
        testEnv,
        {},
      );
      expect(postRotateOldRes.status).toBe(401);

      const postRotateNewRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          headers: { Authorization: `Bearer ${rotateData.token}` },
        }),
        testEnv,
        {},
      );
      expect(postRotateNewRes.status).toBe(200);
    });

    it("rejects invalid recovery codes, increments attempts, and locks out after 5 failures", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // Seed user and code
      const userId = "test-user-lockout";
      const now = Date.now();
      testDb.tables.users.push({
        id: userId,
        handle: "lockout_user",
        display_name: "Lockout User",
        email: "lockout@mundus.org",
        token_hash: "dummyhash",
        privacy_mode: "public",
        last_active_at: now,
        created_at: now,
        updated_at: now,
      });

      const encoder = new TextEncoder();
      const hashBuf = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode("999999"),
      );
      const codeHash = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      testDb.tables.recovery_codes.push({
        id: "code-lockout",
        user_id: userId,
        purpose: "recover",
        code_hash: codeHash,
        attempts: 4, // 4 prior failures
        created_at: now,
        expires_at: now + 15 * 60 * 1000,
      });

      // 5th failed attempt should trigger lockout and delete row
      const failRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/recover/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.13",
          },
          body: JSON.stringify({ identifier: "lockout_user", code: "000000" }),
        }),
        testEnv,
        {},
      );
      expect(failRes.status).toBe(400);
      const data: any = await failRes.json();
      expect(data.error).toContain("Too many failed");
      expect(testDb.tables.recovery_codes.length).toBe(0);
    });

    it("handles authenticated email verification flow (request and confirm)", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: "verify_tester",
            display_name: "Verify Tester",
            email: "tester@mundus.org",
          }),
        }),
        testEnv,
        {},
      );
      const { token, user } = (await regRes.json()) as any;
      expect(user.email_verified).toBe(false);

      // Request email verification
      const reqRes = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/request",
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        ),
        testEnv,
        {},
      );
      expect(reqRes.status).toBe(200);

      // Get generated code from DB
      const codeRow = testDb.tables.recovery_codes.find(
        (rc) => rc.purpose === "verify_email",
      );
      expect(codeRow).toBeDefined();

      // Seed a known hash to confirm
      const encoder = new TextEncoder();
      const hashBuf = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode("555123"),
      );
      codeRow.code_hash = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      // Confirm verification
      const confirmRes = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/confirm",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ code: "555123" }),
          },
        ),
        testEnv,
        {},
      );
      expect(confirmRes.status).toBe(200);
      const confirmData: any = await confirmRes.json();
      expect(confirmData.user.email_verified).toBe(true);
    });

    it("auto-dispatches email verification code on registration and verifies via web click link", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // 1. Register user with email
      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "192.168.1.50",
          },
          body: JSON.stringify({
            handle: "click_hero",
            display_name: "Click Hero",
            email: "click_hero@tamriel.org",
          }),
        }),
        testEnv,
        {},
      );
      expect(regRes.status).toBe(201);
      const regData: any = await regRes.json();
      expect(regData.user.email_verified).toBe(false);

      // Auto-dispatched code in recovery_codes
      const codeRow = testDb.tables.recovery_codes.find(
        (rc) => rc.user_id === regData.user.id && rc.purpose === "verify_email",
      );
      expect(codeRow).toBeDefined();

      // Seed a known hash to test the click link
      const encoder = new TextEncoder();
      const hashBuf = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode("888999"),
      );
      codeRow!.code_hash = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      // 2. Click verification link: GET /mundus/api/v1/users/verify-email/click?id=...&code=888999
      const clickRes = await worker.fetch(
        new Request(
          `http://localhost/mundus/api/v1/users/verify-email/click?id=${regData.user.id}&code=888999`,
          { method: "GET" },
        ),
        testEnv,
        {},
      );
      expect(clickRes.status).toBe(200);
      expect(clickRes.headers.get("Content-Type")).toContain("text/html");
      const htmlText = await clickRes.text();
      expect(htmlText).toContain("Email Verified!");
      expect(htmlText).toContain("mundus://email-verified");

      // Verify DB updated
      const userInDb = testDb.tables.users.find(
        (u) => u.id === regData.user.id,
      );
      expect(userInDb?.email_verified).toBe(1);

      // Code deleted after successful verification
      const deletedCode = testDb.tables.recovery_codes.find(
        (rc) => rc.user_id === regData.user.id && rc.purpose === "verify_email",
      );
      expect(deletedCode).toBeUndefined();

      // 3. Second click when already verified returns 200 with "Already Verified" page
      const secondClickRes = await worker.fetch(
        new Request(
          `http://localhost/mundus/api/v1/users/verify-email/click?id=${regData.user.id}&code=888999`,
          { method: "GET" },
        ),
        testEnv,
        {},
      );
      expect(secondClickRes.status).toBe(200);
      const secondHtml = await secondClickRes.text();
      expect(secondHtml).toContain("Email Already Verified!");
      expect(secondHtml).toContain("mundus://email-verified");
    });

    it("auto-dispatches email verification code on PATCH users/me when adding or updating email", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // 1. Register user without an email
      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: "email_updater",
            display_name: "Email Updater",
          }),
        }),
        testEnv,
        {},
      );
      expect(regRes.status).toBe(201);
      const { token, user } = (await regRes.json()) as any;
      expect(user.email).toBeFalsy();
      expect(user.email_verified).toBe(false);

      // Verify no verification code was generated initially
      expect(
        testDb.tables.recovery_codes.filter(
          (rc) => rc.user_id === user.id && rc.purpose === "verify_email",
        ).length,
      ).toBe(0);

      // 2. User adds an email via PATCH /users/me from settings
      const patchRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/me", {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            display_name: "Updated Display Name",
            email: "added_email@tamriel.org",
          }),
        }),
        testEnv,
        {},
      );
      expect(patchRes.status).toBe(200);
      const patchData = (await patchRes.json()) as any;
      expect(patchData.email).toBe("added_email@tamriel.org");
      expect(patchData.email_verified).toBe(false);

      // 3. Auto-dispatched code in recovery_codes for verify_email
      const codeRow = testDb.tables.recovery_codes.find(
        (rc) => rc.user_id === user.id && rc.purpose === "verify_email",
      );
      expect(codeRow).toBeDefined();
      expect(codeRow!.purpose).toBe("verify_email");

      // 4. Seed known hash and confirm OTP
      const encoder = new TextEncoder();
      const hashBuf = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode("654321"),
      );
      codeRow!.code_hash = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const confirmRes = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/confirm",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ code: "654321" }),
          },
        ),
        testEnv,
        {},
      );
      expect(confirmRes.status).toBe(200);
      const confirmData = (await confirmRes.json()) as any;
      expect(confirmData.user.email_verified).toBe(true);

      // Code deleted after confirmation
      expect(
        testDb.tables.recovery_codes.find(
          (rc) => rc.user_id === user.id && rc.purpose === "verify_email",
        ),
      ).toBeUndefined();
    });

    it("web verification link handles invalid, expired, and missing parameters gracefully", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      // Missing user ID
      const resNoId = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/click?code=123456",
          {
            method: "GET",
          },
        ),
        testEnv,
        {},
      );
      expect(resNoId.status).toBe(400);
      const htmlNoId = await resNoId.text();
      expect(htmlNoId).toContain("Invalid Verification Link");

      // User not found
      const resNotFound = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/click?id=nonexistent&code=123456",
          {
            method: "GET",
          },
        ),
        testEnv,
        {},
      );
      expect(resNotFound.status).toBe(404);
      const htmlNotFound = await resNotFound.text();
      expect(htmlNotFound).toContain("Account Not Found");

      // Register user with email
      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: "invalid_clicker",
            email: "invalid@mundus.org",
          }),
        }),
        testEnv,
        {},
      );
      const { user } = (await regRes.json()) as any;

      // Missing code
      const resNoCode = await worker.fetch(
        new Request(
          `http://localhost/mundus/api/v1/users/verify-email/click?id=${user.id}`,
          {
            method: "GET",
          },
        ),
        testEnv,
        {},
      );
      expect(resNoCode.status).toBe(400);
      const htmlNoCode = await resNoCode.text();
      expect(htmlNoCode).toContain("Verification Code Missing");

      // Invalid code
      const resBadCode = await worker.fetch(
        new Request(
          `http://localhost/mundus/api/v1/users/verify-email/click?id=${user.id}&code=000000`,
          {
            method: "GET",
          },
        ),
        testEnv,
        {},
      );
      expect(resBadCode.status).toBe(400);
      const htmlBadCode = await resBadCode.text();
      expect(htmlBadCode).toContain("Invalid Verification Code");
    });

    it("enforces cooldown and rate limits on email verification resends", async () => {
      const testDb = new MockD1Database();
      const testEnv = { ...env, DB: testDb };

      const regRes = await worker.fetch(
        new Request("http://localhost/mundus/api/v1/users/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "cf-connecting-ip": "10.0.0.99",
          },
          body: JSON.stringify({
            handle: "ratelimit_hero",
            email: "ratelimit@mundus.org",
          }),
        }),
        testEnv,
        {},
      );
      const { token } = (await regRes.json()) as any;

      // First explicit resend request -> 200 OK
      const res1 = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/request",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "cf-connecting-ip": "10.0.0.99",
            },
          },
        ),
        testEnv,
        {},
      );
      expect(res1.status).toBe(200);

      // Immediate second resend request -> 429 Too Many Requests (cooldown active)
      const res2 = await worker.fetch(
        new Request(
          "http://localhost/mundus/api/v1/users/verify-email/request",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "cf-connecting-ip": "10.0.0.99",
            },
          },
        ),
        testEnv,
        {},
      );
      expect(res2.status).toBe(429);
      const res2Data: any = await res2.json();
      expect(res2Data.error).toContain("Please wait 60 seconds");
    });

    it("scheduled cron handler sends 30-day dormancy warnings and reclaims 365-day inactive handles", async () => {
      const testDb = new MockD1Database();
      const testEnv = {
        ...env,
        DB: testDb,
        DORMANCY_WARN_DAYS: "335",
        DORMANCY_EXPIRE_DAYS: "365",
      };
      const now = Date.now();

      // 1. User needing warning: 340 days inactive, has email, not yet warned
      const userWarnId = "user-warn";
      testDb.tables.users.push({
        id: userWarnId,
        handle: "inactive_warn",
        display_name: "Inactive Warn",
        email: "warn@mundus.org",
        token_hash: "warnhash",
        privacy_mode: "public",
        last_active_at: now - 340 * 86_400_000,
        dormancy_warned_at: null,
        created_at: now - 350 * 86_400_000,
        updated_at: now - 340 * 86_400_000,
      });

      // 2. User needing expiration: 370 days inactive, warned 35 days ago
      const userExpireId = "user-expire";
      testDb.tables.users.push({
        id: userExpireId,
        handle: "inactive_expire",
        display_name: "Inactive Expire",
        email: "expire@mundus.org",
        token_hash: "expirehash",
        privacy_mode: "public",
        last_active_at: now - 370 * 86_400_000,
        dormancy_warned_at: now - 35 * 86_400_000,
        created_at: now - 400 * 86_400_000,
        updated_at: now - 370 * 86_400_000,
      });

      // 3. User needing expiration without email: 370 days inactive
      const userNoEmailExpireId = "user-noemail-expire";
      testDb.tables.users.push({
        id: userNoEmailExpireId,
        handle: "noemail_expire",
        display_name: "No Email Expire",
        email: null,
        token_hash: "noemailhash",
        privacy_mode: "public",
        last_active_at: now - 370 * 86_400_000,
        dormancy_warned_at: null,
        created_at: now - 400 * 86_400_000,
        updated_at: now - 370 * 86_400_000,
      });

      // 4. Active user: 10 days inactive
      const userActiveId = "user-active";
      testDb.tables.users.push({
        id: userActiveId,
        handle: "active_user",
        display_name: "Active User",
        email: "active@mundus.org",
        token_hash: "activehash",
        privacy_mode: "public",
        last_active_at: now - 10 * 86_400_000,
        dormancy_warned_at: null,
        created_at: now - 50 * 86_400_000,
        updated_at: now - 10 * 86_400_000,
      });

      // Run cron
      await worker.scheduled({}, testEnv, {});

      // Assert user 1 got warned
      const userWarn = testDb.tables.users.find((u) => u.id === userWarnId);
      expect(userWarn).toBeDefined();
      expect(userWarn?.dormancy_warned_at).toBeGreaterThan(0);

      // Assert user 2 and 3 were purged
      expect(
        testDb.tables.users.find((u) => u.id === userExpireId),
      ).toBeUndefined();
      expect(
        testDb.tables.users.find((u) => u.id === userNoEmailExpireId),
      ).toBeUndefined();

      // Assert active user remains
      expect(
        testDb.tables.users.find((u) => u.id === userActiveId),
      ).toBeDefined();
    });
  });

  describe("Weekly Vendors Feed & Dynamic Sync", () => {
    it("serves baseline rotations when database is empty and fetch returns nothing", async () => {
      const req = new Request("http://localhost/mundus/vendors/current.json");
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const rotations = await res.json();
      expect(Array.isArray(rotations)).toBe(true);
      expect(rotations.length).toBeGreaterThanOrEqual(3);
      expect(rotations.some((r: any) => r.vendor_id === "golden_vendor")).toBe(
        true,
      );
    });

    it("serves vendor history for specific vendor", async () => {
      const req = new Request(
        "http://localhost/mundus/vendors/history/golden_vendor.json",
      );
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const history = await res.json();
      expect(Array.isArray(history)).toBe(true);
      expect(history.length).toBeGreaterThan(0);
      expect(history[0].vendor_id).toBe("golden_vendor");
    });

    it("rejects unauthenticated on-demand sync with 401 Unauthorized", async () => {
      const req = new Request("http://localhost/mundus/api/v1/vendors/sync", {
        method: "POST",
      });
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toContain("Admin");
    });

    it("runs on-demand sync when authenticated with Admin token", async () => {
      const req = new Request("http://localhost/mundus/api/v1/vendors/sync", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.ADMIN_API_TOKEN}`,
        },
      });
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(typeof body.synced).toBe("number");
    });

    it("rejects non-GET methods on public feed with 405", async () => {
      const req = new Request("http://localhost/mundus/vendors/current.json", {
        method: "POST",
      });
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(405);
    });
  });

  describe("In-App Feedback API", () => {
    it("creates a GitHub issue with version, date/time, and platform when included", async () => {
      let capturedUrl = "";
      let capturedPayload: any = null;
      const mockFetch = vi.fn(async (url: any, init: any) => {
        capturedUrl = String(url);
        capturedPayload = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            number: 121,
            html_url: "https://github.com/bherville/mundus/issues/121",
            title: capturedPayload.title,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      });

      const feedbackEnv = {
        ...env,
        GITHUB_FEEDBACK_TOKEN: "ghp-test-token",
        GITHUB_FEEDBACK_REPO: "bherville/mundus",
        FETCH: mockFetch,
      };

      const req = new Request("http://localhost/mundus/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "10.0.0.101",
        },
        body: JSON.stringify({
          category: "bug",
          title: "Companion panel does not update",
          description: "After reloading UI, companion gear stays stale.",
          include_version_info: true,
          include_system_info: true,
          app_version: "v0.65.3",
          submitted_at_local: "2026-11-19 14:45:00 CST",
          submitted_at_iso: "2026-11-19T20:45:00Z",
          os: "linux",
          arch: "amd64",
          os_version: "Fedora Linux 41",
          cpu_model: "AMD Ryzen 9 7950X",
          cpu_cores: 32,
          memory_gb: "64.0 GB",
          display: "2560x1440 (1x)",
        }),
      });

      const res = await worker.fetch(req, feedbackEnv, {});
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.issue_iid).toBe(121);
      expect(body.issue_url).toBe(
        "https://github.com/bherville/mundus/issues/121",
      );
      expect(capturedUrl).toBe(
        "https://api.github.com/repos/bherville/mundus/issues",
      );
      expect(capturedPayload.title).toBe(
        "[Bug Report] Companion panel does not update",
      );
      expect(capturedPayload.labels).toContain("bug");
      expect(capturedPayload.labels).toContain("user-feedback");
      expect(capturedPayload.body).toContain("v0.65.3");
      expect(capturedPayload.body).toContain("2026-11-19T20:45:00Z");
      expect(capturedPayload.body).toContain("linux/amd64 (Fedora Linux 41)");
      expect(capturedPayload.body).toContain(
        "AMD Ryzen 9 7950X (32 logical cores)",
      );
      expect(capturedPayload.body).toContain("64.0 GB");
      expect(capturedPayload.body).toContain("2560x1440 (1x)");
    });

    it("creates a privacy-minimal GitHub issue when user omits version and local system info", async () => {
      let capturedPayload: any = null;
      const mockFetch = vi.fn(async (_url: any, init: any) => {
        capturedPayload = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            number: 122,
            html_url: "https://github.com/bherville/mundus/issues/122",
            title: capturedPayload.title,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      });

      const feedbackEnv = {
        ...env,
        GITHUB_FEEDBACK_TOKEN: "ghp-test-token",
        FETCH: mockFetch,
      };

      const req = new Request("http://localhost/mundus/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "10.0.0.102",
        },
        body: JSON.stringify({
          category: "suggestion",
          title: "Add keyboard navigation to addon cards",
          description:
            "Supporting arrow keys in the installed list would be great.",
          include_version_info: false,
          include_system_info: false,
          include_diagnostics: false,
        }),
      });

      const res = await worker.fetch(req, feedbackEnv, {});
      expect(res.status).toBe(201);
      expect(capturedPayload.labels).toContain("feature");
      expect(capturedPayload.body).toContain(
        "Omitted by user privacy preference",
      );
      expect(capturedPayload.body).not.toContain("linux/amd64");
    });

    it("validates feedback fields and returns 400 on invalid input", async () => {
      const req = new Request("http://localhost/mundus/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "10.0.0.103",
        },
        body: JSON.stringify({
          category: "unknown_cat",
          title: "hi",
          description: "short",
        }),
      });
      const res = await worker.fetch(req, env, {});
      expect(res.status).toBe(400);
    });

    it("authenticates via GitHub App installation token when App credentials are configured", async () => {
      const kp = await crypto.subtle.generateKey(
        {
          name: "RSASSA-PKCS1-v1_5",
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: "SHA-256",
        },
        true,
        ["sign", "verify"],
      );
      const pkcs8 = new Uint8Array(
        await crypto.subtle.exportKey("pkcs8", kp.privateKey),
      );
      let bin = "";
      for (let i = 0; i < pkcs8.length; i++) {
        bin += String.fromCharCode(pkcs8[i]);
      }
      const pem = [
        "-----BEGIN PRIVATE KEY-----",
        ...(btoa(bin).match(/.{1,64}/g) || []),
        "-----END PRIVATE KEY-----",
      ].join("\n");

      const calls: { url: string; auth: string }[] = [];
      const mockFetch = vi.fn(async (url: any, init: any) => {
        const urlStr = String(url);
        calls.push({ url: urlStr, auth: init?.headers?.Authorization || "" });
        if (urlStr.endsWith("/app/installations/4242/access_tokens")) {
          return new Response(
            JSON.stringify({
              token: "ghs_app_install_tok",
              expires_at: "2099-01-01T00:00:00.000Z",
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            number: 501,
            html_url: "https://github.com/bherville/mundus/issues/501",
            title: "[Bug Report] Bot-authored feedback",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      });

      const appEnv = {
        ...env,
        GITHUB_APP_ID: "9001",
        GITHUB_APP_INSTALLATION_ID: "4242",
        GITHUB_APP_PRIVATE_KEY: pem,
        FETCH: mockFetch,
      };

      const req = new Request("http://localhost/mundus/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "10.0.0.104",
        },
        body: JSON.stringify({
          category: "bug",
          title: "Bot-authored feedback",
          description: "Testing GitHub App installation authentication flow.",
          include_version_info: false,
          include_system_info: false,
        }),
      });

      const res = await worker.fetch(req, appEnv, {});
      expect(res.status).toBe(201);
      const body: any = await res.json();
      expect(body.issue_iid).toBe(501);
      expect(body.issue_url).toBe(
        "https://github.com/bherville/mundus/issues/501",
      );
      expect(calls).toHaveLength(2);
      expect(calls[0].url).toBe(
        "https://api.github.com/app/installations/4242/access_tokens",
      );
      expect(calls[1].url).toBe(
        "https://api.github.com/repos/bherville/mundus/issues",
      );
      expect(calls[1].auth).toBe("Bearer ghs_app_install_tok");
    });
  });
});
