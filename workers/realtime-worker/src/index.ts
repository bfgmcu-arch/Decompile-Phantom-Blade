import { DurableObject } from "cloudflare:workers";

export interface RealtimeEnv {
	ONLINE_USERS_HUB: DurableObjectNamespace<OnlineUsersHub>;
}

export class OnlineUsersHub extends DurableObject {
	async fetch(request: Request): Promise<Response> {
		if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
			return Response.json({ users: this.ctx.getWebSockets().length }, { status: 200 });
		}

		const url = new URL(request.url);
		const channel = url.pathname.startsWith("/api/announcements") ? "announcements" : "onlineusers";

		const pair = new WebSocketPair();
		const client = pair[0];
		const server = pair[1];

		this.ctx.acceptWebSocket(server, [channel]);

		if (channel === "onlineusers") {
			this.broadcastOnlineUsers();
		}

		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(_ws: WebSocket, _message: string | ArrayBuffer): Promise<void> {
		// Clients only listen on /api/onlineusers and /api/announcements/.
	}

	async webSocketClose(ws: WebSocket): Promise<void> {
		try {
			ws.close();
		} catch {
			// Already closed
		}
		this.broadcastOnlineUsers();
	}

	async webSocketError(ws: WebSocket): Promise<void> {
		try {
			ws.close();
		} catch {
			// Already closed
		}
		this.broadcastOnlineUsers();
	}

	private broadcastOnlineUsers(): void {
		const sockets = this.ctx.getWebSockets("onlineusers");
		const payload = JSON.stringify({ users: sockets.length });
		for (const socket of sockets) {
			try {
				socket.send(payload);
			} catch {
				// Ignore closed socket during broadcast
			}
		}
	}
}

export default {
	async fetch(request: Request, env: RealtimeEnv): Promise<Response> {
		const url = new URL(request.url);
		if (
			url.pathname === "/api/onlineusers" ||
			url.pathname === "/api/announcements" ||
			url.pathname === "/api/announcements/"
		) {
			const hub = env.ONLINE_USERS_HUB.getByName("global-hub");
			return hub.fetch(request);
		}

		return Response.json({ error: "Not found" }, { status: 404 });
	},
} satisfies ExportedHandler<RealtimeEnv>;
