import { readdir, readFile } from "node:fs/promises";
import { mock } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type APIRequestContext,
	type APIResponse,
	type BrowserContext,
	expect,
	type Page,
	test,
} from "@playwright/test";
import type { FastifyInstance } from "fastify";
import { concern, inspectPdf } from "./tm-01-pdf.js";

const drafts = "/api/appointments";
const one = (text: string) => [text, "", "", "", "", ""];
const fits = "Fits on one page";
const noFit = "Does not fit";
const field = (page: Page) =>
	page.getByRole("textbox", { name: new RegExp(`^${concern}`) });
const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });

async function ok(response: APIResponse) {
	expect(response.ok(), `${response.url()}: HTTP ${response.status()}`).toBe(
		true,
	);
	return response.json();
}

async function create(request: APIRequestContext, origin: string) {
	const response = await request.post(drafts, {
		headers: { origin },
		data: {},
	});
	const { id } = await ok(response);
	expect(typeof id).toBe("string");
	expect(id).toMatch(/^[0-9a-f-]{36}$/i);
	return `${drafts}/${id}`;
}

function put(
	request: APIRequestContext,
	origin: string,
	url: string,
	sections: string[],
	clientSeq: number,
) {
	return request.put(url, {
		headers: { origin },
		data: { sections, clientSeq },
	});
}

function pdf(
	request: APIRequestContext,
	origin: string,
	url: string,
	revision: number,
) {
	return request.post(`${url}/pdf`, {
		headers: { origin },
		data: { revision },
	});
}

function fitDecision(fit: unknown) {
	// Architecture section 5 names `fit` but does not freeze its inner shape.
	if (typeof fit === "object" && fit !== null && "fits" in fit) return fit.fits;
	return fit;
}

async function blocked(
	response: APIResponse,
	guidance?: RegExp,
	status?: number,
) {
	if (status) expect(response.status()).toBe(status);
	else expect(response.status()).toBeGreaterThanOrEqual(400);
	expect(response.status()).toBeLessThan(500);
	expect(response.headers()["content-type"]).not.toContain("application/pdf");
	const body = (await response.body()).toString("utf8");
	expect(body).not.toContain("%PDF-");
	if (guidance) expect(body).toMatch(guidance);
}

async function newDraft(page: Page) {
	await page.goto("/");
	await expect(button(page, "New appointment")).toBeVisible({ timeout: 4_000 });
	await button(page, "New appointment").click();
	await expect(field(page)).toBeEditable();
}

async function watchOrigin(
	context: BrowserContext,
	origin: string,
	external: string[],
) {
	await context.route("**/*", (route) => {
		const url = new URL(route.request().url());
		if (url.origin === origin) return route.continue();
		external.push(url.origin);
		return route.abort();
	});
}

// The second physical LAN device and app egress capture are separate preview evidence.
test.use({ serviceWorkers: "block" });
test("TM-01 AC-3/5/7/8/12/13/21/22/25/26: review, edit, save, reopen without credentials, then export", async ({
	page,
	browser,
	baseURL,
}) => {
	const origin = new URL(baseURL ?? page.url()).origin;
	const external: string[] = [];
	await watchOrigin(page.context(), origin, external);
	const fresh = await browser.newContext({ serviceWorkers: "block" });
	try {
		await watchOrigin(fresh, origin, external);
		await newDraft(page);
		const draftUrl = page.url();
		await field(page).fill("Earlier synthetic note.");
		await button(page, "Review").click();
		await expect(
			page.getByText("Earlier synthetic note.", { exact: true }),
		).toBeVisible();
		await button(page, `Edit ${concern}`).click();
		const final = "  Caf\u00e9  \u2014 revised.\nSecond authored line.  ";
		await field(page).fill(final);
		await button(page, "Save").click();
		await expect(page.getByText(/^Saved(?:$|\b)/).first()).toBeVisible();
		expect(new URL(draftUrl).search).toBe("");
		expect(new URL(draftUrl).hash).toBe("");
		expect(new URL(draftUrl).pathname).toMatch(/\/[0-9a-f-]{36}\/?$/i);

		const reopened = await fresh.newPage();
		await reopened.goto(draftUrl);
		await expect(field(reopened)).toHaveValue(final);
		await expect(reopened.getByText(fits, { exact: true })).toBeVisible();
		await button(reopened, "Review").click();
		await expect(
			reopened.getByText("Caf\u00e9 \u2014 revised. Second authored line.", {
				exact: true,
			}),
		).toBeVisible();
		await expect(
			reopened.locator(
				'input[type="file"], input[type="password"], input[type="date"], [capture]',
			),
		).toHaveCount(0);
		await expect(
			reopened
				.getByRole("main")
				.getByText(
					/^(?:sign in|log ?in|register|upload|record audio|use camera|pay now|manage users|diagnosis|recommendation)$/i,
				),
		).toHaveCount(0);
		const received = Promise.withResolvers<APIResponse>();
		await reopened.route("**/api/appointments/*/pdf", async (route) => {
			const response = await route.fetch();
			await route.fulfill({ response });
			received.resolve(response);
		});
		const started = new Date();
		await button(reopened, "Create PDF").click();
		const response = await received.promise;
		expect(response.ok()).toBe(true);
		expect(response.headers()["content-type"]).toMatch(/^application\/pdf\b/);
		await inspectPdf(await response.body(), final, started, new Date());
		expect(external).toEqual([]);
	} finally {
		await fresh.close();
	}
});

