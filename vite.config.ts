import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	fmt: {
		useTabs: true,
		ignorePatterns: ["decompiled/**", "reconstructed/**"],
	},
	lint: {
		ignorePatterns: ["decompiled/**", "reconstructed/**"],
		options: { typeAware: true, typeCheck: true },
	},
});
