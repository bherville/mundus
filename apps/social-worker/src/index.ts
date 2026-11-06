import { UserNotificationHub } from "./hub";

export { UserNotificationHub };

interface Env {
  DB: any;
  NOTIFICATION_HUB: any;
}

// In-memory sliding window rate limiter
const rateLimits = new Map<string, { start: number; count: number }>();
function checkRateLimit(key: string, limit: number, windowSec: number): boolean {
  const now = Date.now();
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

function jsonResponse(data: any, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Mundus-Client",
      ...headers,
    },
  });
}

function normalizePath(pathname: string): string {
  let path = pathname.replace(/^\/+|\/+$/g, "");
  // Support both direct /api/... and path-based /mundus/api/...
  if (path.startsWith("mundus/api/")) {
    path = path.slice("mundus/api/".length);
  } else if (path.startsWith("api/")) {
    path = path.slice("api/".length);
  }
  return path;
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Mundus-Client",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    const url = new URL(request.url);
    const path = normalizePath(url.pathname);
    const clientIP = request.headers.get("cf-connecting-ip") || "unknown";

    // 1. User Registration: POST users/register
    if (path === "users/register" && request.method === "POST") {
      if (!checkRateLimit(`reg:${clientIP}`, 5, 3600)) {
        return jsonResponse({ error: "Too many registration attempts. Please try again later." }, 429);
      }

      let body: any;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }

      const rawHandle = typeof body.handle === "string" ? body.handle.trim().replace(/^@/, "") : "";
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(rawHandle)) {
        return jsonResponse({ error: "Handle must be 3-24 characters containing letters, numbers, dots, hyphens, or underscores" }, 400);
      }

      const displayName = typeof body.display_name === "string" && body.display_name.trim() ? body.display_name.trim() : rawHandle;
      const email = typeof body.email === "string" && body.email.trim() ? body.email.trim().toLowerCase() : null;
      const privacyMode = ["public", "friends_only", "private"].includes(body.privacy_mode) ? body.privacy_mode : "public";

      const tokenBytes = new Uint8Array(32);
      crypto.getRandomValues(tokenBytes);
      const token = Array.from(tokenBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
      const tokenHash = await hashToken(token);
      const userId = crypto.randomUUID();
      const now = Date.now();

      try {
        await env.DB.prepare(
          "INSERT INTO users (id, handle, display_name, email, token_hash, privacy_mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(userId, rawHandle, displayName, email, tokenHash, privacyMode, now, now).run();

        return jsonResponse({
          user: {
            id: userId,
            handle: rawHandle,
            display_name: displayName,
            email: email || undefined,
            privacy_mode: privacyMode,
            created_at: now,
            updated_at: now,
          },
          token,
        }, 201);
      } catch (err: any) {
        if (err.message && err.message.includes("UNIQUE")) {
          return jsonResponse({ error: "Handle or email is already taken" }, 409);
        }
        return jsonResponse({ error: "Failed to create user profile: " + err.message }, 500);
      }
    }

    // Authenticate all remaining endpoints via Bearer token
    const authHeader = request.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized: Missing Bearer token" }, 401);
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const tokenHash = await hashToken(token);

    const currentUser: any = await env.DB.prepare(
      "SELECT id, handle, display_name, email, privacy_mode, created_at, updated_at FROM users WHERE token_hash = ?"
    ).bind(tokenHash).first();

    if (!currentUser) {
      return jsonResponse({ error: "Unauthorized: Invalid token" }, 401);
    }

    // 2. Profile: GET users/me, PATCH users/me
    if (path === "users/me") {
      if (request.method === "GET") {
        return jsonResponse(currentUser);
      }
      if (request.method === "PATCH") {
        const body: any = await request.json().catch(() => ({}));
        const newDisplayName = typeof body.display_name === "string" && body.display_name.trim() ? body.display_name.trim() : currentUser.display_name;
        const newEmail = typeof body.email === "string" ? (body.email.trim() ? body.email.trim().toLowerCase() : null) : currentUser.email;
        const newPrivacy = ["public", "friends_only", "private"].includes(body.privacy_mode) ? body.privacy_mode : currentUser.privacy_mode;
        const now = Date.now();

        await env.DB.prepare(
          "UPDATE users SET display_name = ?, email = ?, privacy_mode = ?, updated_at = ? WHERE id = ?"
        ).bind(newDisplayName, newEmail, newPrivacy, now, currentUser.id).run();

        return jsonResponse({
          ...currentUser,
          display_name: newDisplayName,
          email: newEmail,
          privacy_mode: newPrivacy,
          updated_at: now,
        });
      }
    }

    // 3. User Discovery Search: GET users/search?q={query}
    if (path === "users/search" && request.method === "GET") {
      if (!checkRateLimit(`search:${currentUser.id}`, 30, 60)) {
        return jsonResponse({ error: "Rate limit exceeded" }, 429);
      }

      const q = (url.searchParams.get("q") || "").trim().replace(/^@/, "");
      if (!q) {
        return jsonResponse({ users: [] });
      }

      const results = await env.DB.prepare(
        `SELECT u.id, u.handle, u.display_name, u.privacy_mode,
                EXISTS(SELECT 1 FROM friendships f WHERE f.user_id = ? AND f.friend_id = u.id AND f.status = 'accepted') AS is_friend
         FROM users u
         WHERE u.id != ?
           AND u.privacy_mode != 'private'
           AND (u.handle LIKE '%' || ? || '%' OR u.display_name LIKE '%' || ? || '%' OR u.email = ? OR u.id = ?)
           AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = ?))
         ORDER BY
           CASE
             WHEN LOWER(u.handle) = LOWER(?) THEN 1
             WHEN LOWER(u.handle) LIKE LOWER(?) || '%' THEN 2
             ELSE 3
           END,
           u.handle ASC
         LIMIT 20`
      ).bind(
        currentUser.id,
        currentUser.id,
        q,
        q,
        q.toLowerCase(),
        q,
        currentUser.id,
        currentUser.id,
        q,
        q,
      ).all();

      return jsonResponse({
        users: (results.results || []).map((r: any) => ({
          id: r.id,
          handle: r.handle,
          display_name: r.display_name,
          privacy_mode: r.privacy_mode,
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
      const recipientId = typeof body.recipient_id === "string" ? body.recipient_id.trim() : "";
      const kind = body.kind === "list" ? "list" : "addon";
      const addonId = typeof body.addon_id === "string" ? body.addon_id.trim() : null;
      const addonIds = Array.isArray(body.addon_ids) ? body.addon_ids.map((s: any) => String(s).trim()).filter(Boolean) : null;
      const message = typeof body.message === "string" ? body.message.trim().slice(0, 280) : "";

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
        `SELECT id, privacy_mode,
                EXISTS(SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ? AND status = 'accepted') AS is_friend,
                EXISTS(SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)) AS is_blocked
         FROM users WHERE id = ?`
      ).bind(recipientId, currentUser.id, currentUser.id, recipientId, recipientId, currentUser.id, recipientId).first();

      if (!recipient) {
        return jsonResponse({ error: "Recipient not found" }, 404);
      }
      if (recipient.is_blocked) {
        return jsonResponse({ error: "Unable to share with this user" }, 403);
      }
      if (recipient.privacy_mode === "private") {
        return jsonResponse({ error: "This user does not accept shares" }, 403);
      }
      if (recipient.privacy_mode === "friends_only" && !recipient.is_friend) {
        return jsonResponse({ error: "This user only accepts shares from friends" }, 403);
      }

      const shareId = crypto.randomUUID();
      const now = Date.now();
      const expiresAt = now + 30 * 86400 * 1000; // 30-day data retention
      const addonIdsJson = addonIds ? JSON.stringify(addonIds) : null;

      await env.DB.prepare(
        `INSERT INTO shares (id, sender_id, recipient_id, kind, addon_id, addon_ids_json, message, status, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'unread', ?, ?)`
      ).bind(shareId, currentUser.id, recipientId, kind, addonId, addonIdsJson, message, now, expiresAt).run();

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
           ORDER BY s.created_at DESC LIMIT 100`
        ).bind(currentUser.id, now).all();

        const notifications = (records.results || []).map((r: any) => ({
          id: r.id,
          sender_id: r.sender_id,
          sender_handle: r.sender_handle,
          sender_display_name: r.sender_display_name,
          recipient_id: r.recipient_id,
          kind: r.kind,
          addon_id: r.addon_id || undefined,
          addon_ids: r.addon_ids_json ? JSON.parse(r.addon_ids_json) : undefined,
          message: r.message || "",
          status: r.status,
          created_at: r.created_at,
          expires_at: r.expires_at,
        }));

        return jsonResponse({ notifications });
      }
    }

    if (path.startsWith("social/notifications/")) {
      const shareId = path.slice("social/notifications/".length);
      if (request.method === "PATCH") {
        const body: any = await request.json().catch(() => ({}));
        const status = ["read", "installed", "dismissed"].includes(body.status) ? body.status : "read";
        await env.DB.prepare(
          "UPDATE shares SET status = ? WHERE id = ? AND recipient_id = ?"
        ).bind(status, shareId, currentUser.id).run();
        return jsonResponse({ success: true, status });
      }
      if (request.method === "DELETE") {
        await env.DB.prepare(
          "DELETE FROM shares WHERE id = ? AND recipient_id = ?"
        ).bind(shareId, currentUser.id).run();
        return jsonResponse({ success: true });
      }
    }

    // 6. Real-Time Stream (WebSocket or SSE): GET social/notifications/stream
    if (path === "social/notifications/stream") {
      if (request.headers.get("Upgrade") === "websocket" && env.NOTIFICATION_HUB) {
        const doId = env.NOTIFICATION_HUB.idFromName(currentUser.id);
        const hub = env.NOTIFICATION_HUB.get(doId);
        return hub.fetch(request);
      }

      // Fallback: SSE text/event-stream
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      writer.write(encoder.encode("data: ping\n\n"));

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 7. Friends Lifecycle: GET/POST/DELETE social/friends
    if (path === "social/friends") {
      if (request.method === "GET") {
        const friends = await env.DB.prepare(
          `SELECT u.id, u.handle, u.display_name, u.privacy_mode, 1 as is_friend
           FROM friendships f
           JOIN users u ON f.friend_id = u.id
           WHERE f.user_id = ? AND f.status = 'accepted'`
        ).bind(currentUser.id).all();

        const incoming = await env.DB.prepare(
          `SELECT u.id as user_id, u.handle, u.display_name, f.created_at
           FROM friendships f
           JOIN users u ON f.requester_id = u.id
           WHERE f.friend_id = ? AND f.status = 'pending' AND f.requester_id != ?`
        ).bind(currentUser.id, currentUser.id).all();

        const outgoing = await env.DB.prepare(
          `SELECT u.id as user_id, u.handle, u.display_name, f.created_at
           FROM friendships f
           JOIN users u ON f.friend_id = u.id
           WHERE f.requester_id = ? AND f.status = 'pending' AND f.friend_id != ?`
        ).bind(currentUser.id, currentUser.id).all();

        const blocked = await env.DB.prepare(
          `SELECT u.id, u.handle, u.display_name, u.privacy_mode, 0 as is_friend
           FROM blocks b
           JOIN users u ON b.blocked_id = u.id
           WHERE b.blocker_id = ?`
        ).bind(currentUser.id).all();

        return jsonResponse({
          friends: friends.results || [],
          incoming_requests: incoming.results || [],
          outgoing_requests: outgoing.results || [],
          blocked_users: blocked.results || [],
        });
      }
    }

    if (path === "social/friends/request" && request.method === "POST") {
      const body: any = await request.json().catch(() => ({}));
      const targetId = typeof body.user_id === "string" ? body.user_id.trim() : "";
      if (!targetId || targetId === currentUser.id) {
        return jsonResponse({ error: "Invalid target user" }, 400);
      }
      const now = Date.now();
      await env.DB.prepare(
        `INSERT OR REPLACE INTO friendships (user_id, friend_id, status, requester_id, created_at, updated_at)
         VALUES (?, ?, 'pending', ?, ?, ?)`
      ).bind(currentUser.id, targetId, currentUser.id, now, now).run();

      await env.DB.prepare(
        `INSERT OR REPLACE INTO friendships (user_id, friend_id, status, requester_id, created_at, updated_at)
         VALUES (?, ?, 'pending', ?, ?, ?)`
      ).bind(targetId, currentUser.id, currentUser.id, now, now).run();

      return jsonResponse({ success: true });
    }

    if (path === "social/friends/respond" && request.method === "POST") {
      const body: any = await request.json().catch(() => ({}));
      const requesterId = typeof body.requester_id === "string" ? body.requester_id.trim() : "";
      const accept = Boolean(body.accept);
      const now = Date.now();

      if (accept) {
        await env.DB.prepare(
          `UPDATE friendships SET status = 'accepted', updated_at = ?
           WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`
        ).bind(now, currentUser.id, requesterId, requesterId, currentUser.id).run();
      } else {
        await env.DB.prepare(
          `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`
        ).bind(currentUser.id, requesterId, requesterId, currentUser.id).run();
      }

      return jsonResponse({ success: true, accepted: accept });
    }

    if (path.startsWith("social/friends/") && request.method === "DELETE") {
      const friendId = path.slice("social/friends/".length);
      await env.DB.prepare(
        `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`
      ).bind(currentUser.id, friendId, friendId, currentUser.id).run();
      return jsonResponse({ success: true });
    }

    // 8. Blocks: POST social/blocks, DELETE social/blocks/:id
    if (path === "social/blocks" && request.method === "POST") {
      const body: any = await request.json().catch(() => ({}));
      const targetId = typeof body.user_id === "string" ? body.user_id.trim() : "";
      if (!targetId || targetId === currentUser.id) {
        return jsonResponse({ error: "Invalid target user" }, 400);
      }
      const now = Date.now();
      await env.DB.prepare(
        "INSERT OR REPLACE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)"
      ).bind(currentUser.id, targetId, now).run();

      // Remove any existing friendships
      await env.DB.prepare(
        `DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)`
      ).bind(currentUser.id, targetId, targetId, currentUser.id).run();

      return jsonResponse({ success: true });
    }

    if (path.startsWith("social/blocks/") && request.method === "DELETE") {
      const targetId = path.slice("social/blocks/".length);
      await env.DB.prepare(
        "DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?"
      ).bind(currentUser.id, targetId).run();
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: "Endpoint not found: " + path }, 404);
  },

  // Daily cron trigger to expire shares older than 30 days
  async scheduled(event: any, env: Env, ctx: any) {
    const now = Date.now();
    await env.DB.prepare("DELETE FROM shares WHERE expires_at < ?").bind(now).run();
  },
};
