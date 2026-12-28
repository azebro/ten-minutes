import { mock } from "node:test";
import { test as base, expect, type Page } from "@playwright/test";
import type { FastifyInstance } from "fastify";

const appointments = "/api/appointments";
const apiPath = (id: string) => `${appointments}/${id}`;
const editorPath = (id: string) => `/appointments/${id}`;
const sections = ["Synthetic appointment note", "", "", "", "", ""];
const firstCreated = Date.parse("2026-01-01T01:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

const test = base.extend<{
	installation: { app: FastifyInstance; origin: string };
}>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires fixture destructuring.
	installation: async ({}, use) => {
		const { buildApp } = await import(
			new URL("../../dist/server/app.js", import.meta.url).href
		);
		const app = buildApp({ dbPath: ":memory:" });
		try {
			const origin = await app.listen({ host: "127.0.0.1", port: 0 });
			await use({ app, origin });
		} finally {
			await app.close();
		}
	},
});

test.use({ timezoneId: "America/Los_Angeles", locale: "en-US" });

async function seed(
	{ app, origin }: { app: FastifyInstance; origin: string },
	count = 1,
) {
	const ids: string[] = [];
	const headers = { origin, host: new URL(origin).host };
	mock.timers.enable({ apis: ["Date"], now: firstCreated });
	try {
		for (let index = 0; index < count; index++) {
			const created = await app.inject({
				method: "POST",
				url: appointments,
				headers,
				payload: {},
			});
			expect(created.statusCode, "Create synthetic appointment").toBe(201);
			const { id } = created.json<{ id: string }>();
			const saved = await app.inject({
				method: "PUT",
				url: apiPath(id),
				headers,
				payload: { sections, clientSeq: 1 },
			});
			expect(saved.statusCode, "Save synthetic appointment").toBe(200);
			ids.unshift(id);
			mock.timers.tick(day);
		}
	} finally {
		mock.timers.reset();
	}
	return ids;
}

function row(page: Page, id: string) {
	return page.getByRole("listitem").filter({
		has: page.locator(`a[href="${editorPath(id)}"]`),
	});
}

function openLink(page: Page, id: string) {
	return row(page, id).getByRole("link", { name: "Open", exact: true });
}

async function askToDelete(page: Page, id: string) {
	// Keep the dialog checks independent of the exact row-copy check in AC (c).
	const trigger = row(page, id).getByRole("button", {
		name: /^Delete(?: appointment)?$/,
	});
	await trigger.click();
	const options = { name: "Delete appointment", exact: true };
	const dialog = page
		.getByRole("dialog", options)
		.or(page.getByRole("alertdialog", options));
	await expect(dialog).toBeVisible();
	return {
		trigger,
		dialog,
		cancel: dialog.getByRole("button", { name: "Cancel", exact: true }),
		confirm: dialog.getByRole("button", {
			name: "Delete permanently",
			exact: true,
		}),
	};
}

test("AC (a), VD-28/29: modal traps focus; Escape and Cancel restore focus without changing the note", async ({
	installation,
	page,
}) => {
	const [id] = await seed(installation);
	const { app, origin } = installation;
	const before = await app.inject(apiPath(id));
	expect(before.statusCode).toBe(200);
	const deletes: string[] = [];
	page.on("request", (request) => {
		if (request.method() === "DELETE") deletes.push(request.url());
	});
	await page.goto(origin);

	for (const dismiss of ["Escape", "Cancel"]) {
		const { trigger, dialog, cancel, confirm } = await askToDelete(page, id);
		await expect(dialog).toHaveAttribute("aria-modal", "true");
		await expect(cancel).toBeFocused();
		if (dismiss === "Escape") {
			expect
				.soft(
					await dialog.evaluate((element) => element.matches("dialog:modal")),
					"VD-28 requires a native dialog in the modal top layer",
				)
				.toBe(true);
			const background = page.locator("button").filter({
				hasText: /^New appointment$/,
			});
			expect
				.soft(
					await background.evaluate((element) => {
						element.focus();
						return document.activeElement === element;
					}),
					"Background controls must not take focus while the dialog is modal",
				)
				.toBe(false);
			await cancel.focus();
			await page.keyboard.press("Tab");
			await expect(confirm).toBeFocused();
			await page.keyboard.press("Tab");
			await expect.soft(cancel, "Tab wraps to Cancel").toBeFocused();
			await page.keyboard.press("Escape");
		} else {
			await page.keyboard.press("Shift+Tab");
			await expect.soft(confirm, "Shift+Tab wraps to confirm").toBeFocused();
			await cancel.click();
		}
		await expect(dialog).toBeHidden();
		await expect(trigger).toBeFocused();
		await expect(row(page, id)).toBeVisible();
		const after = await app.inject(apiPath(id));
		expect(after.statusCode).toBe(200);
		expect(after.json()).toEqual(before.json());
	}
	expect(deletes).toEqual([]);
});

