import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const tsconfig = fileURLToPath(
	new URL("./tsconfig.base.json", import.meta.url),
);

export default defineConfig({
	tsconfig,
	test: {
		include: ["tests/unit/**/*.test.{ts,tsx}"],
		passWithNoTests: false,
		projects: [
			{
				extends: false,
				tsconfig,
				test: {
					name: "server",
					include: [
						"tests/unit/**/*.test.ts",
						"test-config/playwright.config.test.ts",
					],
					environment: "node",
				},
			},
			{
				extends: false,
				tsconfig,
				plugins: [react()],
				test: {
					name: "client",
					include: ["tests/unit/**/*.test.tsx"],
					environment: "jsdom",
				},
			},
		],
		coverage: {
			provider: "v8",
			include: ["src/**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}"],
			exclude: ["src/server/main.ts", "src/client/main.tsx"],
			thresholds: { lines: 80, branches: 80 },
		},
	},
});
