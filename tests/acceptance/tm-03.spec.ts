import { mkdtempDisposable } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { mock } from "node:test";
import {
	type APIRequestContext,
	type APIResponse,
	test as base,
	expect,
	type Page,
	type Response,
} from "@playwright/test";

const appointments = "/api/appointments";
const sections = [
	"Synthetic main concern",
	"  Caf\u00e9 today.\n\nSince Monday.  ",
	"First step",
	"",
	'Ask about "next steps".',
	"Written plan",
];

const test = base.extend<{ installation: { origin: string; dbPath: string } }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires destructured fixture dependencies.
	installation: async ({}, use) => {
		const { buildApp } = await import(
			new URL("../../dist/server/app.js", import.meta.url).href
		);
		// Each test owns its data and quota, even when tests are retried or filtered.
		await using dir = await mkdtempDisposable(join(tmpdir(), "tm-03-"));
		const dbPath = join(dir.path, "appointments.sqlite");
		const app = buildApp({ dbPath });
		try {
			const origin = await app.listen({ host: "127.0.0.1", port: 0 });
			await use({ origin, dbPath });
		} finally {
			await app.close();
		}
	},
});

function apiUrl(origin: string, id: string) {
	return `${origin}${appointments}/${encodeURIComponent(id)}`;
}

async function ok(response: APIResponse | Response, operation: string) {
	expect(response.ok(), `${operation}: HTTP ${response.status()}`).toBe(true);
	return response.json();
}

async function create(request: APIRequestContext, origin: string) {
	const response = await request.post(`${origin}${appointments}`, {
		headers: { origin },
		data: {},
	});
	const { id } = await ok(response, "Create fixture draft");
	if (typeof id !== "string" || !id)
		throw new Error("Create returned no draft ID");
	return id;
}

async function writeFixture(
	request: APIRequestContext,
	origin: string,
	id: string,
	values: string[],
) {
	const response = await request.put(apiUrl(origin, id), {
		headers: { origin },
		data: { sections: values, clientSeq: 1 },
	});
	await ok(response, "Save fixture draft");
}

function openButtons(page: Page) {
	return page
		.getByRole("button", { name: "Open", exact: true })
		.or(page.getByRole("link", { name: "Open", exact: true }));
}

async function expectEditor(page: Page, values: string[]) {
	const fields = page.getByRole("textbox");
	await expect(fields).toHaveCount(6);
	for (const [index, value] of values.entries()) {
		await expect(fields.nth(index)).toHaveValue(value);
	}
}

async function editAndSave(
	page: Page,
	index: number,
	value: string,
	url: string,
) {
	await page.getByRole("textbox").nth(index).fill(value);
	const [saved] = await Promise.all([
		page.waitForResponse(
			(r) => r.url() === url && r.request().method() === "PUT",
		),
		page.getByRole("button", { name: "Save", exact: true }).click(),
	]);
	const { revision } = await ok(saved, "Save an independent edit");
	return revision;
}

test("TM-03 AC-15: home lists only undeleted drafts by creation date, newest first", async ({
	installation: { origin, dbPath },
	page,
	request,
}) => {
	const older = sections.with(0, "Older draft, edited last");
	const newer = sections.with(0, "Newer draft");
	const day = 24 * 60 * 60 * 1000;
	mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-10T12:00:00Z") });
	let oldId: string;
	let deletedId: string;
	try {
		oldId = await create(request, origin);
		mock.timers.tick(day);
		deletedId = await create(request, origin);
		mock.timers.tick(day);
		await writeFixture(request, origin, await create(request, origin), newer);
		mock.timers.tick(day);
		await writeFixture(request, origin, oldId, older);
	} finally {
		mock.timers.reset();
	}

	// Permanent deletion is TM-04; seed its resulting state without requiring that route.
	const db = new DatabaseSync(dbPath);
	try {
		const result = db
			.prepare("DELETE FROM appointments WHERE id = ?")
			.run(deletedId);
		expect(result.changes).toBe(1);
	} finally {
		db.close();
	}

	await page.goto(origin);
	await expect(page.getByText(/^Created /)).toHaveText([
		/^Created 12 Dec 2026\b/,
		/^Created 10 Dec 2026\b/,
	]);
	for (const [index, values] of [newer, older].entries()) {
		await expect(openButtons(page)).toHaveCount(2);
		await openButtons(page).nth(index).click();
		await expectEditor(page, values);
		await page.goto(origin);
	}
});

