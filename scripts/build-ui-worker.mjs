import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";

const rootDir = process.cwd();
const outputRoot = path.join(rootDir, ".cloudflare", "output", "v1");
const workerOutDir = path.join(outputRoot, "workers", "default");
const bundleDir = path.join(workerOutDir, "bundle");
const assetsOutDir = path.join(workerOutDir, "assets");
const clientSourceDir = path.join(rootDir, "reconstructed", "client");
const workerEntryPath = path.join(rootDir, "workers", "ui-worker", "src", "index.ts");

rmSync(outputRoot, { recursive: true, force: true });
mkdirSync(bundleDir, { recursive: true });
mkdirSync(assetsOutDir, { recursive: true });

writeFileSync(
	path.join(outputRoot, "config.json"),
	JSON.stringify({
		producer: { name: "frogie-ui-build", version: "1.0.0" },
		buildContext: { isPreview: false, mode: "production" },
	}),
);

const source = readFileSync(workerEntryPath, "utf8");
const compiled = stripTypeScriptTypes(source, { mode: "strip" });
writeFileSync(path.join(bundleDir, "index.js"), compiled);

writeFileSync(
	path.join(workerOutDir, "worker.config.json"),
	JSON.stringify({
		name: "frogie-ui-worker",
		compatibilityDate: "2026-12-09",
		compatibilityFlags: ["nodejs_compat"],
		assets: {
			htmlHandling: "auto-trailing-slash",
			notFoundHandling: "none",
			runWorkerFirst: true,
		},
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
			ASSETS: { type: "assets" },
		},
		manifest: {
			type: "partial",
			mainModule: "index.js",
			modules: {},
		},
	}),
);

cpSync(clientSourceDir, assetsOutDir, { recursive: true });
console.log("Built frogie-ui-worker output in", workerOutDir);
