import {
	type APIRequestContext,
	test as base,
	expect,
	type Locator,
	type Page,
} from "@playwright/test";
import { concern, inspectPdf } from "./tm-01-pdf.js";
import {
	bounds,
	button,
	card,
	icon,
	muted,
	near,
	styles,
	subtle,
	success,
	variant,
	warning,
	warningBg,
	white,
} from "./tm-05-visual.js";

// Isolate the draft-creation rate limit as well as saved data between cases.
const test = base.extend({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires destructured fixture dependencies.
	baseURL: async ({}, use) => {
		const { buildApp } = await import(
			new URL("../../dist/server/app.js", import.meta.url).href
		);
		const app = buildApp({ dbPath: ":memory:" });
		try {
			await use(await app.listen({ host: "127.0.0.1", port: 0 }));
		} finally {
			await app.close();
		}
	},
});

const api = "/api/appointments";
const fitCopy = "Fits on one page";
const overflowCopy = "Does not fit";
const uncheckedCopy = "Fit not checked";
const checkingCopy = /^Checking fit(?:\.\.\.|…)$/;
const helperCopy = {
	fit: "Check your page in Review, then create the PDF there.",
	overflow: "Create PDF opens Review so you can see what to change.",
	pending: "Create PDF opens Review.",
};
const short = "A concern to bring to the appointment.";
// The not-fit.svg scenario: under the character cap, over the line budget.
const sevenLines = Array(7).fill("Example line").join("\n");
const lineReason = `${concern}: does not fit (7 of 6 lines).`;
const overCap = "i".repeat(321);
const fields = (page: Page) => page.getByRole("textbox");
const printedPage = (page: Page) =>
	page.getByRole("complementary", { name: "Your printed page", exact: true });
const create = (scope: Locator) => button(scope, "Create PDF");
const editorCreate = (page: Page) => create(printedPage(page));
const reviewHeading = (page: Page) =>
	page.getByRole("heading", { name: "Review appointment notes", exact: true });
const editorHeading = (page: Page) =>
	page.getByRole("heading", {
		name: "Prepare for your appointment",
		exact: true,
	});
const review = (page: Page) =>
	page
		.locator('main, [role="region"], section[aria-labelledby]')
		.filter({ has: reviewHeading(page) })
		.last();

async function openEditor(
	page: Page,
	request: APIRequestContext,
	origin: string | undefined,
	text = short,
) {
	if (!origin) throw new Error("TM-06 requires the acceptance server baseURL");
	const headers = { origin };
	const draft = await request.post(api, { headers, data: {} });
	expect(draft.ok(), `Create draft: HTTP ${draft.status()}`).toBe(true);
	const { id } = await draft.json();
	const saved = await request.put(`${api}/${id}`, {
		headers,
		data: { sections: [text, "", "", "", "", ""], clientSeq: 1 },
	});
	expect(saved.ok(), `Seed draft: HTTP ${saved.status()}`).toBe(true);
	await page.goto(`/appointments/${id}`);
	await expect(editorHeading(page)).toBeVisible();
	await expect(fields(page)).toHaveCount(6);
	await expect(fields(page).first()).toHaveValue(text);
	return `${api}/${id}`;
}

async function actionAvailable(action: Locator) {
	await expect(action).toHaveText("Create PDF");
	await expect(action).toHaveAccessibleName("Create PDF");
	await expect(action).toBeEnabled();
	expect(await action.getAttribute("disabled")).toBeNull();
	await expect(action).toBeInViewport({ ratio: 1 });
	// In-viewport alone also matches an overlapped control.
	expect(
		await action.evaluate((el) => {
			const { left, right, top, bottom } = el.getBoundingClientRect();
			return [left + 2, (left + right) / 2, right - 2].every((x) =>
				[top + 2, (top + bottom) / 2, bottom - 2].every((y) =>
					el.contains(document.elementFromPoint(x, y)),
				),
			);
		}),
		"Create PDF can be reached across its visible surface",
	).toBe(true);
}