test("TM-03 AC-16/17: copy opens a new draft and either saved edit leaves the other unchanged", async ({
	installation: { origin },
	page,
	request,
}) => {
	const originalId = await create(request, origin);
	await writeFixture(request, origin, originalId, sections);
	const originalApi = apiUrl(origin, originalId);
	const originalBefore = await ok(
		await request.get(originalApi),
		"Read original before copying",
	);

	const originalUrl = new URL(
		`/appointments/${encodeURIComponent(originalId)}`,
		origin,
	).href;
	await page.goto(origin);
	const copy = page.getByRole("button", {
		name: "Copy appointment",
		exact: true,
	});
	await expect(copy).toBeVisible();
	const [created] = await Promise.all([
		page.waitForResponse(
			(r) =>
				r.url() === `${originalApi}/copy` && r.request().method() === "POST",
		),
		copy.click(),
	]);
	const { id: copyId } = await ok(created, "Copy the saved appointment");
	expect(copyId).toEqual(expect.any(String));
	expect(copyId).not.toBe("");
	expect(copyId).not.toBe(originalId);
	const copyApi = apiUrl(origin, copyId);
	const copiedBefore = await ok(
		await request.get(copyApi),
		"Read newly copied draft",
	);
	expect(copiedBefore.sections).toEqual(sections);
	expect(
		await ok(await request.get(originalApi), "Original after copy"),
	).toEqual(originalBefore);

	await expect(page).toHaveURL(
		new URL(`/appointments/${encodeURIComponent(copyId)}`, origin).href,
	);
	await expectEditor(page, sections);
	const copyUrl = page.url();
	const copyValues = sections.with(1, "Copy-only edit");
	const copyRevision = await editAndSave(page, 1, copyValues[1], copyApi);
	expect(
		await ok(await request.get(originalApi), "Original after editing copy"),
	).toEqual(originalBefore);
	const copyAfterSave = await ok(
		await request.get(copyApi),
		"Read the saved copy edit",
	);
	expect(copyAfterSave).toMatchObject({
		revision: copyRevision,
		sections: copyValues,
	});

	const originalValues = sections.with(1, "Original-only edit");
	await page.goto(originalUrl);
	await expectEditor(page, sections);
	await editAndSave(page, 1, originalValues[1], originalApi);
	expect(
		await ok(await request.get(copyApi), "Copy after editing original"),
	).toEqual(copyAfterSave);

	await page.goto(origin);
	await expect(openButtons(page)).toHaveCount(2);
	const reopened = new Map([
		[originalUrl, originalValues],
		[copyUrl, copyValues],
	]);
	for (const index of [0, 1]) {
		await openButtons(page).nth(index).click();
		await expect(page.getByRole("textbox")).toHaveCount(6);
		const expected = reopened.get(page.url());
		if (!expected) throw new Error("List did not open a distinct saved draft");
		await expectEditor(page, expected);
		reopened.delete(page.url());
		await page.goto(origin);
	}
});

for (const eleventh of ["create", "copy"]) {
	test(`TM-07 (a): ${eleventh} succeeds as the eleventh creation in one window, copies included`, async ({
		installation: { origin },
		request,
	}) => {
		mock.timers.enable({
			apis: ["Date"],
			now: new Date("2026-12-10T12:00:00Z"),
		});
		try {
			const original = await create(request, origin);
			const createUrl = `${origin}${appointments}`;
			const copyUrl = `${apiUrl(origin, original)}/copy`;
			const ids = [original];
			for (let slot = 2; slot <= 11; slot++) {
				const operation = slot === 11 ? eleventh : slot % 2 ? "create" : "copy";
				const response = await request.post(
					operation === "copy" ? copyUrl : createUrl,
					{ headers: { origin }, data: {} },
				);
				expect(
					response.status(),
					`${operation} #${slot}: ${await response.text()}`,
				).toBe(201);
				const { id } = await response.json();
				expect(id).toEqual(expect.any(String));
				expect(ids).not.toContain(id);
				ids.push(id);
			}
			const active = await ok(
				await request.get(createUrl),
				"List active drafts",
			);
			expect(active.map(({ id }: { id: string }) => id).sort()).toEqual(
				ids.sort(),
			);
		} finally {
			mock.timers.reset();
		}
	});
}
