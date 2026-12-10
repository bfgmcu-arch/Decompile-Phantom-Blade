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

function shouldCheckUiWorker(request: Request, pathname: string): boolean {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return false;
	}
	if (request.headers.get("upgrade")?.toLowerCase() === "websocket") {
		return false;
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

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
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

		if (shouldCheckUiWorker(request, url.pathname)) {
			const uiResponse = await env.UI_WORKER.fetch(request);
			if (uiResponse.status !== 404) {
				return uiResponse;
			}
		}

		const shard = selectProxyShard(url.pathname, env);
		return shard.fetch(request);
	},
} satisfies ExportedHandler<Env>;