async function panelState(
	page: Page,
	state: keyof typeof helperCopy,
	label: string | RegExp,
	reason?: string,
) {
	const panel = printedPage(page);
	await expect(
		panel,
		"VD-43/44: the editor has a named Your printed page aside",
	).toBeVisible({ timeout: 1500 });
	expect(await panel.evaluate((el) => el.localName)).toBe("aside");
	const heading = panel.getByRole("heading", {
		name: "Your printed page",
		level: 2,
	});
	const fit = panel.getByRole("status").filter({
		has: page.getByText(label, { exact: true }),
	});
	const helper = panel.getByText(helperCopy[state], { exact: true });
	const action = create(panel);
	await expect(panel.getByText("Page fit:", { exact: true })).toBeVisible();
	await expect(fit).toBeVisible();
	await expect(page.getByText(label, { exact: true })).toHaveCount(1);
	await expect(helper).toBeVisible();
	await styles(helper, { "font-size": "16px", color: muted });
	if (reason) await expect(fit).toContainText(reason);
	for (const text of [
		typeof label === "string" ? label : "Checking fit",
		helperCopy[state],
	]) {
		await expect(action).toHaveAccessibleDescription(
			new RegExp(text.replaceAll(".", "\\.")),
		);
	}
	const describedBy = (await action.getAttribute("aria-describedby"))?.split(
		/\s+/,
	);
	expect(describedBy).toEqual(
		expect.arrayContaining([
			await fit.getAttribute("id"),
			await helper.getAttribute("id"),
		]),
	);
	for (const [before, after] of [
		[heading, fit],
		[fit, helper],
		[helper, action],
	]) {
		const next = await after.elementHandle();
		expect(
			await before.evaluate(
				(el, following) =>
					Boolean(
						el.compareDocumentPosition(following) &
							Node.DOCUMENT_POSITION_FOLLOWING,
					),
				next,
			),
		).toBe(true);
		await next.dispose();
	}
	await variant(action, state === "fit" ? "primary" : "secondary");
	const unchecked = label === uncheckedCopy;
	const fitIcon = (unchecked ? fit.locator("..") : fit).locator(
		'svg[aria-hidden="true"]',
	);
	await expect(fitIcon).toBeVisible();
	if (state === "fit") await styles(fitIcon, { color: success });
	if (state === "overflow") {
		await styles(fit, { "background-color": warningBg });
		await styles(fitIcon, { color: warning });
	}
	return { panel, heading, fit, action };
}

