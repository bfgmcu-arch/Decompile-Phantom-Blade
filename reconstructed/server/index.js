// Reconstructed backend server architecture inferred from the streamed client code
// of https://frogiesarcade.win (Frogie's Arcade v4.35.5).
//
// Note: Static assets, Wisp binary relays, and live WebSocket state live on the
// upstream origin; this file reconstructs the server route layout and WebSocket
// contracts observed in the streamed client HTML/JS.

import express from "express";
import { createServer } from "node:http";
import { join } from "node:path";
import { WebSocketServer } from "ws";
// Wisp server (e.g. @mercuryworkshop/wisp-js / epoxy-tls / libcurl relay)
// handles the WebSocket streams at each regional relay path below.

const PUBLIC_DIR = join(process.cwd(), "client");

const REGIONAL_RELAYS = {
	default: "/tvv4up/",
	nyc: "/c0vsgo/",
	sv: "/0t425w/",
	stockholm: "/9dyy9e/",
	tokyo: "/fjmrut/",
	montreal: "/v1bmez/",
	singapore: "/tt198v/",
	telaviv: "/29pdos/",
};

const app = express();
const server = createServer(app);

// Static pages, /stuff/*, /1nd2h/uq079set.js, /l6xsg4.js, etc.
app.use(express.static(PUBLIC_DIR));

// Proxy browser frame routes (/calculus and /calculus/:region)
app.get("/calculus", (_req, res) => {
	res.sendFile(join(PUBLIC_DIR, "calculus.html"));
});

app.get("/calculus/:region", (req, res, next) => {
	if (!Object.hasOwn(REGIONAL_RELAYS, req.params.region)) {
		return next();
	}
	res.sendFile(join(PUBLIC_DIR, "calculus.html"));
});

// Portable redirect compatibility routes
app.get("/redirect2", (_req, res) => {
	res.redirect(302, "/class?domain=roblox");
});

app.get("/redirect10", (_req, res) => {
	res.redirect(
		302,
		"/uv/education/hvtrs8%2F-nmw%2Cge%2Frlcy-ulcwbg%2F5054-nmw",
	);
});

// WebSocket servers for live online user count and announcements
const onlineUsersWss = new WebSocketServer({ noServer: true });
const announcementsWss = new WebSocketServer({ noServer: true });

function broadcastOnlineUsers() {
	const payload = JSON.stringify({ users: onlineUsersWss.clients.size });
	for (const client of onlineUsersWss.clients) {
		if (client.readyState === 1) {
			client.send(payload);
		}
	}
}

onlineUsersWss.on("connection", (ws) => {
	broadcastOnlineUsers();
	ws.on("close", broadcastOnlineUsers);
});

server.on("upgrade", (req, socket, head) => {
	const url = new URL(req.url ?? "/", "http://localhost");

	if (url.pathname === "/api/onlineusers") {
		onlineUsersWss.handleUpgrade(req, socket, head, (ws) => {
			onlineUsersWss.emit("connection", ws, req);
		});
		return;
	}

	if (url.pathname === "/api/announcements" || url.pathname === "/api/announcements/") {
		announcementsWss.handleUpgrade(req, socket, head, (ws) => {
			announcementsWss.emit("connection", ws, req);
		});
		return;
	}

	// Regional Wisp WebSocket relays:
	// /tvv4up/, /c0vsgo/, /0t425w/, /9dyy9e/, /fjmrut/, /v1bmez/, /tt198v/, /29pdos/
	if (Object.values(REGIONAL_RELAYS).includes(url.pathname)) {
		// Handled upstream by Wisp WebSocket relay server for the corresponding region.
		socket.destroy();
		return;
	}

	socket.destroy();
});

const PORT = Number(process.env.PORT) || 80;
server.listen(PORT, () => {
	console.log(`Reconstructed Frogie's Arcade v4 server listening on port ${PORT}`);
});
