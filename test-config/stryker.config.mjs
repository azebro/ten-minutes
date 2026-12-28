import { join } from "node:path";

const reportDir = process.env.MUTATION_REPORT_DIR ?? "test-results/mutation";

export default {
	// Vitest uses test-config/tsconfig.base.json, not Stryker's editor config rewrite.
	ignorePatterns: ["/tsconfig.json", "/dist", "/coverage", "/test-results"],
	mutate: [
		"src/**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}",
		"!src/**/*.{test,spec}.*",
		"!src/**/__tests__/**",
	],
	testRunner: "vitest",
	vitest: { configFile: "test-config/vitest.config.ts" },
	cleanTempDir: "always",
	concurrency: 2,
	reporters: ["clear-text", "json", "html"],
	jsonReporter: { fileName: join(reportDir, "mutation-report.json") },
	htmlReporter: { fileName: join(reportDir, "mutation-report.html") },
	thresholds: { break: null },
};
