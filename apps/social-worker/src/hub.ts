const EVENT_KEY_PREFIX = "evt:";
const MAX_QUEUED_EVENTS = 50;
const EVENT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// UserNotificationHub Durable Object using WebSocket Hibernation, Outbox Storage, and SSE
export class UserNotificationHub {
  state: any;
  env: any;
  sseWriters: Set<WritableStreamDefaultWriter<Uint8Array>>;

  constructor(state: any, env: any) {
    this.state = state;
    this.env = env;
    this.sseWriters = new Set();

    // Configure Cloudflare edge auto-response for WebSocket pings to save compute
    if (
      typeof this.state?.setWebSocketAutoResponse === "function" &&
      typeof (globalThis as any).WebSocketRequestResponsePair !== "undefined"
    ) {
      try {
        const pair = new (globalThis as any).WebSocketRequestResponsePair(
          "ping",
          "pong",
        );
        this.state.setWebSocketAutoResponse(pair);
      } catch {
        // Fallback handled in webSocketMessage
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // 1. WebSocket upgrade request
    if (request.headers.get("Upgrade") === "websocket") {
      const PairClass =
        (globalThis as any).WebSocketPair ||
        class {
          0 = {};
          1 = {};
        };
      const pair = new PairClass();
      const [client, server] = Object.values(pair);

      // Cloudflare WebSocket Hibernation API
      this.state.acceptWebSocket(server);

      // Replay all unacknowledged outbox events upon connect
      if (this.state.storage) {
        try {
          const stored = await this.state.storage.list({
            prefix: EVENT_KEY_PREFIX,
            limit: MAX_QUEUED_EVENTS,
          });
          const now = Date.now();
          for (const [key, ev] of stored) {
            const item: any = ev;
            if (item.timestamp && now - item.timestamp > EVENT_TTL_MS) {
              await this.state.storage.delete(key);
              continue;
            }
            try {
              server.send(JSON.stringify(item));
            } catch {
              break;
            }
          }
        } catch (err) {
          console.warn("Failed to replay outbox on WebSocket connect:", err);
        }
      }

      try {
        return new Response(null, {
          status: 101,
          webSocket: client,
        } as any);
      } catch {
        // Fallback in Node.js test environments that disallow status 101
        return new Response(null, {
          status: 200,
          headers: { "X-WebSocket": "1" },
        });
      }
    }

    // 2. Server-Sent Events (SSE) stream request fallback
    if (request.method === "GET") {
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      this.sseWriters.add(writer);

      // Send initial keep-alive ping
      writer.write(encoder.encode("data: ping\n\n")).catch(() => {
        this.sseWriters.delete(writer);
      });

      // Replay unacknowledged outbox events for SSE client
      if (this.state.storage) {
        try {
          const stored = await this.state.storage.list({
            prefix: EVENT_KEY_PREFIX,
            limit: MAX_QUEUED_EVENTS,
          });
          const now = Date.now();
          for (const [key, ev] of stored) {
            const item: any = ev;
            if (item.timestamp && now - item.timestamp > EVENT_TTL_MS) {
              await this.state.storage.delete(key);
              continue;
            }
            const sseFrame = `id: ${item.id || key}\ndata: ${JSON.stringify(item)}\n\n`;
            writer.write(encoder.encode(sseFrame)).catch(() => {
              this.sseWriters.delete(writer);
            });
          }
        } catch (err) {
          console.warn("Failed to replay outbox on SSE connect:", err);
        }
      }

      // Cleanup writer if the client aborts or disconnects
      if (request.signal) {
        request.signal.addEventListener("abort", () => {
          this.sseWriters.delete(writer);
          try {
            writer.close();
          } catch {}
        });
      }

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 3. Internal notification broadcast push (POST /notify)
    if (request.method === "POST" && url.pathname.endsWith("/notify")) {
      const text = await request.text();
      let event: any;
      try {
        event = JSON.parse(text);
      } catch {
        event = { raw: text };
      }

      const now = Date.now();
      if (!event.id) {
        event.id = crypto.randomUUID();
      }
      if (!event.timestamp) {
        event.timestamp = now;
      }

      // Write-ahead to Durable Outbox before broadcast
      const paddedTime = String(event.timestamp).padStart(15, "0");
      const storageKey = `${EVENT_KEY_PREFIX}${paddedTime}:${event.id}`;
      if (this.state.storage) {
        try {
          await this.state.storage.put(storageKey, event);

          // Ensure 7-day cleanup alarm is scheduled
          const currentAlarm = await this.state.storage.getAlarm();
          if (!currentAlarm) {
            await this.state.storage.setAlarm(now + EVENT_TTL_MS);
          }

          // Enforce max queued events cap
          const allEvts = await this.state.storage.list({
            prefix: EVENT_KEY_PREFIX,
          });
          if (allEvts.size > MAX_QUEUED_EVENTS) {
            const keysToDelete = Array.from(allEvts.keys()).slice(
              0,
              allEvts.size - MAX_QUEUED_EVENTS,
            );
            await Promise.all(
              keysToDelete.map((k) => this.state.storage.delete(k)),
            );
          }
        } catch (err) {
          console.warn("Failed to persist event to Durable Outbox:", err);
        }
      }

      // Broadcast to live hibernated WebSockets
      const payloadStr = JSON.stringify(event);
      const sockets = this.state.getWebSockets
        ? this.state.getWebSockets()
        : [];
      let deliveredWs = 0;
      for (const ws of sockets) {
        try {
          ws.send(payloadStr);
          deliveredWs++;
        } catch {
          // Socket will be cleaned up on close
        }
      }

      // Broadcast to live SSE writers
      const encoder = new TextEncoder();
      const sseData = encoder.encode(
        `id: ${event.id}\ndata: ${payloadStr}\n\n`,
      );
      for (const writer of Array.from(this.sseWriters)) {
        writer.write(sseData).catch(() => {
          this.sseWriters.delete(writer);
        });
      }

      return new Response(
        JSON.stringify({
          sent: deliveredWs + this.sseWriters.size,
          id: event.id,
          queued: true,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    // 4. Internal account revocation / purge push (POST /revoke)
    if (request.method === "POST" && url.pathname.endsWith("/revoke")) {
      const now = Date.now();
      const event = {
        id: crypto.randomUUID(),
        type: "account:deleted",
        timestamp: now,
      };
      const payloadStr = JSON.stringify(event);

      // Purge outbox storage and delete any alarm
      if (this.state.storage) {
        try {
          await this.state.storage.deleteAll();
          if (this.state.storage.deleteAlarm) {
            await this.state.storage.deleteAlarm();
          }
        } catch (err) {
          console.warn("Failed to purge hub storage on revoke:", err);
        }
      }

      // Broadcast to open WebSockets and close them with 4001
      const sockets = this.state.getWebSockets
        ? this.state.getWebSockets()
        : [];
      let closedWs = 0;
      for (const ws of sockets) {
        try {
          ws.send(payloadStr);
          try {
            ws.close(4001, "Account deleted or token revoked");
          } catch {}
          closedWs++;
        } catch {}
      }

      // Broadcast to open SSE writers and close them
      const encoder = new TextEncoder();
      const sseData = encoder.encode(
        `id: ${event.id}\ndata: ${payloadStr}\n\n`,
      );
      for (const writer of Array.from(this.sseWriters)) {
        try {
          writer.write(sseData).catch(() => {});
          writer.close().catch(() => {});
        } catch {}
      }
      this.sseWriters.clear();

      return new Response(
        JSON.stringify({
          success: true,
          closed_connections: closedWs,
          timestamp: now,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    return new Response("Not found", { status: 404 });
  }

  // Handle incoming WebSocket messages (ping/pong and client ACK)
  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message === "string") {
      if (message === "ping") {
        ws.send("pong");
        return;
      }

      try {
        const parsed = JSON.parse(message);
        // Client confirmed receipt of event -> atomically delete from outbox
        if (parsed.type === "ack" && typeof parsed.id === "string") {
          if (this.state.storage) {
            const entries = await this.state.storage.list({
              prefix: EVENT_KEY_PREFIX,
            });
            for (const [key, ev] of entries) {
              if ((ev as any)?.id === parsed.id) {
                await this.state.storage.delete(key);
                break;
              }
            }
          }
        }
      } catch {
        // Non-JSON message ignored
      }
    }
  }

  // Clean up on WebSocket close
  webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    wasClean: boolean,
  ) {
    ws.close(code, "Durable Object closing connection");
  }

  // Durable Object Alarm: automatically purges events older than 7 days
  async alarm() {
    if (!this.state.storage) return;
    try {
      const now = Date.now();
      const entries = await this.state.storage.list({
        prefix: EVENT_KEY_PREFIX,
      });
      let nextEarliestAlarm: number | null = null;

      for (const [key, ev] of entries) {
        const item: any = ev;
        const itemTime = item.timestamp || 0;
        if (now - itemTime >= EVENT_TTL_MS) {
          await this.state.storage.delete(key);
        } else {
          const itemExpiry = itemTime + EVENT_TTL_MS;
          if (!nextEarliestAlarm || itemExpiry < nextEarliestAlarm) {
            nextEarliestAlarm = itemExpiry;
          }
        }
      }

      if (nextEarliestAlarm) {
        await this.state.storage.setAlarm(nextEarliestAlarm);
      }
    } catch (err) {
      console.warn("Failed to run Durable Object TTL alarm:", err);
    }
  }
}