for (const [width, height] of [
	[320, 640],
	[390, 844],
	[768, 1024],
	[1024, 700],
	[1280, 800],
]) {
	for (const fits of [true, false]) {
		test(`TM-06 AC1/2/4 VD-3/42–47: ${width}×${height}, ${fits ? fitCopy : overflowCopy}, Create PDF stays in view`, async ({
			page,
			request,
			baseURL,
		}, testInfo) => {
			await page.setViewportSize({ width, height });
			await page.emulateMedia({ reducedMotion: "reduce" });
			await openEditor(page, request, baseURL, fits ? short : sevenLines);
			const mockup = fits
				? width >= 1024
					? "editor-wide"
					: "editor-mobile"
				: "not-fit";
			await testInfo.attach(`Approved reference: ${mockup}`, {
				path: `docs/ux/mockups/${mockup}.svg`,
				contentType: "image/svg+xml",
			});
			await expect(
				page.getByText(fits ? fitCopy : overflowCopy, { exact: true }),
			).toBeVisible();
			const { panel, heading, fit, action } = await panelState(
				page,
				fits ? "fit" : "overflow",
				fits ? fitCopy : overflowCopy,
				fits ? undefined : lineReason,
			);
			expect(
				await page.evaluate(() => scrollY),
				"Initial editor position",
			).toBe(0);
			await actionAvailable(action);
			const panelBox = await bounds(panel);
			const scrollRange = await page.evaluate(
				() => document.documentElement.scrollHeight - innerHeight,
			);
			expect(
				scrollRange,
				"Six editor sections require vertical scrolling",
			).toBeGreaterThan(0);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth),
			).toBe(width);

			if (width >= 1024) {
				const grid = panel.locator("..");
				await styles(grid, {
					display: "grid",
					"column-gap": "32px",
					"max-width": "1040px",
				});
				await styles(panel, { position: "sticky", top: "24px" });
				await card(panel, "24px");
				await expect(heading).toBeInViewport({ ratio: 1 });
				const columns = await grid.evaluate(
					(el) => getComputedStyle(el).gridTemplateColumns,
				);
				expect(columns).toBe(width === 1280 ? "680px 328px" : "600px 328px");
				near(panelBox.width, 328, 1, "Wide panel width");
				expect(panelBox.x).toBeGreaterThan(
					(await bounds(fields(page).first())).x,
				);
			} else {
				await styles(panel, {
					position: "fixed",
					bottom: "0px",
					"background-color": white,
					"border-top": `1px solid ${subtle}`,
					"box-shadow": "rgba(31, 42, 46, 0.1) 0px -2px 12px 0px",
					"padding-top": "12px",
					"padding-left": "16px",
					"padding-right": "16px",
				});
				expect(
					await panel.evaluate((el) =>
						Number.parseFloat(getComputedStyle(el).paddingBottom),
					),
				).toBeGreaterThanOrEqual(12);
				near(panelBox.x, 0, 1, "Bar starts at viewport edge");
				near(panelBox.width, width, 1, "Bar spans viewport");
				near(
					panelBox.y + panelBox.height,
					height,
					1,
					"Bar is at viewport bottom",
				);
				expect(panelBox.height).toBeLessThanOrEqual(height * 0.4);
				expect(
					await heading.evaluate((el) => {
						const css = getComputedStyle(el);
						const box = el.getBoundingClientRect();
						return (
							css.clipPath !== "none" ||
							css.clip !== "auto" ||
							(css.overflow === "hidden" &&
								box.width <= 1 &&
								box.height <= 1) ||
							box.bottom <= 0 ||
							box.right <= 0 ||
							box.top >= innerHeight ||
							box.left >= innerWidth
						);
					}),
					"The mobile heading is visually hidden but still accessible",
				).toBe(true);
				expect((await bounds(fit)).x).toBeLessThan((await bounds(action)).x);
				const bottomClearance = Math.ceil(panelBox.height + 16);
				const layout = await panel.evaluate((el) => {
					const editor = el.closest("main") ?? el.previousElementSibling;
					const field = editor?.querySelector("textarea");
					const padding: number[] = [];
					const scrollPadding: number[] = [];
					for (
						let node = field?.parentElement;
						node;
						node = node.parentElement
					) {
						const css = getComputedStyle(node);
						padding.push(Number.parseFloat(css.paddingBottom) || 0);
						scrollPadding.push(Number.parseFloat(css.scrollPaddingBottom) || 0);
					}
					return {
						padding: Math.max(...padding),
						scrollPadding: Math.max(...scrollPadding),
					};
				});
				expect(
					layout.padding,
					"Main content bottom padding",
				).toBeGreaterThanOrEqual(bottomClearance - 1);
				expect(
					layout.scrollPadding,
					"Bottom scroll padding",
				).toBeGreaterThanOrEqual(bottomClearance - 1);
			}

			for (const fraction of [0.25, 0.5, 0.75, 1]) {
				await page.evaluate(
					(y) => window.scrollTo({ top: y, behavior: "instant" }),
					Math.round(scrollRange * fraction),
				);
				await actionAvailable(action);
			}
			// Real keyboard navigation: the bar must not cover a focused editor action.
			await button(page, "Save").focus();
			await page.keyboard.press("Tab");
			const reviewAction = button(page, "Review");
			await expect(reviewAction).toBeFocused();
			await expect(reviewAction).toBeInViewport({ ratio: 1 });
			if (width < 1024) {
				const rect = await bounds(reviewAction);
				expect(rect.y + rect.height).toBeLessThanOrEqual(
					(await bounds(panel)).y,
				);
			}
			await page.keyboard.press("Tab");
			await expect(action).toBeFocused();
			if (width === 320) {
				await page.emulateMedia({ forcedColors: "active" });
				const css = await action.evaluate((el) => {
					const { borderTopWidth, borderTopStyle, outlineStyle } =
						getComputedStyle(el);
					return {
						width: Number.parseFloat(borderTopWidth),
						borderTopStyle,
						outlineStyle,
					};
				});
				expect(css.width).toBeGreaterThan(0);
				expect(css.borderTopStyle).not.toBe("none");
				expect(css.outlineStyle).not.toBe("none");
			}
		});
	}
}

