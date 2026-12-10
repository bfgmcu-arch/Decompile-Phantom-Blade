(function () {
	"use strict";

	var PATHS = {"lumenjet":"/toj9sr/xlsdptsb8u.js","conductorApi":"/6curt/6g43bmqi.js","utils":"/rxcb2/ma9gw3zy.js","flux":"/m3fhr/gtaaf7kh.mjs","sw":"/l6xsg4.js","relay":{"default":"/tvv4up/","nyc":"/c0vsgo/","sv":"/0t425w/","stockholm":"/9dyy9e/","tokyo":"/fjmrut/","montreal":"/v1bmez/","singapore":"/tt198v/","telaviv":"/29pdos/"},"region":"default"};

	function currentRegion() {
		var path = location.pathname.replace(/\.html$/, "").replace(/\/+$/, "");
		if (path === "/calculus") return PATHS.region;
		var match = path.match(/^\/calculus\/([a-z]+)$/);
		if (match) return PATHS.relay[match[1]] ? match[1] : PATHS.region;
		try {
			var saved = localStorage.getItem("calculusregion");
			if (saved && PATHS.relay[saved]) return saved;
		} catch (err) {}
		return PATHS.region;
	}

	var REGION = currentRegion();

	var RELAY_URL =
		(location.protocol === "https:" ? "wss" : "ws") +
		"://" +
		location.host +
		PATHS.relay[REGION];

	var SEARCH = "https://duckduckgo.com/?t=h_&ia=web&q=";

	function isSecureContext() {
		return (
			location.protocol === "https:" ||
			location.hostname === "localhost" ||
			location.hostname === "127.0.0.1" ||
			location.hostname === "[::1]"
		);
	}

	var scripts = {};
	function loadScript(src) {
		if (!scripts[src]) {
			scripts[src] = new Promise(function (resolve, reject) {
				var el = document.createElement("script");
				el.src = src;
				el.async = false;
				el.onload = function () {
					resolve();
				};
				el.onerror = function () {
					delete scripts[src];
					reject(new Error("could not load " + src));
				};
				(document.head || document.documentElement).appendChild(el);
			});
		}
		return scripts[src];
	}

	var swPromise = null;
	function registerSW() {
		if (swPromise) return swPromise;

		swPromise = (async function () {
			if (!isSecureContext())
				throw new Error(
					"Service workers need https (or localhost); this page is on " +
						location.origin +
						"."
				);
			if (!navigator.serviceWorker)
				throw new Error("This browser has no service worker support.");

			try {
				var stale = await navigator.serviceWorker.getRegistrations();
				await Promise.all(
					stale.map(function (reg) {
						return reg.scope.indexOf("/frog/") === -1 ? null : reg.unregister();
					})
				);
			} catch (err) {
				console.warn("could not clean up old service workers:", err);
			}

			var registration = await navigator.serviceWorker.register(PATHS.sw, {
				scope: "/",
			});
			await navigator.serviceWorker.ready;

			if (!navigator.serviceWorker.controller) {
				await new Promise(function (resolve) {
					var timer = setTimeout(resolve, 4000);
					navigator.serviceWorker.addEventListener(
						"controllerchange",
						function () {
							clearTimeout(timer);
							resolve();
						},
						{ once: true }
					);
				});
			}

			return registration;
		})();

		swPromise.catch(function () {
			swPromise = null;
		});

		return swPromise;
	}

	var keepalive = null;
	function startKeepalive() {
		if (keepalive) return;
		keepalive = setInterval(function () {
			var worker = navigator.serviceWorker && navigator.serviceWorker.controller;
			if (worker) worker.postMessage("$keepalive$");
		}, 10000);
	}

	var conductorPromise = null;
	function ready() {
		if (conductorPromise) return conductorPromise;

		conductorPromise = (async function () {
			await loadScript(PATHS.lumenjet);
			await loadScript(PATHS.conductorApi);
			await loadScript(PATHS.utils);

			var registration = await registerSW();
			var FluxClient = (await import(PATHS.flux)).default;

			var conductor = new $lumenjetConductor.Conductor({
				serviceworker: navigator.serviceWorker.controller || registration.active,
				transport: new FluxClient({ websocket: RELAY_URL }),
				lumenjetConfig: $lumenjet.defaultConfig,
			});
			await conductor.wait();
			startKeepalive();

			return conductor;
		})();

		conductorPromise.catch(function () {
			conductorPromise = null;
		});

		return conductorPromise;
	}

	var CLOUDMOON_CLIENT_ID =
		"196443591263-k5447s9icscrq54n57j29lmvm05addbe.apps.googleusercontent.com";
	var CLOUDMOON_API_HOSTS = [
		"https://api.prod.cloudmoonapp.com",
		"https://api.cloudmoon.cloudbatata.com",
		"https://api.prod.geometry.today",
		"https://api.prod.viewoncloud.com",
	];

	function randomUuid() {
		if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
			return crypto.randomUUID();
		}
		return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
			var r = (Math.random() * 16) | 0;
			return (c === "x" ? r : (r & 3) | 8).toString(16);
		});
	}

	function decodeOAuthState(raw) {
		if (!raw) return {};
		try {
			return JSON.parse(atob(raw));
		} catch (err) {
			return {};
		}
	}

	function encodeOAuthState(obj) {
		try {
			return btoa(JSON.stringify(obj));
		} catch (err) {
			return "";
		}
	}

	function createCloudMoonAuthPlugin(utils) {
		var ManagedPlugin = utils.ManagedPlugin;
		if (!ManagedPlugin) return null;

		var plugin = new ManagedPlugin("cloudmoon-auth", []);
		plugin.install = function (frame) {
			plugin.tap(frame.hooks.init.post, function (ctx) {
				if (!ctx.isTopLevel || !ctx.client || !ctx.client.url) return;
				var host = ctx.client.url.hostname;
				if (host !== "web.cloudmoonapp.com" && !host.endsWith(".cloudmoonapp.com")) {
					return;
				}

				var win = ctx.window;
				var hash = win.location && win.location.hash ? win.location.hash : "";

				if (hash.indexOf("id_token=") !== -1 || hash.indexOf("error=") !== -1) {
					var hashParams = new URLSearchParams(hash.slice(1));
					var idToken = hashParams.get("id_token");
					var oauthError = hashParams.get("error");
					var state = decodeOAuthState(hashParams.get("state"));
					var savedReturn = null;
					try {
						savedReturn = win.sessionStorage.getItem("__cm_return_url");
					} catch (err) {}
					var returnTo =
						state.returnTo ||
						savedReturn ||
						"https://web.cloudmoonapp.com/game/com.roblox.client/";

					if (oauthError || !idToken) {
						frame.go(returnTo);
						return;
					}

					try {
						win.history.replaceState(
							null,
							"",
							win.location.pathname + win.location.search
						);
					} catch (err) {}

					var showOverlay = function () {
						if (!win.document.body) return;
						var el = win.document.createElement("div");
						el.style.cssText =
							"position:fixed;inset:0;z-index:2147483647;background:#0e0f14;color:#fff;display:flex;align-items:center;justify-content:center;font-family:sans-serif;font-size:18px;";
						el.textContent = "Completing CloudMoon sign-in...";
						win.document.body.appendChild(el);
					};
					if (win.document.body) showOverlay();
					else win.document.addEventListener("DOMContentLoaded", showOverlay, { once: true });

					(async function () {
						try {
							var storage = win.localStorage;
							var selectedServer =
								state.server || storage.getItem("selectedServer") || "22";
							if (!selectedServer || selectedServer === "0") selectedServer = "22";
							storage.setItem("selectedServer", String(selectedServer));

							var deviceId = storage.getItem("device_id");
							if (!deviceId) {
								deviceId = randomUuid();
								storage.setItem("device_id", deviceId);
							}

							var existingUser = null;
							try {
								existingUser = JSON.parse(storage.getItem("userData") || "null");
							} catch (err) {}
							var guestId =
								existingUser && existingUser.is_guest && existingUser.guest_id
									? existingUser.guest_id
									: null;

							var payload = { google_id_token: idToken };
							if (guestId) payload.guest_id = guestId;

							var langParts = (win.navigator.language || "en").split("-");
							var locale = langParts.length > 1 ? langParts[1] : langParts[0];
							var result = null;
							var lastError = null;

							for (var i = 0; i < CLOUDMOON_API_HOSTS.length; i++) {
								var apiUrl = new URL(CLOUDMOON_API_HOSTS[i] + "/login/google");
								apiUrl.searchParams.set("device_type", "web");
								apiUrl.searchParams.set("query_uuid", randomUuid());
								apiUrl.searchParams.set("site", "cm");
								apiUrl.searchParams.set("device_id", deviceId);
								try {
									var resp = await win.fetch(apiUrl.toString(), {
										method: "POST",
										headers: {
											"Content-Type": "application/json",
											"X-User-Language": langParts[0] || "en",
											"X-User-Locale": locale || "en",
										},
										body: JSON.stringify(payload),
									});
									if (!resp.ok && resp.status >= 500) {
										lastError = new Error("HTTP " + resp.status);
										continue;
									}
									result = await resp.json();
									break;
								} catch (err) {
									lastError = err;
								}
							}

							if (!result || result.code !== 0 || !result.data || !result.data.token) {
								throw new Error(
									(result && result.message) ||
										(lastError && lastError.message) ||
										"CloudMoon Google login failed"
								);
							}

							if (result.data.guest_bound === true) {
								storage.removeItem("guest_id");
							}
							storage.setItem(
								"userData",
								JSON.stringify({
									userId: result.data.user_id,
									token: result.data.token,
									init: true,
									is_guest: false,
									guest_id: guestId,
								})
							);
							try {
								win.sessionStorage.removeItem("__cm_return_url");
							} catch (err) {}
							frame.go(returnTo);
						} catch (err) {
							console.error("CloudMoon Google sign-in error:", err);
							win.alert("CloudMoon sign-in failed: " + err.message);
							frame.go(returnTo);
						}
					})();
					return;
				}

				win.document.addEventListener(
					"click",
					function (event) {
						var target = event.target;
						var btn =
							target && target.closest
								? target.closest(".auth-container button.google-button")
								: null;
						if (
							!btn ||
							btn.classList.contains("signout-button") ||
							btn.classList.contains("primary-button")
						) {
							return;
						}

						var modal = btn.closest(".modal");
						var select = modal ? modal.querySelector(".server-select select") : null;
						var server = select
							? select.value
							: win.localStorage.getItem("selectedServer") || "0";
						if (!server || server === "0") {
							return;
						}

						event.preventDefault();
						event.stopPropagation();
						event.stopImmediatePropagation();

						var currentUrl = ctx.client.url.href;
						try {
							win.localStorage.setItem("selectedServer", String(server));
							win.sessionStorage.setItem("__cm_return_url", currentUrl);
						} catch (err) {}

						var authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
						authUrl.searchParams.set("client_id", CLOUDMOON_CLIENT_ID);
						authUrl.searchParams.set("redirect_uri", "https://web.cloudmoonapp.com");
						authUrl.searchParams.set("response_type", "id_token");
						authUrl.searchParams.set("scope", "openid email profile");
						authUrl.searchParams.set("nonce", randomUuid());
						authUrl.searchParams.set("prompt", "select_account");
						authUrl.searchParams.set(
							"state",
							encodeOAuthState({ returnTo: currentUrl, server: String(server) })
						);

						frame.go(authUrl.toString());
					},
					true
				);
			});
		};

		return plugin;
	}

	async function createFrame(element, options) {
		options = options || {};

		var conductor = await ready();
		var utils = self.$lumenjetUtils;
		var plugins = [];

		if (options.cache) plugins.push(new utils.HttpCachePlugin());
		if (options.onUrlChange)
			plugins.push(new utils.UrlWatcherPlugin(options.onUrlChange));
		if (options.onEscape)
			plugins.push(new utils.CatchEscapedLinksPlugin(options.onEscape));

		var cloudMoonPlugin = createCloudMoonAuthPlugin(utils);
		if (cloudMoonPlugin) plugins.push(cloudMoonPlugin);

		return conductor.createFrame(element, { plugins: plugins });
	}

	function isUrl(value) {
		value = value || "";
		return (
			/^https?:\/\//.test(value) || (value.indexOf(".") !== -1 && value[0] !== " ")
		);
	}

	function normalize(input) {
		var value = (input || "").trim();
		if (!value) return "";
		if (!isUrl(value)) return SEARCH + encodeURIComponent(value);
		if (!/^https?:\/\//.test(value)) return "https://" + value;
		return value;
	}

	window.FrogProxy = {
		paths: PATHS,
		region: REGION,
		regions: Object.keys(PATHS.relay),
		relayUrl: RELAY_URL,
		ready: ready,
		registerSW: registerSW,
		createFrame: createFrame,
		normalize: normalize,
		isUrl: isUrl,
	};

	window.registerSW = registerSW;
	window.isUrl = isUrl;
	window.decodeURL = window.__decodeUrl = function (url) {
		return url;
	};
	window.__encodeUrl = function (url) {
		return url;
	};
})();
