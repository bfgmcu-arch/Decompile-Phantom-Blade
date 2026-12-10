import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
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
});
