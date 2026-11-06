// UserNotificationHub Durable Object using WebSocket Hibernation
export class UserNotificationHub {
  state: any;
  env: any;

  constructor(state: any, env: any) {
    this.state = state;
    this.env = env;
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

    // Internal notification broadcast push
    if (request.method === "POST" && url.pathname.endsWith("/notify")) {
      const payload = await request.text();
      const sockets = this.state.getWebSockets();
      for (const ws of sockets) {
        try {
          ws.send(payload);
        } catch {
          // Socket will be cleaned up on close
        }
      }
      return new Response(JSON.stringify({ sent: sockets.length }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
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
