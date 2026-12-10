import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "frogie-arcade-worker",
		compatibilityDate: "2026-12-09",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		observability: {
			enabled: true,
			logs: {
				enabled: true,
				headSamplingRate: 1,
			},
			traces: {
				enabled: true,
				headSamplingRate: 0.01,
			},
		},
		env: {
			UI_WORKER: bindings.worker({ worker: "frogie-ui-worker" }),
			REALTIME_WORKER: bindings.worker({ worker: "frogie-realtime-worker" }),
			PROXY_SHARD_1: bindings.worker({ worker: "frogie-proxy-shard-1" }),
			PROXY_SHARD_2: bindings.worker({ worker: "frogie-proxy-shard-2" }),
			PROXY_SHARD_3: bindings.worker({ worker: "frogie-proxy-shard-3" }),
			PROXY_SHARD_4: bindings.worker({ worker: "frogie-proxy-shard-4" }),
		},
	},
});