function isPdfResponse(response: {
	url(): string;
	request(): { method(): string };
}) {
	return (
		response.request().method() === "POST" &&
		/^\/api\/appointments\/[^/]+\/pdf$/.test(new URL(response.url()).pathname)
	);
}

test("TM-01 AC-2/6/9/10/12: fit and the renderer agree on the single-section qualification sets", async ({
	request,
	baseURL,
}) => {
	const origin = new URL(baseURL ?? "").origin;
	const url = await create(request, origin);
	const cases = [
		{ name: "narrow at cap", text: "i".repeat(320), fits: true },
		{ name: "wide at cap", text: "W".repeat(320), fits: true },
		{
			name: "spaces, punctuation, soft wraps and authored LF including an empty line",
			text: `  Caf\u00e9 \u2014 ${"wide  words ".repeat(20)}\n\nR\u00e9sum\u00e9  `,
			fits: true,
			wraps: true,
		},
		{ name: "six authored lines", text: "A\nB\nC\nD\nE\nF", fits: true },
		{ name: "seven authored lines", text: "A\nB\nC\nD\nE\nF\nG", fits: false },
		{
			name: "empty",
			text: "",
			fits: false,
			guidance: /My main concern today/i,
		},
		{
			name: "whitespace only",
			text: "  \n ",
			fits: false,
			guidance: /My main concern today/i,
		},
		{
			name: "one scalar over cap",
			text: `${"i".repeat(319)}\u00e9i`,
			fits: false,
			guidance: /My main concern today/i,
		},
		...[
			"\u{1f642}",
			"e\u0301",
			"\t",
			"\u00a0",
			"\u00ad",
			"\u2265",
			"\u2192",
			"\u03a9",
			"\u0416",
			"\ufffc",
			"\ufffd",
		].map((glyph) => ({
			name: `excluded ${JSON.stringify(glyph)}`,
			text: `Synthetic ${glyph} note`,
			fits: false,
			guidance: /My main concern today/i,
		})),
	];
	for (const [index, fixture] of cases.entries()) {
		await test.step(fixture.name, async () => {
			const sections = one(fixture.text);
			const clientSeq = index + 1;
			const live = await ok(
				await request.post("/api/fit", {
					headers: { origin },
					data: { sections, clientSeq },
				}),
			);
			expect(fitDecision(live.fit ?? live)).toBe(fixture.fits);
			const saved = await ok(
				await put(request, origin, url, sections, clientSeq),
			);
			expect(saved.clientSeq).toBe(clientSeq);
			expect(fitDecision(saved.fit)).toBe(fixture.fits);
			const reopened = await ok(await request.get(url));
			expect(reopened.sections).toEqual(sections);
			expect(reopened.revision).toBe(saved.revision);
			expect(fitDecision(reopened.fit)).toBe(fixture.fits);
			const started = new Date();
			const rendered = await pdf(request, origin, url, saved.revision);
			if (fixture.fits) {
				expect(rendered.ok()).toBe(true);
				expect(rendered.headers()["content-type"]).toMatch(
					/^application\/pdf\b/,
				);
				await inspectPdf(
					await rendered.body(),
					reopened.sections[0],
					started,
					new Date(),
					"wraps" in fixture,
				);
			} else {
				await blocked(
					rendered,
					"guidance" in fixture ? fixture.guidance : undefined,
				);
			}
		});
	}
});

