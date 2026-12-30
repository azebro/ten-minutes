import {
	type APIRequestContext,
	type APIResponse,
	expect,
	type Page,
	test,
} from "@playwright/test";
import { budgets, caps, expectOnePage, titles } from "./tm-02-pdf.js";

const appointments = "/api/appointments";
const fits = /^(?:Page fit:\s*)?Fits on one page$/i;
const doesNotFit = /^(?:Page fit:\s*)?Does not fit$/i;
const short = titles.map((_, i) => `Synthetic note ${i + 1}.`);
const narrow = caps.map((cap, i) => {
	const lines = budgets[i];
	const letters = cap - (lines - 1);
	return Array.from({ length: lines }, (_, line) =>
		"i".repeat(Math.floor(letters / lines) + Number(line < letters % lines)),
	).join("\n");
});
const specimens = {
	"narrow at every cap and line budget": narrow,
	"wide unbroken words": caps.map((cap) => "W".repeat(cap - 40)),
	"soft wraps, authored LF and exact whitespace": short.map((text, i) =>
		i === 1
			? `  Caf\u00e9  \u2014 \u0141\u00f3d\u017a: \u201c${"wide words ".repeat(12)}end\u201d.\n\nDeuxi\u00e8me ligne.  `
			: text,
	),
	"interleaved blank optional sections": [
		short[0],
		"",
		short[2],
		"",
		"",
		short[5],
	],
	"symbols, units and fractions in every section": [
		"Temp 38.5\u00b0C since Monday",
		"Pain about \u00be of the day, 2\u00d7 worse at night",
		"\u00bd tablet, then 50 \u00b5g",
		"Nurofen\u00ae 200 mg, 50 \u03bcg spray",
		"Is \u00a320 or \u20ac23 a month right?",
		"BMI under 25 kg/m\u00b2 \u00b11",
	],
};

function editor(page: Page) {
	return page.getByRole("textbox");
}

async function newEditor(page: Page) {
	await page.goto("/");
	const create = page.getByRole("button", {
		name: "New appointment",
		exact: true,
	});
	await expect(create).toBeVisible();
	await create.click();
	await expect(editor(page)).toHaveCount(6);
}

async function enter(page: Page, sections: string[]) {
	for (const [i, text] of sections.entries()) {
		await editor(page).nth(i).fill(text);
	}
}

function originHeaders(baseURL: string | undefined) {
	if (!baseURL) throw new Error("Acceptance runner must set its base URL");
	return { Origin: new URL(baseURL).origin };
}

async function ok(response: APIResponse, operation: string) {
	expect(response.ok(), `${operation}: HTTP ${response.status()}`).toBe(true);
}

function exportRevision(
	request: APIRequestContext,
	endpoint: string,
	revision: number,
	baseURL: string | undefined,
) {
	return request.post(`${endpoint}/pdf`, {
		headers: originHeaders(baseURL),
		data: { revision },
	});
}

async function expectNoPdf(response: APIResponse) {
	expect(response.status()).toBeGreaterThanOrEqual(400);
	expect(response.status()).toBeLessThan(500);
	expect(response.headers()["content-type"]).not.toMatch(/^application\/pdf\b/);
	expect((await response.body()).includes("%PDF-")).toBe(false);
}

function isAppointmentSave(url: string, method: string) {
	return (
		method === "PUT" && new URL(url).pathname.startsWith(`${appointments}/`)
	);
}

async function review(page: Page) {
	const [save] = await Promise.all([
		page.waitForResponse((r) =>
			isAppointmentSave(r.url(), r.request().method()),
		),
		page.getByRole("button", { name: "Review", exact: true }).click(),
	]);
	expect(save.ok(), `Review save: HTTP ${save.status()}`).toBe(true);
	const { revision, clientSeq, fit } = await save.json();
	expect(Number.isInteger(revision)).toBe(true);
	expect(clientSeq).toBe(save.request().postDataJSON().clientSeq);
	expect(fit).toBeDefined();
	return { revision, endpoint: save.url() };
}

test("TM-02 AC-1: new appointment has six exact labels in order", async ({
	page,
}) => {
	await newEditor(page);
	for (const [i, title] of titles.entries()) {
		const field = editor(page).nth(i);
		await expect(field).toHaveAccessibleName(
			i === 0 ? /^My main concern today(?: \(required\))?$/ : title,
		);
		await expect(field).toHaveValue("");
		await expect(field).toBeEditable();
	}
});

