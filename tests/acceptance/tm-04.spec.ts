import { randomUUID } from "node:crypto";
import { channel } from "node:diagnostics_channel";
import { mkdtempDisposable } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { mock } from "node:test";
import { test as base, expect, type Page } from "@playwright/test";
import type { FastifyInstance } from "fastify";
import { concern } from "./tm-01-pdf.js";

const appointments = "/api/appointments";
const apiPath = (id: string) => `${appointments}/${id}`;
const editorPath = (id: string) => `/appointments/${id}`;
const day = 24 * 60 * 60 * 1000;

const test = base.extend<{
	installation: { app: FastifyInstance; origin: string; dbPath: string };
}>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires destructured fixture dependencies.
	installation: async ({}, use) => {
		await using dir = await mkdtempDisposable(join(tmpdir(), "tm-04-"));
		const dbPath = join(dir.path, "appointments.sqlite");
		const { buildApp } = await import(
			new URL("../../dist/server/app.js", import.meta.url).href
		);
		const app = buildApp({ dbPath });
		try {
			const origin = await app.listen({ host: "127.0.0.1", port: 0 });
			await use({ app, origin, dbPath });
		} finally {
			await app.close();
		}
	},
});

test.use({ serviceWorkers: "block", timezoneId: "UTC" });

function activeRows(dbPath: string) {
	// Query live logical rows, not database or journal bytes (Ops proof).
	using db = new DatabaseSync(dbPath, { readOnly: true });
	return db.prepare("SELECT * FROM appointments ORDER BY id").all();
}

async function create(app: FastifyInstance, origin: string, text: string) {
	const headers = { origin, host: new URL(origin).host };
	const created = await app.inject({
		method: "POST",
		url: appointments,
		headers,
		payload: {},
	});
	expect(created.statusCode, "Create synthetic appointment").toBe(201);
	const { id } = created.json<{ id: string }>();
	expect(id).toMatch(/^[0-9a-f-]{36}$/i);
	const saved = await app.inject({
		method: "PUT",
		url: apiPath(id),
		headers,
		payload: { sections: [text, "", "", "", "", ""], clientSeq: 1 },
	});
	expect(saved.statusCode, "Save synthetic appointment").toBe(200);
	return id;
}

function row(page: Page, id: string) {
	return page.getByRole("listitem").filter({
		has: page.locator(`a[href="${editorPath(id)}"]`),
	});
}

function deleteButton(page: Page, id: string) {
	return row(page, id).getByRole("button", { name: /^Delete\b/i });
}

const field = (page: Page) =>
	page.getByRole("textbox", { name: new RegExp(`^${concern}`) });

test("TM-04 AC-18/20: confirmation names one target, warns about backups, and cancellation changes nothing", async ({
	installation: { app, origin, dbPath },
	page,
}) => {
	mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-10T12:00:00Z") });
	let target: string;
	let other: string;
	try {
		target = await create(app, origin, "Synthetic target");
		mock.timers.tick(day);
		other = await create(app, origin, "Synthetic neighbour");
	} finally {
		mock.timers.reset();
	}
	const before = activeRows(dbPath);
	const deletes: string[] = [];
	page.on("request", (request) => {
		if (request.method() === "DELETE") deletes.push(request.url());
	});
	await page.goto(origin);
	await expect(row(page, target)).toContainText("Created 10 Dec 2026");
	await expect(row(page, other)).toContainText("Created 11 Dec 2026");

	const trigger = deleteButton(page, target);
	for (const dismiss of ["Cancel", "Escape"]) {
		await expect(trigger, "The target row offers Delete").toBeVisible();
		await trigger.click();
		const dialog = page.getByRole("dialog", { name: /delete/i });
		await expect(dialog).toBeVisible();
		await expect(dialog).toContainText("10 Dec 2026");
		await expect(dialog).not.toContainText("11 Dec 2026");
		await expect(dialog).toContainText(/deleted permanently/i);
		await expect(dialog).toContainText(/copies made from it are not affected/i);
		await expect(dialog).toContainText(
			/Downloaded PDFs and older backups may still hold a copy\./,
		);
		await expect(
			dialog.getByRole("button", { name: "Delete permanently", exact: true }),
		).toBeVisible();
		const cancel = dialog.getByRole("button", { name: "Cancel", exact: true });
		await expect(cancel).toBeFocused();
		expect(
			activeRows(dbPath),
			"Opening confirmation cannot change rows",
		).toEqual(before);
		if (dismiss === "Cancel") await cancel.click();
		else await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
		await expect(trigger).toBeFocused();
		await expect(row(page, target)).toBeVisible();
		await expect(row(page, other)).toBeVisible();
		expect(activeRows(dbPath)).toEqual(before);
	}
	expect(deletes, "Dismissal must not send a DELETE").toEqual([]);
	await page.reload();
	await expect(row(page, target)).toBeVisible();
	await expect(row(page, other)).toBeVisible();
});