test("FIX-2 AC-2.2: the printable set is fixed, and each character exports exactly as typed", async () => {
	const { pdfService } = await import(
		new URL("../../dist/server/pdf.js", import.meta.url).href
	);
	const pdf = pdfService(
		fileURLToPath(
			new URL("../../dist/client/fonts/noto-sans-2.008/", import.meta.url),
		),
	);
	const printable: string[] = [];
	const kinds = { L: 0, N: 0, P: 0, S: 0 };
	for (let point = 0x21; point <= 0x10ffff; point++) {
		if (point >= 0xd800 && point <= 0xdfff) continue;
		const character = String.fromCodePoint(point);
		if (!pdf.layout(one(character)).fits) continue;
		printable.push(character);
		for (const kind of ["L", "N", "P", "S"] as const) {
			if (new RegExp(`\\p{${kind}}`, "u").test(character)) kinds[kind]++;
		}
	}
	// Counted from the bundled fonts: 1,489 characters before FIX-2, plus 186
	// symbols, 40 numbers and two micro signs. A change here is a product change.
	expect(kinds).toEqual({ L: 1284, N: 50, P: 188, S: 195 });
	expect(printable).toHaveLength(1489 + 228);

	const now = new Date();
	for (let start = 0; start < printable.length; start += 60) {
		const text = printable.slice(start, start + 60).join(" ");
		const layout = pdf.layout(one(text));
		expect(layout.fits, text).toBe(true);
		await inspectPdf(await pdf.render(layout.lines, now), text, now, now);
	}
});

test("TM-01 AC-9/13: enforce UTF-8 and serialized JSON bounds without changing the committed draft", async ({
	request,
	baseURL,
}) => {
	const origin = new URL(baseURL ?? "").origin;
	const url = await create(request, origin);
	const initial = await ok(await request.get(url));
	// The optional slots here exercise the shared storage envelope, not PDF layout.
	const atLimit = Array.from({ length: 6 }, () => "\u00e9".repeat(4096));
	const saved = await ok(await put(request, origin, url, atLimit, 1));
	expect(saved.revision).toBe(initial.revision + 1);
	expect(fitDecision(saved.fit)).toBe(false);
	expect(await ok(await request.get(url))).toMatchObject({
		sections: atLimit,
		revision: saved.revision,
	});
	const serializedOver = Array.from({ length: 6 }, () => "\\".repeat(8192));
	expect(
		Buffer.byteLength(
			JSON.stringify({ sections: serializedOver, clientSeq: 3 }),
		),
	).toBeGreaterThan(65_536);
	await blocked(await put(request, origin, url, one(`${atLimit[0]}a`), 2));
	await blocked(
		await put(request, origin, url, serializedOver, 3),
		undefined,
		413,
	);
	await blocked(await put(request, origin, url, ["not six"], 4));
	expect(await ok(await request.get(url))).toMatchObject({
		sections: atLimit,
		revision: saved.revision,
	});
	const replacement = one("Whole-draft replacement.");
	const next = await ok(await put(request, origin, url, replacement, 5));
	expect(next.revision).toBe(saved.revision + 1);
	expect(await ok(await request.get(url))).toMatchObject({
		sections: replacement,
		revision: next.revision,
	});
	await blocked(
		await pdf(request, origin, url, saved.revision),
		/review/i,
		409,
	);
});