for (const [name, sections] of Object.entries(specimens)) {
	test(`TM-02 AC-4/6/9/10/11/12: ${name} exports the saved full composition`, async ({
		page,
		request,
	}) => {
		await newEditor(page);
		await enter(page, sections);
		await expect(page.getByText(fits)).toBeVisible();
		if (sections === narrow) {
			for (const cap of new Set(caps)) {
				await expect(
					page.getByText(`${cap} / ${cap} characters`, { exact: true }),
				).toHaveCount(caps.filter((value) => value === cap).length);
			}
		}
		const { revision, endpoint } = await review(page);
		await expect(page.getByText(fits)).toBeVisible();
		const blanks = sections.filter((text) => !text).length;
		await expect(
			page.getByText("Blank. Not included on the PDF.", { exact: true }),
		).toHaveCount(blanks);

		const reopened = await request.get(endpoint);
		await ok(reopened, "Read back saved appointment");
		const saved = await reopened.json();
		expect(saved).toMatchObject({ revision, sections });

		const [exported] = await Promise.all([
			page.waitForResponse(
				(r) => r.url() === `${endpoint}/pdf` && r.request().method() === "POST",
			),
			page.getByRole("button", { name: "Create PDF", exact: true }).click(),
		]);
		expect(exported.request().postDataJSON()).toMatchObject({ revision });
		expect(exported.ok(), `Export: HTTP ${exported.status()}`).toBe(true);
		expect(exported.headers()["content-type"]).toMatch(/^application\/pdf\b/);
		await expectOnePage(await exported.body(), saved.sections);
	});
}

test("TM-02 AC-6/9/12: blocked optional edits save verbatim but cannot export", async ({
	page,
	request,
	baseURL,
}) => {
	test.setTimeout(60000);
	await newEditor(page);
	const overCaps = caps.map((_, slot) => ({
		name: `${titles[slot]} one scalar over its cap`,
		slot,
		text: `${narrow[slot]}i`,
		message: /over by 1 character\b/i,
	}));
	const cases = [
		...overCaps,
		{
			name: "optional combining mark rejection",
			slot: 2,
			text: "Cafe\u0301",
			message: /character.*cannot be printed/i,
		},
		{
			name: "unsupported astral scalar, exactly at the cap",
			slot: 3,
			text: `${narrow[3].slice(0, -1)}\u{1F642}`,
			message: /character.*cannot be printed/i,
		},
		{
			name: "optional visual line overflow within cap",
			slot: 5,
			text: "W\nW\nW\nW\nW",
			message: /does not fit|5 of 4 lines/i,
		},
	];
	let previousRevision = -1;
	for (const { name, slot, text, message } of cases) {
		await test.step(name, async () => {
			const sections = short.with(slot, text);
			await enter(page, sections);
			await expect(page.getByText(doesNotFit)).toBeVisible();
			await expect(editor(page).nth(slot)).toHaveAccessibleDescription(message);
			if (name === "unsupported astral scalar, exactly at the cap") {
				await expect(editor(page).nth(slot)).not.toHaveAccessibleDescription(
					/over by/i,
				);
			}
			const { revision, endpoint } = await review(page);
			expect(revision).toBeGreaterThan(previousRevision);
			previousRevision = revision;
			await expect(page.getByText(doesNotFit)).toBeVisible();

			// Exercise the server guard even if the review blocks the button locally.
			const rejected = await exportRevision(
				request,
				endpoint,
				revision,
				baseURL,
			);
			await expectNoPdf(rejected);
			const reopened = await request.get(endpoint);
			await ok(reopened, "Reopen blocked text");
			expect(await reopened.json()).toMatchObject({ revision, sections });
			await page
				.getByRole("button", { name: `Edit ${titles[slot]}`, exact: true })
				.click();
			await expect(editor(page).nth(slot)).toHaveValue(text);
			await expect(editor(page).nth(slot)).toBeEditable();
		});
	}
});

