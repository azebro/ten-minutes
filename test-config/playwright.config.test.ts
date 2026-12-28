import { describe, expect, it, vi } from "vitest";
import config from "./playwright.config.js";

vi.mock("node:fs", async (importOriginal) => ({
	...(await importOriginal<typeof import("node:fs")>()),
	readdirSync: () =>
		[
			"app.spec.ts",
			"tm-01.spec.ts",
			"tm-02.spec.ts",
			"tm-02-extra.spec.ts",
			"tm-03.spec.ts",
			"tm-010.spec.ts",
			"tm-99-helper.ts",
		].map((name) => ({ name, isFile: () => true })),
}));

describe("acceptance isolation", () => {
	it("routes each story's specs to its own server and preserves smoke coverage", () => {
		const projects = config.projects ?? [];
		const servers = Array.isArray(config.webServer)
			? config.webServer
			: [config.webServer];

		expect(projects.map(({ name }) => name).sort()).toEqual([
			"smoke",
			"tm-01",
			"tm-010",
			"tm-02",
			"tm-03",
		]);

		const cases = [
			["smoke", "/acceptance/app.spec.ts"],
			["tm-01", "/acceptance/tm-01.spec.ts"],
			["tm-02", "/acceptance/tm-02.spec.ts"],
			["tm-02", "acceptance\\tm-02-extra.spec.ts"],
			["tm-03", "/acceptance/future/tm-03.spec.ts"],
			["tm-010", "/acceptance/tm-010.spec.ts"],
		];
		const origins = new Set();
		for (const { name, testMatch, use } of projects) {
			for (const [suite, path] of cases) {
				const matches = [testMatch]
					.flat()
					.some((p) => p instanceof RegExp && p.test(path));
				expect(matches).toBe(name === suite);
			}

			const origin = use?.baseURL;
			expect(origin).toBeTruthy();
			expect(origins.has(origin)).toBe(false);
			origins.add(origin);
			const server = servers.find((entry) => entry?.url === `${origin}/health`);
			expect(server?.env?.PORT).toBe(new URL(`${origin}`).port);
			expect(server?.reuseExistingServer).toBe(false);
		}
	});
});
