const REDIRECTS: Readonly<Record<string, string>> = {
	"/redirect2": "/class?domain=roblox",
	"/redirect10": "/uv/education/hvtrs8%2F-nmw%2Cge%2Frlcy-ulcwbg%2F5054-nmw",
};

const RELAY_SHARD_MAP: Readonly<Record<string, number>> = {
	"/tvv4up/": 0, // default (Dallas)
	"/c0vsgo/": 0, // nyc
	"/0t425w/": 1, // sv
	"/9dyy9e/": 1, // stockholm
	"/fjmrut/": 2, // tokyo
	"/v1bmez/": 2, // montreal
	"/tt198v/": 3, // singapore
	"/29pdos/": 3, // telaviv
};

function fnv1aHash(input: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

function selectProxyShard(pathname: string, env: Env): Fetcher {
	const shards: readonly Fetcher[] = [
		env.PROXY_SHARD_1,
		env.PROXY_SHARD_2,
		env.PROXY_SHARD_3,
		env.PROXY_SHARD_4,
	];

	const relayIndex = RELAY_SHARD_MAP[pathname];
	if (relayIndex !== undefined) {
		return shards[relayIndex];
	}

	return shards[fnv1aHash(pathname) % shards.length];
}

const FIXED_GAME_ENTRY_PREFIXES: readonly string[] = [
	"/stuff/selfhosted/buckshot-roulette",
	"/stuff/selfhosted/pizzatower",
	"/stuff/selfhosted/fnf",
	"/stuff/selfhosted/survivorio",
	"/stuff/selfhosted/undertale",
	"/stuff/selfhosted/deltarune",
	"/stuff/selfhosted/mcpe",
	"/stuff/selfhosted/lbp",
	"/stuff/selfhosted/bartblast",
	"/stuff/selfhosted/Dogeminer2",
	"/stuff/selfhosted/danganronpa",
	"/cdn/projects/basketbros-io",
];

const SUPER_AUTO_PETS_BASE = "https://html-classic.itch.zone/html/18047452/Production%20WebGL/";

function isFixedGameEntryPath(pathname: string): boolean {
	for (const prefix of FIXED_GAME_ENTRY_PREFIXES) {
		if (pathname === prefix || pathname === `${prefix}/` || pathname === `${prefix}/index.html`) {
			return true;
		}
	}
	return false;
}

function shouldCheckUiWorker(request: Request, pathname: string): boolean {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return false;
	}
	if (request.headers.get("upgrade")?.toLowerCase() === "websocket") {
		return false;
	}
	if (isFixedGameEntryPath(pathname)) {
		return true;
	}
	if (
		pathname.startsWith("/stuff/selfhosted/") ||
		pathname.startsWith("/cdn/") ||
		pathname.startsWith("/apps/") ||
		pathname in RELAY_SHARD_MAP
	) {
		return false;
	}
	return true;
}

function parseRangeQuery(rawRange: string | null): { start: number; end: number } | null {
	if (!rawRange) {
		return null;
	}
	const match = /^(\d+)-(\d+)$/.exec(rawRange);
	if (!match) {
		return null;
	}
	const start = Number(match[1]);
	const end = Number(match[2]);
	if (
		!Number.isSafeInteger(start) ||
		!Number.isSafeInteger(end) ||
		end < start ||
		end - start + 1 > 4 * 1024 * 1024
	) {
		return null;
	}
	return { start, end };
}

