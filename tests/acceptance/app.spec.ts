import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("reports health", async ({ request }) => {
	const response = await request.get("/health");
	expect(response.status()).toBe(200);
	expect(await response.json()).toEqual({ status: "ok" });
});

test("reports the package name and version from the built server", async ({
	request,
}) => {
	const { name, version } = JSON.parse(
		await readFile(new URL("../../package.json", import.meta.url), "utf8"),
	);
	const response = await request.get("/version");

	expect(response.status()).toBe(200);
	expect(response.headers()["content-type"]).toMatch(/^application\/json\b/);
	expect(await response.json()).toEqual({ name, version });
});

test("serves the app at a deep link", async ({ page }) => {
	const response = await page.goto("/some/route");
	expect(response?.status()).toBe(200);
	await expect(
		page.getByRole("heading", { level: 1, name: "Ten Minutes", exact: true }),
	).toBeVisible();
});

test("returns a 404 for a missing asset", async ({ request }) => {
	const response = await request.get("/assets/missing.js");
	expect(response.status()).toBe(404);
});

test("returns a 404 for an unknown API route", async ({ request }) => {
	const response = await request.get("/api/x");
	expect(response.status()).toBe(404);
});