test("TM-06 AC1/5 VD-44–47: in-flight fit and its retry keep the enabled Create PDF action", async ({
	page,
	request,
	baseURL,
}) => {
	await openEditor(page, request, baseURL);
	const release = Promise.withResolvers<void>();
	await page.route(
		"**/api/fit",
		async (route) => {
			await release.promise;
			await route.fulfill({ status: 503, json: { error: "Fit unavailable" } });
		},
		{ times: 1 },
	);
	try {
		await fields(page).first().fill("An edited concern to check.");
		await expect(page.getByText(checkingCopy)).toBeVisible();
		const checking = await panelState(page, "pending", checkingCopy);
		await actionAvailable(checking.action);
		expect(
			await checking.fit
				.locator("svg")
				.evaluate((el) => getComputedStyle(el).animationName),
		).not.toBe("none");
	} finally {
		release.resolve();
	}
	const unchecked = await panelState(page, "pending", uncheckedCopy);
	await actionAvailable(unchecked.action);
	const retry = button(unchecked.panel, "Check again");
	await expect(retry).toBeEnabled();
	await retry.focus();
	await page.keyboard.press("Tab");
	await expect(unchecked.action).toBeFocused();
	await retry.click();
	await panelState(page, "fit", fitCopy);
});

test("TM-06 AC3/5/6/7 VD-45/48–50/61: Create PDF saves first; only Review exports the edited revision", async ({
	page,
	request,
	baseURL,
}) => {
	const url = await openEditor(page, request, baseURL);
	await page.goto("/");
	await expect(button(page, "New appointment")).toBeEnabled();
	const id = url.slice(`${api}/`.length);
	const open = page
		.getByRole("link", { name: "Open", exact: true })
		.and(page.locator(`[href="/appointments/${id}"]`));
	const row = page.getByRole("listitem").filter({ has: open });
	await expect(open).toBeVisible();
	await expect(button(row, "Copy appointment")).toBeEnabled();
	await page.getByLabel("Draft ID", { exact: true }).fill(id);
	await button(page, "Open a saved draft").click();
	await expect(fields(page).first()).toHaveValue(short);
	await page.emulateMedia({ reducedMotion: "reduce" });

	const pdfRequests: Array<{ revision: number }> = [];
	const downloads: string[] = [];
	page.on("download", (download) =>
		downloads.push(download.suggestedFilename()),
	);
	page.on("request", (req) => {
		if (req.method() === "POST" && new URL(req.url()).pathname === `${url}/pdf`)
			pdfRequests.push(req.postDataJSON());
	});
	await button(page, "Review").click();
	await expect(reviewHeading(page)).toBeVisible();
	await button(review(page), "Back to editing").click();

	const edited = "This edited concern must be in the PDF.";
	await fields(page).first().fill(edited);
	await expect(
		page.getByText("Unsaved changes", { exact: true }),
	).toBeVisible();
	await expect(page.getByText(fitCopy, { exact: true })).toBeVisible();
	await expect(button(page, "Save")).toBeEnabled();
	const action = editorCreate(page);
	await expect(
		action,
		"Editor Create PDF (not the Review export control)",
	).toBeVisible({ timeout: 1500 });
	const before = await bounds(action);
	const release = Promise.withResolvers<void>();
	await page.route(`**${url}`, async (route) => {
		if (route.request().method() !== "PUT") return route.fallback();
		await release.promise;
		await route.continue();
	});
	try {
		await action.click();
		const saving = printedPage(page)
			.getByRole("status")
			.filter({ hasText: /^Saving(?:\.\.\.|…)$/ });
		await expect(saving).toBeVisible();
		await icon(saving, 18);
		await actionAvailable(action);
		const during = await bounds(action);
		near(during.width, before.width, 1, "Create PDF width while saving");
		near(
			(await bounds(saving)).y + (await bounds(saving)).height / 2,
			during.y + during.height / 2,
			12,
			"Progress beside editor Create PDF",
		);
		await expect(reviewHeading(page)).toBeHidden();
		expect(pdfRequests).toEqual([]);
	} finally {
		release.resolve();
	}
	await expect(reviewHeading(page)).toBeVisible();
	if (await editorHeading(page).isVisible()) {
		await expect(reviewHeading(page)).toBeInViewport({ ratio: 1 });
		await expect(reviewHeading(page)).toBeFocused();
		await expect(reviewHeading(page)).toHaveAttribute("tabindex", "-1");
		await expect(printedPage(page)).toBeVisible();
	} else {
		await expect(printedPage(page)).toHaveCount(0);
		await expect(button(page, "Create PDF")).toHaveCount(1);
	}
	await expect(review(page).getByText(edited, { exact: true })).toBeVisible();
	const saved = await request.get(url);
	expect(saved.ok()).toBe(true);
	const { revision, sections } = await saved.json();
	expect(sections[0]).toBe(edited);
	expect(pdfRequests, "Opening Review did not call the PDF endpoint").toEqual(
		[],
	);
	expect(downloads, "Opening Review did not create a download").toEqual([]);

	await button(review(page), `Edit ${concern}`).click();
	await expect(fields(page).first()).toBeFocused();
	const finalText = "This is the final reviewed concern.";
	await fields(page).first().fill(finalText);
	await editorCreate(page).click();
	await expect(
		review(page).getByText(finalText, { exact: true }),
	).toBeVisible();
	expect(pdfRequests).toEqual([]);
	expect(downloads).toEqual([]);
	const started = new Date();
	const responsePromise = page.waitForResponse(
		(res) =>
			res.request().method() === "POST" &&
			new URL(res.url()).pathname === `${url}/pdf`,
	);
	const downloadPromise = page.waitForEvent("download");
	await create(review(page)).click();
	const [response, download] = await Promise.all([
		responsePromise,
		downloadPromise,
	]);
	expect(response.ok()).toBe(true);
	expect(download.suggestedFilename()).toBe("appointment-notes.pdf");
	expect(pdfRequests).toEqual([{ revision: revision + 1 }]);
	await inspectPdf(await response.body(), finalText, started, new Date());
});

