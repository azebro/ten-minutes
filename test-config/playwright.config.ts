import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const firstPort = Number(process.env.PORT ?? 4173);
const host = "127.0.0.1";
const root = fileURLToPath(new URL("../", import.meta.url));
const testDir = fileURLToPath(new URL("../tests/acceptance", import.meta.url));

const stories = new Set<string>();
for (const entry of readdirSync(testDir, {
	recursive: true,
	withFileTypes: true,
})) {
	if (!entry.isFile()) continue;
	const story = /^(tm-\d+).*\.spec\.ts$/.exec(entry.name)?.[1];
	if (story) stories.add(story);
}
const suites = [
	{ name: "smoke", testMatch: /[/\\](?!tm-\d)[^/\\]+\.spec\.ts$/ },
	...[...stories].sort().map((name) => ({
		name,
		testMatch: new RegExp(`[/\\\\]${name}(?!\\d)[^/\\\\]*\\.spec\\.ts$`),
	})),
].map((suite, index) => {
	const port = firstPort + index;
	return { ...suite, port, baseURL: `http://${host}:${port}` };
});

export default defineConfig({
	tsconfig: fileURLToPath(
		new URL("./tsconfig.acceptance.json", import.meta.url),
	),
	testDir,
	workers: 1,
	retries: 0,
	reporter: [
		["list"],
		[
			"html",
			{
				open: "never",
				outputFolder: fileURLToPath(
					new URL("../playwright-report", import.meta.url),
				),
			},
		],
	],
	outputDir: "../test-results",
	use: {
		browserName: "chromium",
		headless: true,
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: suites.map(({ name, testMatch, baseURL }) => ({
		name,
		testMatch,
		use: { baseURL },
	})),
	webServer: suites.map(({ port, baseURL }) => ({
		command: "node test-config/acceptance-server.mjs",
		cwd: root,
		url: `${baseURL}/health`,
		env: { HOST: host, PORT: String(port) },
		reuseExistingServer: false,
		gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
	})),
});
