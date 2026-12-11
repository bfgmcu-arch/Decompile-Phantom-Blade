import { exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vite-plus/test";
import gatewayWorker from "../src/index";
import uiWorker from "../workers/ui-worker/src/index";

describe("FrogiesArcade multi-Worker gateway", () => {
	it("redirects /redirect2 to /class?domain=roblox", async () => {
		const response = await exports.default.fetch("https://example.com/redirect2", {
			redirect: "manual",
		});

		expect(response.status).toBe(302);
		expect(response.headers.get("location")).toBe("/class?domain=roblox");
	});

	it("redirects /redirect10 to the Ultraviolet Roblox path", async () => {
		const response = await exports.default.fetch("https://example.com/redirect10", {
			redirect: "manual",
		});

		expect(response.status).toBe(302);
		expect(response.headers.get("location")).toBe(
			"/uv/education/hvtrs8%2F-nmw%2Cge%2Frlcy-ulcwbg%2F5054-nmw",
		);
	});

	it("returns 404 for /index.html", async () => {
		const response = await exports.default.fetch("https://example.com/index.html");
		expect(response.status).toBe(404);
	});

	it("routes /api/onlineusers and /api/announcements/ to REALTIME_WORKER", async () => {
		const usersResp = await exports.default.fetch("https://example.com/api/onlineusers");
		expect(usersResp.status).toBe(200);
		expect(await usersResp.json()).toEqual({ service: "realtime", path: "/api/onlineusers" });

		const annResp = await exports.default.fetch("https://example.com/api/announcements/");
		expect(annResp.status).toBe(200);
		expect(await annResp.json()).toEqual({
			service: "realtime",
			path: "/api/announcements/",
		});
	});

	it("serves known UI routes from UI_WORKER", async () => {
		const homeResp = await exports.default.fetch("https://example.com/");
		expect(homeResp.status).toBe(200);
		expect(homeResp.headers.get("x-frogie-served-by")).toBe("frogie-ui-worker");
		expect(await homeResp.text()).toBe("ui-ok");

		const regionResp = await exports.default.fetch("https://example.com/calculus/nyc");
		expect(regionResp.status).toBe(200);
		expect(regionResp.headers.get("x-frogie-served-by")).toBe("frogie-ui-worker");
	});

	it("neutralizes /stuff/js/ads.js and /rev/* ad scripts in UI_WORKER", async () => {
		for (const path of ["/stuff/js/ads.js", "/rev/sus.js", "/rev/int.js"]) {
			const gatewayResp = await exports.default.fetch(`https://example.com${path}`);
			expect(gatewayResp.status).toBe(200);
			expect(gatewayResp.headers.get("x-frogie-served-by")).toBe("frogie-ui-worker");
			expect(gatewayResp.headers.get("x-frogie-proxy-shard")).toBeNull();

			const directResp = await uiWorker.fetch(new Request(`https://example.com${path}`), {
				ASSETS: {
					fetch: async () => new Response("Not Found", { status: 404 }),
				} as unknown as Fetcher,
			});
			expect(directResp.status).toBe(200);
			expect(directResp.headers.get("content-type")).toContain("application/javascript");
			expect(await directResp.text()).toContain("Ads disabled");
		}
	});

	it("falls back from UI_WORKER 404 to a deterministic proxy shard", async () => {
		const resp = await exports.default.fetch("https://example.com/stuff/games/roblox.png");
		expect(resp.status).toBe(200);
		expect(["1", "2", "3", "4"]).toContain(resp.headers.get("x-frogie-proxy-shard"));
	});

	it("spreads regional Wisp relay routes across the 4 proxy shards", async () => {
		const r1 = await exports.default.fetch("https://example.com/tvv4up/");
		const r2 = await exports.default.fetch("https://example.com/0t425w/");
		const r3 = await exports.default.fetch("https://example.com/fjmrut/");
		const r4 = await exports.default.fetch("https://example.com/tt198v/");

		expect(r1.headers.get("x-frogie-proxy-shard")).toBe("1");
		expect(r2.headers.get("x-frogie-proxy-shard")).toBe("2");
		expect(r3.headers.get("x-frogie-proxy-shard")).toBe("3");
		expect(r4.headers.get("x-frogie-proxy-shard")).toBe("4");
	});

	it("routes /stuff/selfhosted/ games directly to proxy shards without hitting UI_WORKER", async () => {
		const resp = await exports.default.fetch("https://example.com/stuff/selfhosted/slope");
		expect(resp.status).toBe(200);
		expect(["1", "2", "3", "4"]).toContain(resp.headers.get("x-frogie-proxy-shard"));
	});

	it("routes Buckshot Roulette entry HTML to UI_WORKER and caches range slices", async () => {
		const entryResp = await exports.default.fetch(
			"https://example.com/stuff/selfhosted/buckshot-roulette/",
		);
		expect(entryResp.status).toBe(200);
		expect(entryResp.headers.get("x-frogie-served-by")).toBe("frogie-ui-worker");

		const partResp = await exports.default.fetch(
			"https://example.com/stuff/selfhosted/buckshot-roulette/GlitchesBuckshot-W-MPsupport.pck.part01?r=0-1048575",
		);
		expect(partResp.status).toBe(200);
		expect(partResp.headers.get("cache-control")).toBe("public, max-age=604800, immutable");
	});

	it("routes all fixed game entry pages to UI_WORKER", async () => {
		const fixedPaths = [
			"/stuff/selfhosted/pizzatower/",
			"/stuff/selfhosted/fnf/",
			"/stuff/selfhosted/survivorio/",
			"/stuff/selfhosted/undertale/",
			"/stuff/selfhosted/deltarune/",
			"/stuff/selfhosted/mcpe/",
			"/stuff/selfhosted/lbp/",
			"/stuff/selfhosted/bartblast/",
			"/stuff/selfhosted/Dogeminer2/",
			"/stuff/selfhosted/danganronpa/",
			"/cdn/projects/basketbros-io/",
		];
		for (const path of fixedPaths) {
			const resp = await exports.default.fetch(`https://example.com${path}`);
			expect(resp.status).toBe(200);
			expect(resp.headers.get("x-frogie-served-by")).toBe("frogie-ui-worker");
		}
	});

	it("rewrites /play/* to /stuff/selfhosted/Dogeminer2/* on proxy shard", async () => {
		const resp = await exports.default.fetch("https://example.com/play/img/bg/bg1.jpg");
		expect(resp.status).toBe(200);
		expect(await resp.text()).toContain(":/stuff/selfhosted/Dogeminer2/img/bg/bg1.jpg");
	});

	it("adds COOP and COEP headers for /stuff/selfhosted/terraria/*", async () => {
		const resp = await exports.default.fetch(
			"https://example.com/stuff/selfhosted/terraria/index.html",
		);
		expect(resp.status).toBe(200);
		expect(resp.headers.get("cross-origin-opener-policy")).toBe("same-origin");
		expect(resp.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
	});

	it("redirects /stuff/selfhosted/superautopets and proxies Super Auto Pets from itch.zone", async () => {
		const redirResp = await exports.default.fetch(
			"https://example.com/stuff/selfhosted/superautopets",
			{ redirect: "manual" },
		);
		expect(redirResp.status).toBe(302);
		expect(redirResp.headers.get("location")).toBe("/stuff/selfhosted/superautopets/");

		const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementationOnce(async () => {
			return new Response(
				'<html><body>ok</body></html><script defer src="https://static.itch.io/htmlgame.js" type="text/javascript"></script>',
				{
					status: 200,
					headers: {
						"content-type": "text/html",
						"x-frame-options": "SAMEORIGIN",
					},
				},
			);
		});
		try {
			const proxyResp = await exports.default.fetch(
				"https://example.com/stuff/selfhosted/superautopets/",
			);
			expect(proxyResp.status).toBe(200);
			expect(proxyResp.headers.get("x-frame-options")).toBeNull();
			expect(proxyResp.headers.get("cache-control")).toBe("no-store");
			expect(await proxyResp.text()).toBe("<html><body>ok</body></html>");
			expect(fetchSpy).toHaveBeenCalledWith(
				"https://html-classic.itch.zone/html/18047452/Production%20WebGL/index.html",
				expect.objectContaining({ method: "GET" }),
			);
		} finally {
			fetchSpy.mockRestore();
		}
	});

	it("rewrites /backdrop.png to Terraria backdrop with COOP/COEP headers", async () => {
		const resp = await exports.default.fetch("https://example.com/backdrop.png");
		expect(resp.status).toBe(200);
		expect(await resp.text()).toContain(":/stuff/selfhosted/terraria/backdrop.png");
		expect(resp.headers.get("cross-origin-opener-policy")).toBe("same-origin");
		expect(resp.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
	});

	it("adds COOP and COEP headers for Danganronpa and framed PSP games only", async () => {
		const danganResp = await exports.default.fetch(
			"https://example.com/stuff/selfhosted/danganronpa/",
		);
		expect(danganResp.status).toBe(200);
		expect(danganResp.headers.get("cross-origin-opener-policy")).toBe("same-origin");
		expect(danganResp.headers.get("cross-origin-embedder-policy")).toBe("require-corp");

		const lbpFrameResp = await exports.default.fetch(
			"https://example.com/iframe?url=/stuff/selfhosted/lbp/",
		);
		expect(lbpFrameResp.status).toBe(200);
		expect(lbpFrameResp.headers.get("cross-origin-opener-policy")).toBe("same-origin");
		expect(lbpFrameResp.headers.get("cross-origin-embedder-policy")).toBe("require-corp");

		const normalFrameResp = await exports.default.fetch(
			"https://example.com/iframe?url=/stuff/selfhosted/fnf/",
		);
		expect(normalFrameResp.status).toBe(200);
		expect(normalFrameResp.headers.get("cross-origin-opener-policy")).toBeNull();
		expect(normalFrameResp.headers.get("cross-origin-embedder-policy")).toBeNull();
	});

	it("retries transient 502 errors on Wisp relay WebSocket upgrades", async () => {
		let attempts = 0;
		const flakyShard = {
			fetch: async () => {
				attempts++;
				if (attempts < 3) {
					return new Response("Bad Gateway", { status: 502 });
				}
				const pair = new WebSocketPair();
				return new Response(null, { status: 101, webSocket: pair[0] });
			},
		} as unknown as Fetcher;
		const resp = await gatewayWorker.fetch(
			new Request("https://example.com/tvv4up/", {
				headers: { upgrade: "websocket" },
			}),
			{
				PROXY_SHARD_1: flakyShard,
				PROXY_SHARD_2: flakyShard,
				PROXY_SHARD_3: flakyShard,
				PROXY_SHARD_4: flakyShard,
			} as unknown as Env,
			{ waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
		);
		expect(attempts).toBe(3);
		expect(resp.status).toBe(101);
		expect(resp.webSocket).toBeDefined();
	});
});
