const CALCULUS_REGIONS = new Set([
	"default",
	"nyc",
	"sv",
	"stockholm",
	"tokyo",
	"montreal",
	"singapore",
	"telaviv",
]);

export interface UiWorkerEnv {
	ASSETS: Fetcher;
}

export default {
	async fetch(request: Request, env: UiWorkerEnv): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname.startsWith("/rev/") || url.pathname === "/stuff/js/ads.js") {
			return new Response("/* Ads disabled */\n", {
				status: 200,
				headers: {
					"content-type": "application/javascript; charset=utf-8",
					"cache-control": "public, max-age=300",
					"x-frogie-served-by": "frogie-ui-worker",
				},
			});
		}

		if (url.pathname.startsWith("/calculus/")) {
			const region = url.pathname.slice("/calculus/".length).replace(/\/+$/, "");
			if (CALCULUS_REGIONS.has(region)) {
				const rewritten = new URL("/calculus", url.origin);
				rewritten.search = url.search;
				const resp = await env.ASSETS.fetch(new Request(rewritten.toString(), request));
				const headers = new Headers(resp.headers);
				headers.set("x-frogie-served-by", "frogie-ui-worker");
				return new Response(resp.body, {
					status: resp.status,
					statusText: resp.statusText,
					headers,
				});
			}
		}

		const response = await env.ASSETS.fetch(request);
		if (response.status === 404) {
			return response;
		}

		const headers = new Headers(response.headers);
		headers.set("x-frogie-served-by", "frogie-ui-worker");
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers,
		});
	},
} satisfies ExportedHandler<UiWorkerEnv>;