test("TM-04 AC-19/20/22: create, edit, render, list, copy, and permanently delete only the confirmed original without egress", async ({
	installation: { app, origin, dbPath },
	page,
}) => {
	const context = page.context();
	const external = new Set<string>();
	context.on("request", (request) => {
		const requested = new URL(request.url());
		if (
			/^(?:https?|wss?):$/.test(requested.protocol) &&
			requested.origin !== origin
		)
			external.add(requested.origin);
	});
	await context.route("**/*", (route) => {
		const requested = new URL(route.request().url());
		if (requested.origin === origin) return route.continue();
		return route.abort();
	});
	await context.exposeBinding(
		"recordExternalCspBlock",
		(_source, url: string) => {
			if (/^(?:https?|wss?):\/\//i.test(url) && new URL(url).origin !== origin)
				external.add(new URL(url).origin);
		},
	);
	await context.addInitScript(() => {
		const observed = window as Window & {
			recordExternalCspBlock?(url: string): Promise<void>;
		};
		document.addEventListener("securitypolicyviolation", (event) => {
			void observed.recordExternalCspBlock?.(event.blockedURI);
		});
	});

	// Browser traffic runs in Chromium; app.inject below opens no client socket.
	// This local Node probe isn't the Ops-assisted preview packet capture.
	const clientSocket = channel("net.client.socket");
	let appConnections = 0;
	const countConnection = () => appConnections++;
	function expectNoEgress() {
		expect([...external], "External browser requests or CSP blocks").toEqual(
			[],
		);
		expect(
			appConnections,
			"Node client socket opens during the lifecycle",
		).toBe(0);
	}
	clientSocket.subscribe(countConnection);
	try {
		const text = "Synthetic appointment rendered before deletion.";
		await page.goto(origin);
		await page
			.getByRole("button", { name: "New appointment", exact: true })
			.click();
		await expect(field(page)).toBeEditable();
		const originalUrl = page.url();
		const originalId = new URL(originalUrl).pathname.split("/").at(-1) ?? "";
		expect(originalId).toMatch(/^[0-9a-f-]{36}$/i);
		await field(page).fill(text);
		await page.getByRole("button", { name: "Save", exact: true }).click();
		await expect(page.getByText(/^Saved(?:$|\b)/).first()).toBeVisible();
		await page.getByRole("button", { name: "Review", exact: true }).click();
		await expect(page.getByText(text, { exact: true })).toBeVisible();
		const [pdf] = await Promise.all([
			page.waitForResponse(
				(response) =>
					response.url() === `${origin}${apiPath(originalId)}/pdf` &&
					response.request().method() === "POST",
			),
			page.getByRole("button", { name: "Create PDF", exact: true }).click(),
		]);
		expect(pdf.ok(), `Render PDF: HTTP ${pdf.status()}`).toBe(true);
		expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

		await page.goto(origin);
		const [copied] = await Promise.all([
			page.waitForResponse(
				(response) =>
					response.url() === `${origin}${apiPath(originalId)}/copy` &&
					response.request().method() === "POST",
			),
			row(page, originalId)
				.getByRole("button", { name: /^Copy appointment\b/i })
				.click(),
		]);
		expect(copied.status()).toBe(201);
		const { id: copyId } = await copied.json();
		expect(copyId).toMatch(/^[0-9a-f-]{36}$/i);
		expect(copyId).not.toBe(originalId);
		await expect(page).toHaveURL(`${origin}${editorPath(copyId)}`);
		await expect(field(page)).toHaveValue(text);
		const copyText = "Synthetic copy with its own saved edit.";
		await field(page).fill(copyText);
		await page.getByRole("button", { name: "Save", exact: true }).click();
		await expect(page.getByText(/^Saved(?:$|\b)/).first()).toBeVisible();
		const before = activeRows(dbPath);
		expect(before.map(({ id }) => id)).toEqual([originalId, copyId].sort());
		const copyBefore = await app.inject({ url: apiPath(copyId) });
		expect(copyBefore.statusCode).toBe(200);
		expect(copyBefore.json().sections[0]).toBe(copyText);

		await page.goto(origin);
		await expect(row(page, copyId)).toBeVisible();
		await expect(row(page, originalId)).toBeVisible();
		expectNoEgress();
		await expect(
			deleteButton(page, originalId),
			"The original row offers Delete",
		).toBeVisible();
		await deleteButton(page, originalId).click();
		const confirm = page.getByRole("dialog").getByRole("button", {
			name: "Delete permanently",
			exact: true,
		});
		const [deleted] = await Promise.all([
			page.waitForResponse(
				(response) =>
					response.url() === `${origin}${apiPath(originalId)}` &&
					response.request().method() === "DELETE",
			),
			confirm.click(),
		]);
		expect(deleted.ok(), `Confirmed delete: HTTP ${deleted.status()}`).toBe(
			true,
		);
		await expect(
			page.getByRole("status").filter({ hasText: /was deleted/i }),
		).toBeVisible();
		await expect(row(page, originalId)).toHaveCount(0);
		await expect(row(page, copyId)).toBeVisible();
		await page.reload();
		await expect(row(page, copyId)).toBeVisible();
		await expect(row(page, originalId)).toHaveCount(0);
		await page.goto(originalUrl);
		await expect(
			page.getByText("Appointment not found", { exact: true }),
		).toBeVisible();
		await expect(field(page)).toHaveCount(0);
		await page.goto(`${origin}${editorPath(copyId)}`);
		await expect(field(page)).toHaveValue(copyText);

		async function expectOnlyCopy() {
			const original = await app.inject({ url: apiPath(originalId) });
			expect(original.statusCode).toBe(404);
			const copy = await app.inject({ url: apiPath(copyId) });
			expect(copy.statusCode).toBe(200);
			expect(copy.json()).toEqual(copyBefore.json());
			expect(activeRows(dbPath)).toEqual(
				before.filter(({ id }) => id === copyId),
			);
		}

		await expectOnlyCopy();
		// Worker-local time only. Ops owns the container restart and host reboot.
		mock.timers.enable({
			apis: ["Date"],
			now: new Date(Date.now() + 400 * day),
		});
		try {
			await expectOnlyCopy();
		} finally {
			mock.timers.reset();
		}
		expectNoEgress();
	} finally {
		clientSocket.unsubscribe(countConnection);
	}
});

const limitMessage = "Draft limit reached. Try again later.";

async function confirmDelete(page: Page, origin: string, id: string) {
	await deleteButton(page, id).click();
	const dialog = page.getByRole("dialog", { name: "Delete appointment" });
	const [response] = await Promise.all([
		page.waitForResponse(
			(r) =>
				r.url() === `${origin}${apiPath(id)}` &&
				r.request().method() === "DELETE",
		),
		dialog.getByRole("button", { name: "Delete permanently" }).click(),
	]);
	const success = page
		.getByRole("status")
		.filter({ hasText: /was deleted permanently/i });
	const result = success.or(dialog.getByRole("alert"));
	await expect(result).toBeVisible();
	expect
		.soft(
			await result.textContent(),
			"Delete must not show the draft-limit message",
		)
		.not.toContain("Draft limit reached");
	expect(response.ok(), `Confirmed delete: HTTP ${response.status()}`).toBe(
		true,
	);
	await expect(success).toBeVisible();
	await expect(dialog).toBeHidden();
	await expect(row(page, id)).toHaveCount(0);
}

test("TM-07 (b, d): the fourth confirmed delete in one window succeeds without a draft-limit message", async ({
	installation: { app, origin, dbPath },
	page,
}) => {
	mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-10T12:00:00Z") });
	try {
		const ids: string[] = [];
		for (const label of ["one", "two", "three", "four"])
			ids.push(await create(app, origin, `Synthetic appointment ${label}`));
		await page.goto(origin);
		for (const [index, id] of ids.entries()) {
			await test.step(`Confirm permanent delete #${index + 1}`, async () => {
				await confirmDelete(page, origin, id);
				expect((await app.inject({ url: apiPath(id) })).statusCode).toBe(404);
			});
		}
		expect(activeRows(dbPath)).toEqual([]);
	} finally {
		mock.timers.reset();
	}
});

test("TM-07 (c, d): at 200 active notes create and copy show the limit but confirmed delete succeeds", async ({
	installation: { app, origin, dbPath },
	page,
}) => {
	// Seed active rows without spending any rolling creation allowance.
	const ids = Array.from({ length: 200 }, () => randomUUID());
	{
		using db = new DatabaseSync(dbPath);
		const insert = db.prepare(
			"INSERT INTO appointments (id, created_at, updated_at) VALUES (?, ?, ?)",
		);
		const timestamp = "2026-12-10T12:00:00Z";
		for (const id of ids) insert.run(id, timestamp, timestamp);
	}
	const before = activeRows(dbPath);
	expect(before).toHaveLength(200);
	const source = ids[199];
	await page.goto(origin);

	for (const [url, button] of [
		[
			appointments,
			page.getByRole("button", { name: "New appointment", exact: true }),
		],
		[
			`${apiPath(source)}/copy`,
			row(page, source).getByRole("button", {
				name: "Copy appointment",
				exact: true,
			}),
		],
	] as const) {
		const [refused] = await Promise.all([
			page.waitForResponse(
				(r) => r.url() === `${origin}${url}` && r.request().method() === "POST",
			),
			button.click(),
		]);
		expect(refused.ok()).toBe(false);
		await expect(page.getByRole("alert")).toHaveText(limitMessage);
		expect(activeRows(dbPath)).toEqual(before);
		await page.reload();
	}

	await confirmDelete(page, origin, source);
	expect((await app.inject({ url: apiPath(source) })).statusCode).toBe(404);
	expect(activeRows(dbPath)).toEqual(before.filter(({ id }) => id !== source));

	const replacement = await app.inject({
		method: "POST",
		url: appointments,
		headers: { origin, host: new URL(origin).host },
		payload: {},
	});
	expect(replacement.statusCode, "Deleting frees one slot at the cap").toBe(
		201,
	);
	expect(activeRows(dbPath)).toHaveLength(200);
});
