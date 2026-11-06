// UserNotificationHub Durable Object using WebSocket Hibernation and SSE
export class UserNotificationHub {
  state: any;
  env: any;
  sseWriters: Set<WritableStreamDefaultWriter<Uint8Array>>;

  constructor(state: any, env: any) {
    this.state = state;
    this.env = env;
    this.sseWriters = new Set();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // WebSocket upgrade request
    if (request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      // Cloudflare WebSocket Hibernation API
      this.state.acceptWebSocket(server);

      return new Response(null, {
        status: 101,
        webSocket: client,
      });
    }

    // Server-Sent Events (SSE) stream request
    if (request.method === "GET") {
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      this.sseWriters.add(writer);

      // Send initial keep-alive ping
      writer.write(encoder.encode("data: ping\n\n")).catch(() => {
        this.sseWriters.delete(writer);
      });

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

    // Internal notification broadcast push
    if (request.method === "POST" && url.pathname.endsWith("/notify")) {
      const payload = await request.text();
      const sockets = this.state.getWebSockets
        ? this.state.getWebSockets()
        : [];
      for (const ws of sockets) {
        try {
          ws.send(payload);
        } catch {
          // Socket will be cleaned up on close
        }
      }

      // Broadcast to active SSE writers
      const encoder = new TextEncoder();
      const sseData = encoder.encode(`data: ${payload}\n\n`);
      for (const writer of Array.from(this.sseWriters)) {
        writer.write(sseData).catch(() => {
          this.sseWriters.delete(writer);
        });
      }

      return new Response(
        JSON.stringify({ sent: sockets.length + this.sseWriters.size }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    return new Response("Not found", { status: 404 });
  }

  // Handle incoming WebSocket messages
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message === "string" && message === "ping") {
      ws.send("pong");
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
}