test("TM-01 AC-2/9/12: blank review blocks PDF, and an oversized editor buffer stays editable and unsaved", async ({
	page,
}) => {
	await newDraft(page);
	await field(page).fill(" \n ");
	await button(page, "Review").click();
	const downloads: string[] = [];
	page.on("download", (download) =>
		downloads.push(download.suggestedFilename()),
	);
	await button(page, "Create PDF").click();
	await expect(
		page
			.getByText(
				new RegExp(
					`${concern}.*(?:required|blank|empty|enter)|(?:required|blank|empty|enter).*${concern}`,
					"i",
				),
			)
			.first(),
	).toBeVisible();
	expect(downloads).toEqual([]);
	await button(page, `Edit ${concern}`).click();
	await field(page).fill("i".repeat(321));
	await expect(
		page
			.locator(".section-card")
			.filter({ has: field(page) })
			.getByText(/over by 1 character\b/i),
	).toBeVisible();
	await button(page, "Save").click();
	await expect(page.getByText(/^Saved(?:$|\b)/).first()).toBeVisible();
	const tooLarge = "\u00e9".repeat(4097);
	const writes: string[] = [];
	page.on("request", (request) => {
		if (request.method() === "PUT") writes.push(request.url());
	});
	await field(page).fill(tooLarge);
	await button(page, "Save").click();
	await expect(
		page.getByText(/Not saved.*(?:shorten|too long)/i),
	).toBeVisible();
	expect(writes).toEqual([]);
	await expect(field(page)).toBeEditable();
	await expect(field(page)).toHaveValue(tooLarge);
	await page.reload();
	await expect(field(page)).toHaveValue("i".repeat(321));

	await page.route("**/api/appointments/*", (route) =>
		route.request().method() === "PUT"
			? route.fulfill({ status: 429, json: { error: "Try again later." } })
			: route.continue(),
	);
	const refused = "Synthetic edit refused by the server.";
	await field(page).fill(refused);
	await button(page, "Save").click();
	await expect(page.getByText(/Not saved/i).first()).toBeVisible();
	await expect(field(page)).toBeEditable();
	await expect(field(page)).toHaveValue(refused);
	await page.reload();
	await expect(field(page)).toHaveValue("i".repeat(321));
});

test("TM-01 AC-5/12/13: reordered fit replies and a second session cannot export a stale review", async ({
	page,
	browser,
	baseURL,
}) => {
	await newDraft(page);
	const draftUrl = page.url();
	const initial = "Earlier fitting note.";
	const overLines = "A\nB\nC\nD\nE\nF\nG";
	const held = Promise.withResolvers<void>();
	const intercepted = Promise.withResolvers<void>();
	const delivered = Promise.withResolvers<void>();
	await page.route("**/api/fit", async (route) => {
		if (route.request().postDataJSON().sections[0] !== initial)
			return route.continue();
		const realResponse = await route.fetch();
		intercepted.resolve();
		await held.promise;
		await route.fulfill({ response: realResponse });
		delivered.resolve();
	});
	try {
		await field(page).fill(initial);
		await intercepted.promise;
		await field(page).fill(overLines);
		await expect(page.getByText(noFit, { exact: true })).toBeVisible();
		held.resolve();
		await delivered.promise;
		await page.waitForFunction(
			() =>
				new Promise((resolve) =>
					requestAnimationFrame(() =>
						requestAnimationFrame(() => resolve(true)),
					),
				),
		);
		await expect(page.getByText(noFit, { exact: true })).toBeVisible();
		await expect(field(page)).toHaveValue(overLines);
	} finally {
		held.resolve();
		await page.unrouteAll({ behavior: "wait" });
	}
	await field(page).fill("Current reviewed synthetic note.");
	await expect(page.getByText(fits, { exact: true })).toBeVisible();
	await button(page, "Review").click();
	await expect(button(page, "Create PDF")).toBeEnabled();
	const other = await browser.newContext();
	try {
		const otherPage = await other.newPage();
		await otherPage.goto(draftUrl);
		await expect(field(otherPage)).toHaveValue(
			"Current reviewed synthetic note.",
		);
		await field(otherPage).fill("Replaced in the second session.");
		await button(otherPage, "Save").click();
		await expect(otherPage.getByText(/^Saved(?:$|\b)/).first()).toBeVisible();

		// If the UI already invalidated the review, it need not make the request.
		const exportButton = button(page, "Create PDF");
		if (await exportButton.isEnabled()) {
			const stale = page.waitForResponse(isPdfResponse);
			await exportButton.click();
			const response = await stale;
			expect(response.status()).toBe(409);
			expect((await response.body()).includes(Buffer.from("%PDF-"))).toBe(
				false,
			);
		}
		await expect(
			page.getByText(/out of date|review the latest|review again/i).first(),
		).toBeVisible();
		expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? "").origin);
	} finally {
		await other.close();
	}
});