test("AC (a), VD-29: Escape does not dismiss an in-flight deletion", async ({
	installation,
	page,
}) => {
	const [id] = await seed(installation);
	const { app, origin } = installation;
	const url = `${origin}${apiPath(id)}`;
	const pending = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	await page.route(url, async (route) => {
		if (route.request().method() === "DELETE") {
			pending.resolve();
			await release.promise;
		}
		await route.continue();
	});

	await page.goto(origin);
	const { dialog, confirm } = await askToDelete(page, id);
	try {
		await confirm.click();
		await pending.promise;
		await page.keyboard.press("Escape");
		await expect(dialog, "Escape must be ignored while busy").toBeVisible();
	} finally {
		release.resolve();
	}
	await expect(dialog).toBeHidden();
	await expect(row(page, id)).toHaveCount(0);
	expect((await app.inject(apiPath(id))).statusCode).toBe(404);
});

for (const { name, count, target, focus } of [
	{ name: "the next row's Open link", count: 3, target: 1, focus: 2 },
	{ name: "the previous row's Open link", count: 2, target: 1, focus: 0 },
	{ name: "the Saved appointments heading", count: 1, target: 0, focus: null },
]) {
	test(`AC (a), VD-30: confirming deletion focuses ${name}`, async ({
		installation,
		page,
	}) => {
		const ids = await seed(installation, count);
		const { app, origin } = installation;
		await page.goto(origin);
		const links = page.getByRole("link", { name: "Open", exact: true });
		await expect(links).toHaveCount(count);
		for (const [index, id] of ids.entries()) {
			await expect(links.nth(index)).toHaveAttribute("href", editorPath(id));
		}

		const { dialog, confirm } = await askToDelete(page, ids[target]);
		await confirm.press("Enter");
		await expect(dialog).toBeHidden();
		await expect(row(page, ids[target])).toHaveCount(0);
		await expect(links).toHaveCount(count - 1);
		expect((await app.inject(apiPath(ids[target]))).statusCode).toBe(404);
		for (const id of ids.filter((_, index) => index !== target)) {
			expect((await app.inject(apiPath(id))).statusCode).toBe(200);
		}

		if (focus === null) {
			const heading = page.getByRole("heading", {
				name: "Saved appointments",
				exact: true,
			});
			await expect.soft(heading).toHaveAttribute("tabindex", "-1");
			await expect(heading).toBeFocused();
		} else {
			await expect(openLink(page, ids[focus])).toBeFocused();
		}
	});
}

test("AC (b): Created dates use en-GB and the browser's local calendar day", async ({
	installation,
	page,
}) => {
	const [id] = await seed(installation);
	const { app, origin } = installation;
	const list = await app.inject(appointments);
	expect(list.statusCode).toBe(200);
	expect(list.json()).toEqual([{ id, createdAt: "2026-01-01T01:00:00.000Z" }]);
	// 1 January in UTC is still 31 December in Los Angeles.
	const localDate = "Created 31 Dec 2025";
	await page.goto(origin);
	await expect.soft(row(page, id).getByText(/^Created /)).toHaveText(localDate);
	const { dialog } = await askToDelete(page, id);
	await expect(dialog.getByText(/^Created /)).toHaveText(localDate);
});

test("AC (c): start, editor and Review have distinct titles and approved row labels stay exact", async ({
	installation,
	page,
}) => {
	const [id] = await seed(installation);
	await page.goto(installation.origin);
	const editor = "Your notes - Ten Minutes";
	await expect
		.soft(page, "Start title")
		.toHaveTitle("Ten Minutes: prepare for your GP appointment");
	await expect(
		row(page, id).getByRole("button", {
			name: "Copy appointment",
			exact: true,
		}),
	).toBeVisible();
	await expect
		.soft(row(page, id).getByRole("button", { name: "Delete", exact: true }))
		.toBeVisible();
	await openLink(page, id).click();
	const review = page.getByRole("button", { name: "Review", exact: true });
	await expect(review).toBeVisible();
	await expect.soft(page, "Editor title").toHaveTitle(editor);

	await review.click();
	const back = page.getByRole("button", {
		name: "Back to editing",
		exact: true,
	});
	await expect(back).toBeVisible();
	await expect
		.soft(page, "Review title")
		.toHaveTitle("Review your page - Ten Minutes");

	await back.click();
	await expect(review).toBeVisible();
	await expect.soft(page, "Editor title after Review").toHaveTitle(editor);
});
