import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [
		cloudflareTest({
			config: true,
			miniflare: {
				serviceBindings: {
					UI_WORKER(request) {
						const url = new URL(request.url);
						if (url.pathname.startsWith("/rev/") || url.pathname === "/stuff/js/ads.js") {
							return new Response("/* Ads disabled */\n", {
								status: 200,
								headers: {
									"content-type": "application/javascript; charset=utf-8",
									"x-frogie-served-by": "frogie-ui-worker",
								},
							});
						}
						if (
							url.pathname === "/" ||
							url.pathname === "/iframe" ||
							url.pathname === "/calculus/nyc" ||
							url.pathname === "/stuff/selfhosted/buckshot-roulette/" ||
							url.pathname === "/stuff/selfhosted/pizzatower/" ||
							url.pathname === "/stuff/selfhosted/fnf/" ||
							url.pathname === "/stuff/selfhosted/survivorio/" ||
							url.pathname === "/stuff/selfhosted/undertale/" ||
							url.pathname === "/stuff/selfhosted/deltarune/" ||
							url.pathname === "/stuff/selfhosted/mcpe/" ||
							url.pathname === "/stuff/selfhosted/lbp/" ||
							url.pathname === "/stuff/selfhosted/bartblast/" ||
							url.pathname === "/stuff/selfhosted/Dogeminer2/" ||
							url.pathname === "/stuff/selfhosted/danganronpa/" ||
							url.pathname === "/cdn/projects/basketbros-io/"
						) {
							return new Response("ui-ok", {
								status: 200,
								headers: { "x-frogie-served-by": "frogie-ui-worker" },
							});
						}
						return new Response("Not Found", { status: 404 });
					},
					REALTIME_WORKER(request) {
						const url = new URL(request.url);
						return Response.json({ service: "realtime", path: url.pathname });
					},
					PROXY_SHARD_1(request) {
						const range = request.headers.get("range");
						if (range) {
							return new Response("range:" + range, {
								status: 206,
								headers: { "x-frogie-proxy-shard": "1" },
							});
						}
						return new Response("shard-1:" + new URL(request.url).pathname, {
							status: 200,
							headers: { "x-frogie-proxy-shard": "1" },
						});
					},
					PROXY_SHARD_2(request) {
						return new Response("shard-2:" + new URL(request.url).pathname, {
							status: 200,
							headers: { "x-frogie-proxy-shard": "2" },
						});
					},
					PROXY_SHARD_3(request) {
						return new Response("shard-3:" + new URL(request.url).pathname, {
							status: 200,
							headers: { "x-frogie-proxy-shard": "3" },
						});
					},
					PROXY_SHARD_4(request) {
						return new Response("shard-4:" + new URL(request.url).pathname, {
							status: 200,
							headers: { "x-frogie-proxy-shard": "4" },
						});
					},
				},
			},
		}),
	],
});