test("TM-02 AC-9: exact draft bounds save; rejected writes preserve full draft and revision", async ({
	page,
	request,
	baseURL,
}) => {
	const headers = originHeaders(baseURL);
	const created = await request.post(appointments, { headers, data: {} });
	await ok(created, "Create draft for save-envelope checks");
	const { id } = await created.json();
	expect(typeof id).toBe("string");
	const endpoint = `${appointments}/${encodeURIComponent(id)}`;
	const atBound = titles.map(() => "\u00e9".repeat(4096));
	const escaped = titles.map(() => '"'.repeat(8192));
	const jsonAtBound = [...atBound];
	const overhead = Buffer.byteLength(
		JSON.stringify({ sections: jsonAtBound, clientSeq: 2 }),
	);
	// Replacing a two-byte accent with two quotes adds two serialized bytes
	// while leaving the decoded UTF-8 byte count unchanged.
	jsonAtBound[0] = escaped[0];
	const remainingBytes = 65536 - overhead - 8192;
	jsonAtBound[1] =
		'"'.repeat(remainingBytes) + "\u00e9".repeat((8192 - remainingBytes) / 2);
	const payload = { sections: jsonAtBound, clientSeq: 2 };
	expect(Buffer.byteLength(JSON.stringify(payload))).toBe(65536);
	await ok(
		await request.put(endpoint, {
			headers,
			data: { sections: atBound, clientSeq: 1 },
		}),
		"Save at decoded UTF-8 limits",
	);
	const committed = await request.put(endpoint, { headers, data: payload });
	await ok(committed, "Save at serialized JSON byte limit");
	const { revision } = await committed.json();
	expect(Number.isInteger(revision)).toBe(true);
	const utf8Rejected = await request.put(endpoint, {
		headers,
		data: { sections: short.with(4, `${atBound[4]}x`), clientSeq: 3 },
	});
	expect([400, 413]).toContain(utf8Rejected.status());
	// Swap the final two-byte accent for a quote plus 'a': +1 wire byte,
	// no change to decoded bytes.
	const oneWireByteOver = jsonAtBound.with(
		1,
		`"a${jsonAtBound[1].slice(0, -1)}`,
	);
	const oversizedBody = JSON.stringify({
		sections: oneWireByteOver,
		clientSeq: 4,
	});
	expect(Buffer.byteLength(oversizedBody)).toBe(65537);
	const rejected = await request.put(endpoint, {
		headers: { ...headers, "Content-Type": "application/json" },
		data: oversizedBody,
	});
	expect(rejected.status()).toBe(413);

	// A separate UI-created draft exercises the client-side wire check.
	await newEditor(page);
	await enter(page, short);
	const baseline = await review(page);
	await page
		.getByRole("button", { name: "Back to editing", exact: true })
		.click();
	const saves: string[] = [];
	page.on("request", (r) => {
		if (isAppointmentSave(r.url(), r.method())) saves.push(r.url());
	});
	await enter(page, escaped);
	await page.getByRole("button", { name: "Save", exact: true }).click();
	await expect(
		page.getByRole("alert").filter({ hasText: /not saved/i }),
	).toContainText(/shorten/i);
	expect(saves).toEqual([]);
	await expect(editor(page).nth(5)).toHaveValue(escaped[5]);
	await expect(editor(page).nth(5)).toBeEditable();

	for (const [url, expected] of [
		[endpoint, { revision, sections: jsonAtBound }],
		[baseline.endpoint, { revision: baseline.revision, sections: short }],
	] as const) {
		const after = await request.get(url);
		await ok(after, "Read committed text after rejected write");
		expect(await after.json()).toMatchObject(expected);
	}
});

test("TM-02 AC-12: an old optional fit and review cannot authorize export", async ({
	page,
	browser,
	request,
	baseURL,
}) => {
	await newEditor(page);
	await enter(page, short);
	await expect(page.getByText(fits)).toBeVisible();
	const editorUrl = page.url();
	const documentStart = await page.evaluate(() => performance.timeOrigin);
	let held = false;
	const gate = Promise.withResolvers<void>();
	const delivered = Promise.withResolvers<void>();
	await page.route("**/api/fit", async (route) => {
		if (held) return route.continue();
		held = true;
		const actual = await route.fetch();
		await gate.promise;
		await route.fulfill({ response: actual });
		delivered.resolve();
	});
	try {
		await editor(page).nth(5).fill("Older fitting optional text");
		await expect.poll(() => held).toBe(true);
		await editor(page).nth(5).fill("A\nB\nC\nD\nE");
		await expect(page.getByText(doesNotFit)).toBeVisible();
		gate.resolve();
		await delivered.promise;
		await page.evaluate(
			() =>
				new Promise<void>((resolve) => {
					requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
				}),
		);
		await expect(page.getByText(fits)).toHaveCount(0);
		await expect(page.getByText(doesNotFit)).toBeVisible();
		await expect(editor(page).nth(5)).toHaveValue("A\nB\nC\nD\nE");
		expect(await page.evaluate(() => performance.timeOrigin)).toBe(
			documentStart,
		);
	} finally {
		gate.resolve();
	}
	await editor(page).nth(5).fill(short[5]);
	await expect(page.getByText(fits)).toBeVisible();
	const original = await review(page);
	const other = await browser.newContext();
	try {
		const second = await other.newPage();
		await second.goto(editorUrl);
		await expect(editor(second).nth(5)).toHaveValue(short[5]);
		await editor(second)
			.nth(5)
			.fill("New optional content from another session.");
		const latest = await review(second);
		expect(latest.endpoint).toBe(original.endpoint);
		expect(latest.revision).toBeGreaterThan(original.revision);

		const stale = await exportRevision(
			request,
			original.endpoint,
			original.revision,
			baseURL,
		);
		expect(stale.status()).toBe(409);
		await expectNoPdf(stale);
		const [attempt] = await Promise.all([
			page.waitForResponse(
				(r) =>
					r.url() === `${original.endpoint}/pdf` &&
					r.request().method() === "POST",
			),
			page.getByRole("button", { name: "Create PDF", exact: true }).click(),
		]);
		expect(attempt.status()).toBe(409);
		expect(attempt.request().postDataJSON()).toMatchObject({
			revision: original.revision,
		});
		await expect(
			page.getByRole("button", { name: "Review again", exact: true }),
		).toBeVisible();
		const current = await exportRevision(
			request,
			latest.endpoint,
			latest.revision,
			baseURL,
		);
		await ok(current, "Export newly reviewed revision");
		await expectOnePage(
			await current.body(),
			short.with(5, "New optional content from another session."),
		);
	} finally {
		await other.close();
	}
});