test("TM-01 AC-7/20: the app does not expire a committed draft, and export dates it in London", async () => {
	// Only this worker's clock changes; restart and reboot belong to the Ops rehearsal.
	const { buildApp } = await import(
		new URL("../../dist/server/app.js", import.meta.url).href
	);
	const headers = { origin: "http://localhost", host: "localhost" };
	mock.timers.enable({ apis: ["Date"], now: new Date("2026-06-09T23:30:00Z") });
	let app: FastifyInstance | undefined;
	try {
		const server: FastifyInstance = buildApp();
		app = server;
		const created = await server.inject({
			method: "POST",
			url: drafts,
			headers,
			payload: {},
		});
		expect(
			created.statusCode,
			`isolated draft creation returned HTTP ${created.statusCode}`,
		).toBeGreaterThanOrEqual(200);
		expect(
			created.statusCode,
			`isolated draft creation returned HTTP ${created.statusCode}`,
		).toBeLessThan(300);
		const url = `${drafts}/${created.json().id}`;
		const sections = one("Synthetic note retained after a clock advance.");
		const save = await server.inject({
			method: "PUT",
			url,
			headers,
			payload: { sections, clientSeq: 1 },
		});
		expect(save.statusCode).toBeGreaterThanOrEqual(200);
		expect(save.statusCode).toBeLessThan(300);
		const { revision } = save.json();
		mock.timers.tick(400 * 24 * 60 * 60 * 1000);
		const reopened = await server.inject({ method: "GET", url, headers });
		expect(reopened.statusCode).toBe(200);
		expect(reopened.json()).toMatchObject({ sections, revision });
		const exportDate = new Date();
		const exportResponse = await server.inject({
			method: "POST",
			url: `${url}/pdf`,
			headers,
			payload: { revision },
		});
		expect(exportResponse.statusCode).toBe(200);
		await inspectPdf(
			exportResponse.rawPayload,
			sections[0],
			exportDate,
			exportDate,
		);
	} finally {
		mock.timers.reset();
		await app?.close();
	}
});

test("TM-01 AC-22/23: built client assets and the runtime dependency closure contain no known telemetry SDK", async ({
	request,
}) => {
	const sdk =
		/(?:@sentry\/|@opentelemetry\/|@datadog\/|@segment\/|@amplitude\/|posthog|mixpanel|google-analytics|googletagmanager|newrelic|bugsnag|rollbar|applicationinsights|plausible\.io)/i;
	const lock = JSON.parse(
		await readFile(new URL("../../package-lock.json", import.meta.url), "utf8"),
	);
	const runtime = Object.entries<{ dev?: boolean }>(lock.packages).filter(
		([path, entry]) => path && !entry.dev,
	);
	expect(
		runtime.map(([path]) => path).filter((path) => sdk.test(path)),
	).toEqual([]);
	const dist = new URL("../../dist/client/", import.meta.url);
	const bundles = (await readdir(dist, { recursive: true })).filter((path) =>
		/\.(?:html|[cm]?js|css)$/i.test(path),
	);
	expect(bundles.some((path) => /\.js$/.test(path))).toBe(true);
	for (const bundle of bundles) {
		const served = await request.get(`/${bundle}`);
		expect(served.ok(), bundle).toBe(true);
		const source = await served.text();
		expect(source, bundle).not.toMatch(sdk);
		// Match resource references, not arbitrary URLs in comments, SVG
		// namespace strings or framework diagnostics.
		expect(source, bundle).not.toMatch(
			/(?:\b(?:src|href)\s*=\s*["']|url\(\s*["']?|@import\s*["'])\s*(?:https?:)?\/\//i,
		);
	}
});
