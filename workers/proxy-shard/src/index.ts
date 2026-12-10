function rewriteLocationHeader(
	headers: Headers,
	upstreamOrigin: string,
	requestOrigin: string,
): void {
	const location = headers.get("location");
	if (!location) {
		return;
	}

	if (location.toLowerCase().startsWith(upstreamOrigin.toLowerCase())) {
		headers.set("location", `${requestOrigin}${location.slice(upstreamOrigin.length)}`);
	}
}

function rewriteSetCookieHeaders(headers: Headers, upstreamHostname: string): void {
	const setCookies = headers.getSetCookie();
	if (setCookies.length === 0) {
		return;
	}

	const normalizedUpstream = upstreamHostname.toLowerCase();
	headers.delete("set-cookie");

	for (const cookie of setCookies) {
		const rewritten = cookie.replace(/;\s*domain=([^;]*)/gi, (match, rawDomain: string) => {
			const domain = rawDomain.trim().replace(/^\./, "").toLowerCase();
			if (!domain) {
				return match;
			}
			if (normalizedUpstream === domain || normalizedUpstream.endsWith(`.${domain}`)) {
				return "";
			}
			return match;
		});
		headers.append("set-cookie", rewritten);
	}
}

export interface ProxyShardEnv {
	UPSTREAM_URL: string;
	SHARD_ID: string;
}

export default {
	async fetch(request: Request, env: ProxyShardEnv): Promise<Response> {
		const requestUrl = new URL(request.url);

		let upstreamUrl: URL;
		try {
			upstreamUrl = new URL(env.UPSTREAM_URL);
		} catch (error) {
			console.error(
				JSON.stringify({
					message: "invalid UPSTREAM_URL configuration",
					shard: env.SHARD_ID,
					error: error instanceof Error ? error.message : String(error),
				}),
			);
			return Response.json({ error: "Invalid upstream configuration" }, { status: 500 });
		}

		const basePath = upstreamUrl.pathname.endsWith("/")
			? upstreamUrl.pathname.slice(0, -1)
			: upstreamUrl.pathname;
		const targetUrl = new URL(upstreamUrl.origin);
		targetUrl.pathname = `${basePath}${requestUrl.pathname}`;
		targetUrl.search = requestUrl.search;

		const requestHeaders = new Headers(request.headers);
		requestHeaders.set("host", upstreamUrl.host);

		const origin = requestHeaders.get("origin");
		if (origin === requestUrl.origin) {
			requestHeaders.set("origin", upstreamUrl.origin);
		}

		const referer = requestHeaders.get("referer");
		if (referer?.startsWith(requestUrl.origin)) {
			requestHeaders.set(
				"referer",
				`${upstreamUrl.origin}${referer.slice(requestUrl.origin.length)}`,
			);
		}

		try {
			const isWebSocket = requestHeaders.get("upgrade")?.toLowerCase() === "websocket";
			if (isWebSocket) {
				return await fetch(targetUrl.toString(), {
					method: request.method,
					headers: requestHeaders,
				});
			}

			const hasBody = request.method !== "GET" && request.method !== "HEAD";
			const upstreamResponse = await fetch(targetUrl.toString(), {
				method: request.method,
				headers: requestHeaders,
				body: hasBody ? request.body : undefined,
				redirect: "manual",
			});

			if (upstreamResponse.status === 101 || upstreamResponse.webSocket) {
				return upstreamResponse;
			}

			const responseHeaders = new Headers(upstreamResponse.headers);
			rewriteLocationHeader(responseHeaders, upstreamUrl.origin, requestUrl.origin);
			rewriteSetCookieHeaders(responseHeaders, upstreamUrl.hostname);
			responseHeaders.set("x-frogie-proxy-shard", env.SHARD_ID);

			return new Response(upstreamResponse.body, {
				status: upstreamResponse.status,
				statusText: upstreamResponse.statusText,
				headers: responseHeaders,
			});
		} catch (error) {
			console.error(
				JSON.stringify({
					message: "upstream proxy shard request failed",
					shard: env.SHARD_ID,
					method: request.method,
					path: requestUrl.pathname,
					error: error instanceof Error ? error.message : String(error),
				}),
			);
			return Response.json({ error: "Bad gateway" }, { status: 502 });
		}
	},
} satisfies ExportedHandler<ProxyShardEnv>;
