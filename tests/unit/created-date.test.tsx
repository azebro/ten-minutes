import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, it, vi } from "vitest";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	delete process.env.TZ;
});

it("formats created dates in the browser's local zone, not UTC", async () => {
	// 1 January in UTC is still 31 December in Los Angeles (TM-09 AC b).
	process.env.TZ = "America/Los_Angeles";
	vi.stubGlobal(
		"fetch",
		vi.fn(async () =>
			Response.json([
				{
					id: "e4783616-57e8-449f-9c1e-e13498cdc625",
					createdAt: "2026-01-01T01:00:00.000Z",
				},
			]),
		),
	);
	// Import after the zone is set: the formatter resolves it at module load.
	const { App } = await import("../../src/client/App.js");
	render(<App />);
	await screen.findByText("Created 31 Dec 2025");
});