function shouldEnableCoi(url: URL, targetPathname: string): boolean {
	if (
		targetPathname.startsWith("/stuff/selfhosted/terraria/") ||
		targetPathname === "/stuff/selfhosted/danganronpa" ||
		targetPathname.startsWith("/stuff/selfhosted/danganronpa/") ||
		targetPathname === "/stuff/selfhosted/lbp" ||
		targetPathname.startsWith("/stuff/selfhosted/lbp/")
	) {
		return true;
	}
	if (url.pathname === "/iframe" || url.pathname === "/iframe.html") {
		const framedUrl = url.searchParams.get("url") || "";
		return (
			framedUrl.startsWith("/stuff/selfhosted/danganronpa") ||
			framedUrl.startsWith("/stuff/selfhosted/lbp")
		);
	}
	return false;
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		const isReadMethod = request.method === "GET" || request.method === "HEAD";

		const redirectTarget = isReadMethod ? REDIRECTS[url.pathname] : undefined;
		if (redirectTarget) {
			return new Response(null, {
				status: 302,
				headers: {
					Location: redirectTarget,
				},
			});
		}

		if (url.pathname === "/index.html") {
			return new Response("Not Found", { status: 404 });
		}

		if (
			url.pathname === "/api/onlineusers" ||
			url.pathname === "/api/announcements" ||
			url.pathname === "/api/announcements/"
		) {
			return env.REALTIME_WORKER.fetch(request);
		}

		if (isReadMethod && url.pathname === "/stuff/selfhosted/superautopets") {
			return new Response(null, {
				status: 302,
				headers: {
					Location: "/stuff/selfhosted/superautopets/",
				},
			});
		}

		if (isReadMethod && url.pathname.startsWith("/stuff/selfhosted/superautopets/")) {
			const relPath =
				url.pathname.slice("/stuff/selfhosted/superautopets/".length).replace(/^\/+/, "") ||
				"index.html";
			const upstreamUrl = new URL(relPath + url.search, SUPER_AUTO_PETS_BASE);
			const upstreamResponse = await fetch(upstreamUrl.toString(), {
				method: request.method,
				headers: {
					accept: request.headers.get("accept") || "*/*",
				},
			});
			const headers = new Headers(upstreamResponse.headers);
			headers.delete("x-frame-options");
			headers.delete("content-security-policy");
			headers.delete("content-security-policy-report-only");
			if (request.method === "GET" && upstreamResponse.ok && relPath === "index.html") {
				const html = await upstreamResponse.text();
				const cleanedHtml = html.replace(
					/<script[^>]*static\.itch\.io\/htmlgame\.js[^>]*><\/script>\s*/gi,
					"",
				);
				headers.delete("content-length");
				headers.delete("etag");
				headers.delete("last-modified");
				headers.set("cache-control", "no-store");
				return new Response(cleanedHtml, {
					status: upstreamResponse.status,
					statusText: upstreamResponse.statusText,
					headers,
				});
			}
			return new Response(upstreamResponse.body, {
				status: upstreamResponse.status,
				statusText: upstreamResponse.statusText,
				headers,
			});
		}

		if (shouldCheckUiWorker(request, url.pathname)) {
			const uiResponse = await env.UI_WORKER.fetch(request);
			if (uiResponse.status !== 404) {
				if (
					isReadMethod &&
					uiResponse.status >= 200 &&
					uiResponse.status < 400 &&
					shouldEnableCoi(url, url.pathname)
				) {
					const headers = new Headers(uiResponse.headers);
					headers.set("cross-origin-opener-policy", "same-origin");
					headers.set("cross-origin-embedder-policy", "require-corp");
					return new Response(uiResponse.body, {
						status: uiResponse.status,
						statusText: uiResponse.statusText,
						headers,
					});
				}
				return uiResponse;
			}
		}

		let targetPathname = url.pathname;
		let upstreamRequest = request;
		if (isReadMethod && url.pathname.startsWith("/play/")) {
			const rewrittenUrl = new URL(url.toString());
			rewrittenUrl.pathname = `/stuff/selfhosted/Dogeminer2/${url.pathname.slice("/play/".length)}`;
			targetPathname = rewrittenUrl.pathname;
			upstreamRequest = new Request(rewrittenUrl.toString(), {
				method: request.method,
				headers: request.headers,
			});
		} else if (isReadMethod && url.pathname === "/backdrop.png") {
			const rewrittenUrl = new URL(url.toString());
			rewrittenUrl.pathname = "/stuff/selfhosted/terraria/backdrop.png";
			targetPathname = rewrittenUrl.pathname;
			upstreamRequest = new Request(rewrittenUrl.toString(), {
				method: request.method,
				headers: request.headers,
			});
		}

		const shard = selectProxyShard(targetPathname, env);
		if (
			request.headers.get("upgrade")?.toLowerCase() === "websocket" &&
			targetPathname in RELAY_SHARD_MAP
		) {
			let lastResponse: Response | null = null;
			for (let attempt = 0; attempt < 4; attempt++) {
				const wsRequest = new Request(upstreamRequest.url, {
					method: request.method,
					headers: request.headers,
				});
				const wsResponse = await shard.fetch(wsRequest);
				if (wsResponse.status === 101 || wsResponse.webSocket || wsResponse.status < 500) {
					return wsResponse;
				}
				await wsResponse.body?.cancel();
				lastResponse = wsResponse;
			}
			if (lastResponse) {
				return lastResponse;
			}
		}

		const isBuckshotAsset = targetPathname.startsWith("/stuff/selfhosted/buckshot-roulette/");
		const rangeSlice =
			isReadMethod && isBuckshotAsset ? parseRangeQuery(url.searchParams.get("r")) : null;

		if (rangeSlice) {
			const edgeCache =
				typeof caches !== "undefined" && "default" in caches ? caches.default : null;
			const cacheKey = new Request(url.toString(), { method: "GET" });
			if (edgeCache && request.method === "GET") {
				const cached = await edgeCache.match(cacheKey);
				if (cached) {
					return cached;
				}
			}

			const upstreamUrl = new URL(url.toString());
			upstreamUrl.searchParams.delete("r");
			const forwardHeaders = new Headers(request.headers);
			forwardHeaders.set("range", `bytes=${rangeSlice.start}-${rangeSlice.end}`);
			const rangeRequest = new Request(upstreamUrl.toString(), {
				method: request.method,
				headers: forwardHeaders,
			});
			const shardResponse = await shard.fetch(rangeRequest);
			if (!shardResponse.ok) {
				return shardResponse;
			}

			const headers = new Headers(shardResponse.headers);
			headers.delete("content-range");
			headers.set("content-type", "application/octet-stream");
			headers.set("cache-control", "public, max-age=604800, immutable");
			headers.set("accept-ranges", "bytes");

			let sliceResponse: Response;
			if (shardResponse.status === 206 || request.method === "HEAD") {
				sliceResponse = new Response(shardResponse.body, {
					status: 200,
					headers,
				});
			} else {
				const fullBuffer = new Uint8Array(await shardResponse.arrayBuffer());
				const sliced = fullBuffer.subarray(rangeSlice.start, rangeSlice.end + 1);
				headers.set("content-length", String(sliced.byteLength));
				sliceResponse = new Response(sliced, {
					status: 200,
					headers,
				});
			}

			if (edgeCache && request.method === "GET") {
				ctx.waitUntil(edgeCache.put(cacheKey, sliceResponse.clone()));
			}
			return sliceResponse;
		}

		const shardResponse = await shard.fetch(upstreamRequest);
		if (isReadMethod && shardResponse.ok && isBuckshotAsset) {
			const headers = new Headers(shardResponse.headers);
			if (/\.part\d+$/.test(targetPathname)) {
				headers.set("cache-control", "public, max-age=604800, immutable");
			} else if (/\.(js|png|wasm)$/.test(targetPathname)) {
				headers.set("cache-control", "public, max-age=86400");
			}
			return new Response(shardResponse.body, {
				status: shardResponse.status,
				statusText: shardResponse.statusText,
				headers,
			});
		}

		if (isReadMethod && shardResponse.ok && shouldEnableCoi(url, targetPathname)) {
			const headers = new Headers(shardResponse.headers);
			headers.set("cross-origin-opener-policy", "same-origin");
			headers.set("cross-origin-embedder-policy", "require-corp");
			return new Response(shardResponse.body, {
				status: shardResponse.status,
				statusText: shardResponse.statusText,
				headers,
			});
		}

		return shardResponse;
	},
} satisfies ExportedHandler<Env>;