test("TM-06 AC3/4/6/7 VD-48/49: over-cap draft saves and enters Review, but never produces a PDF", async ({
	page,
	request,
	baseURL,
}) => {
	const url = await openEditor(page, request, baseURL);
	const pdfRequests: string[] = [];
	const downloads: string[] = [];
	page.on("request", (req) => {
		if (new URL(req.url()).pathname === `${url}/pdf`)
			pdfRequests.push(req.method());
	});
	page.on("download", (download) =>
		downloads.push(download.suggestedFilename()),
	);
	await fields(page).first().fill(overCap);
	await expect(fields(page).first()).toHaveAccessibleDescription(
		/over by 1 character/i,
	);
	const { action } = await panelState(
		page,
		"overflow",
		overflowCopy,
		"over by 1 character",
	);
	await actionAvailable(action);
	await action.click();
	await expect(reviewHeading(page)).toBeVisible();
	await expect(
		review(page).getByText(overflowCopy, { exact: true }),
	).toBeVisible();
	await expect(page.getByText(/not saved/i)).toHaveCount(0);
	const saved = await request.get(url);
	expect(saved.ok()).toBe(true);
	expect((await saved.json()).sections[0]).toBe(overCap);
	expect(pdfRequests).toEqual([]);
	await create(review(page)).click();
	await expect(review(page).getByRole("alert")).toContainText(
		/over by 1 character/i,
	);
	expect(pdfRequests).toEqual([]);
	expect(downloads).toEqual([]);
	await button(review(page), "Back to editing").click();
	await expect(fields(page).first()).toHaveValue(overCap);
	await expect(fields(page).first()).toBeEditable();
});

test("TM-06 AC3/6 VD-48/49: a rejected editor save retains text and the existing Try again control", async ({
	page,
	request,
	baseURL,
}) => {
	const url = await openEditor(page, request, baseURL);
	const edited = "Keep this editable when the save fails.";
	await fields(page).first().fill(edited);
	await page.route(`**${url}`, (route) =>
		route.request().method() === "PUT"
			? route.fulfill({ status: 500, json: { error: "Save failed" } })
			: route.fallback(),
	);
	const action = editorCreate(page);
	await expect(
		action,
		"Editor Create PDF remains the Review entry point",
	).toBeVisible({ timeout: 1500 });
	await action.click();
	const error = page.getByRole("alert");
	await expect(error).toContainText(
		"Not saved. Your text is still on this screen. Try again.",
	);
	await expect(reviewHeading(page)).toBeHidden();
	await expect(fields(page).first()).toHaveValue(edited);
	await expect(fields(page).first()).toBeEditable();
	await actionAvailable(action);
	await page.unroute(`**${url}`);
	await button(error, "Try again").click();
	await expect(error).toHaveCount(0);
	expect((await (await request.get(url)).json()).sections[0]).toBe(edited);
	await expect(editorHeading(page)).toBeVisible();
});
