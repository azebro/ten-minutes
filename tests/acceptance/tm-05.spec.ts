import { mkdtempDisposable, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	type APIRequestContext,
	test as base,
	expect,
	type Locator,
	type Page,
	type Route,
} from "@playwright/test";
import { caps, titles } from "../../src/server/draft.js";
import {
	banner,
	bounds,
	button,
	card,
	cardShadow,
	contrast,
	danger,
	errorBg,
	fieldBorder,
	focusColor,
	icon,
	ink,
	keyboardFocus,
	mockup,
	muted,
	near,
	noClipping,
	pageColor,
	paperShadow,
	styles,
	subtle,
	success,
	successBg,
	teal,
	tint,
	variant,
	warning,
	warningBg,
	white,
} from "./tm-05-visual.js";

const api = "/api/appointments";
const sections = [
	"A concern to discuss at my appointment.",
	"Since last week.",
	"",
	"",
	"",
	"",
];
const welcome = "Get ready for your GP appointment";
const test = base.extend<{ origin: string }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires destructured fixture dependencies.
	origin: async ({}, use) => {
		const { buildApp } = await import(
			new URL("../../dist/server/app.js", import.meta.url).href
		);
		await using dir = await mkdtempDisposable(join(tmpdir(), "tm-05-"));
		const app = buildApp({ dbPath: join(dir.path, "appointments.sqlite") });
		try {
			await use(await app.listen({ host: "127.0.0.1", port: 0 }));
		} finally {
			await app.close();
		}
	},
});

async function seed(
	request: APIRequestContext,
	origin: string,
	values = sections,
) {
	const response = await request.post(`${origin}${api}`, {
		headers: { origin },
		data: {},
	});
	expect(response.ok(), `Create fixture: HTTP ${response.status()}`).toBe(true);
	const { id } = await response.json();
	const saved = await request.put(`${origin}${api}/${id}`, {
		headers: { origin },
		data: { sections: values, clientSeq: 1 },
	});
	expect(saved.ok(), `Save fixture: HTTP ${saved.status()}`).toBe(true);
	return `${origin}/appointments/${id}`;
}

const fields = (page: Page) => page.locator("textarea");
const editors = (page: Page) =>
	titles.map((title) => button(page, `Edit ${title}`));
const status = (page: Page, text: string | RegExp) =>
	page.getByRole("status").filter({ hasText: text });

async function openEditor(page: Page, url: string) {
	await page.goto(url);
	await expect(fields(page)).toHaveCount(6);
}

async function openReview(page: Page) {
	await button(page, "Review").click();
	await expect(button(page, "Back to editing")).toBeVisible();
}

// Use content relationships instead of prescribing component class names.
function containing(locator: Locator, descendant: string) {
	return locator.locator(`xpath=ancestor::*[${descendant}][1]`);
}
const sectionCard = (field: Locator) => containing(field, ".//label");
const welcomeCard = (page: Page) =>
	containing(button(page, "New appointment"), ".//h2");
const draftCard = (page: Page) =>
	containing(
		page.getByLabel("Draft ID", { exact: true }),
		".//h2 and .//button",
	);

function findBanner(text: Locator) {
	return text.locator("xpath=ancestor-or-self::*[.//*[local-name()='svg']][1]");
}

async function checkClock(clock: Locator, size: number) {
	await expect(clock).toHaveCount(1, { timeout: 2000 });
	await expect(clock).toHaveAttribute("aria-hidden", "true");
	await expect(clock).toHaveAttribute("viewBox", "0 0 24 24");
	await expect(clock.locator('circle[cx="12"][cy="12"][r="9"]')).toHaveCount(1);
	await expect(clock.locator('path[d="M12 7v5l3 2"]')).toHaveCount(1);
	near((await bounds(clock)).width, size, 1, "Clock width");
	await styles(clock, {
		stroke: teal,
		fill: size === 96 ? white : "none",
		"stroke-width": size === 96 ? "1.5px" : "2px",
	});
}

test("TM-05 AC2 VD-0.6: shipped CSS does not duplicate design tokens as literals", async ({
	page,
	origin,
}) => {
	const source = await readFile(
		new URL("../../docs/ux/tokens/tokens.css", import.meta.url),
		"utf8",
	);
	const tokenNames = [...source.matchAll(/^\s*(--[\w-]+):/gm)].map(
		(match) => match[1],
	);
	await page.goto(origin);
	const bypasses = await page.evaluate((approved) => {
		const fails: string[] = [];
		function inspect(style: CSSStyleDeclaration, location: string) {
			for (const property of style) {
				if (approved.includes(property)) continue;
				const value = style
					.getPropertyValue(property)
					// Token fallbacks must not bypass a token either.
					.replace(/--[\w-]+/g, "")
					.replace(/url\([^)]*\)/g, "");
				const literalColor =
					/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.test(
						value,
					);
				const namedColor =
					/(?:color|background|border|outline|shadow|fill|stroke)/.test(
						property,
					) &&
					value
						.split(/[\s,]+/)
						.some(
							(word) =>
								!["transparent", "currentcolor"].includes(word.toLowerCase()) &&
								CSS.supports("color", word),
						);
				const literalTokenSize = [
					...value.matchAll(/(?<![\w.])(\d*\.?\d+)(px|rem|ms|s)\b/g),
				].some(([, amount, unit]) => {
					const n = Number(amount);
					if (unit === "ms" || unit === "s")
						return [150, 200].includes(unit === "s" ? n * 1000 : n);
					return (
						[
							2, 3, 4, 6, 8, 10, 12, 16, 18, 20, 22, 24, 28, 32, 44, 48, 64,
							280, 328, 680, 999, 1040,
						].includes(unit === "rem" ? n * 16 : n) &&
						// VD-27 specifies 2px vertical chip padding without a spacing token.
						!(n === 2 && unit === "px" && /padding/.test(property))
					);
				});
				const literalType =
					(property === "font-weight" &&
						/^(400|700|normal|bold)$/.test(value)) ||
					(property === "font-family" && /Noto Sans|system-ui/i.test(value));
				if (literalColor || namedColor || literalTokenSize || literalType)
					fails.push(`${location}: ${property}: ${value}`);
			}
		}
		function walk(rules: CSSRuleList) {
			for (const rule of rules) {
				if (rule instanceof CSSImportRule && rule.styleSheet)
					walk(rule.styleSheet.cssRules);
				if (rule instanceof CSSGroupingRule) walk(rule.cssRules);
				if (rule instanceof CSSKeyframesRule) {
					for (const frame of rule.cssRules)
						if (frame instanceof CSSKeyframeRule)
							inspect(frame.style, `@keyframes ${rule.name} ${frame.keyText}`);
				}
				if (rule instanceof CSSStyleRule) {
					inspect(rule.style, rule.selectorText);
					walk(rule.cssRules);
				}
			}
		}
		for (const sheet of document.styleSheets) walk(sheet.cssRules);
		for (const element of document.querySelectorAll<HTMLElement>("[style]"))
			inspect(element.style, `${element.tagName}[style]`);
		return fails;
	}, tokenNames);
	expect(bypasses).toEqual([]);
});

test("TM-05 AC3 VD-1/8–10: computed typography actually loads both bundled font weights", async ({
	page,
	origin,
}) => {
	const requested = new Set<string>();
	const loaded = new Set<string>();
	page.on("request", (request) => {
		if (request.resourceType() === "font") requested.add(request.url());
	});
	page.on("response", (response) => {
		if (response.request().resourceType() === "font" && response.ok())
			loaded.add(response.url());
	});
	await page.addInitScript(() => {
		const violations: string[] = [];
		document.addEventListener("securitypolicyviolation", (event) => {
			if (
				event.effectiveDirective === "font-src" ||
				/noto-sans/i.test(event.blockedURI)
			)
				violations.push(event.blockedURI);
		});
		Object.defineProperty(document, "fontViolations", { value: violations });
	});
	await page.goto(origin);
	await expect(button(page, "New appointment")).toBeVisible();
	const fonts = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts]
			.filter((face) => face.family.replace(/["']/g, "") === "Noto Sans")
			.map(({ weight, style, display, status }) => ({
				weight,
				style,
				display,
				status,
			}))
			.sort((a, b) => a.weight.localeCompare(b.weight));
	});
	const expected = ["Regular", "Bold"]
		.map((weight) => `${origin}/fonts/noto-sans-2.008/NotoSans-${weight}.ttf`)
		.sort();
	expect.soft([...requested].sort()).toEqual(expected);
	expect.soft([...loaded].sort()).toEqual(expected);
	expect.soft(fonts).toEqual(
		["400", "700"].map((weight) => ({
			weight,
			style: "normal",
			display: "swap",
			status: "loaded",
		})),
	);
	expect
		.soft(await page.evaluate(() => Reflect.get(document, "fontViolations")))
		.toEqual([]);
	const body = page.locator("body");
	expect
		.soft(await body.evaluate((el) => getComputedStyle(el).fontFamily))
		.toMatch(/^["']?Noto Sans["']?,/);
	await styles(body, {
		"background-color": pageColor,
		color: ink,
		"font-size": "18px",
		"line-height": "28.8px",
		"font-weight": "400",
		"font-style": "normal",
		"font-synthesis": "none",
	});
});

test("TM-05 AC4/6 VD-1/2/31/32/33/34/60: start matches start.svg without scaffold copy", async ({
	page,
	origin,
	request,
}, info) => {
	await seed(request, origin);
	await seed(request, origin);
	await page.setViewportSize({ width: 1280, height: 890 });
	await page.goto(origin);
	const rows = page.getByRole("listitem");
	await expect(rows).toHaveCount(2);
	const shapes = await mockup(page, "start", info);
	expect.soft(await page.title()).toContain("Ten Minutes");
	await expect
		.soft(page.getByText(/Golden Web|Count:/))
		.toHaveCount(0, { timeout: 1000 });
	const headings = page.getByRole("heading");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Ten Minutes",
	);
	await expect(headings.nth(1)).toHaveText(welcome, { timeout: 2000 });
	const header = page.getByRole("banner");
	await styles(header, {
		height: "64px",
		"background-color": pageColor,
		"border-bottom": `1px solid ${subtle}`,
	});
	await expect(
		header.getByRole("link").or(header.getByRole("button")),
	).toHaveCount(0);
	await styles(header.getByRole("heading"), {
		"font-size": "22px",
		"font-weight": "700",
		"line-height": "28.6px",
	});
	await checkClock(header.locator("svg"), 24);
	const hero = welcomeCard(page);
	for (const text of [
		"Write down what you want to say before you go, so nothing gets forgotten in a short appointment.",
		"Ten Minutes turns your notes into one printed A4 page you can hand to your doctor.",
	]) {
		const intro = hero.getByText(text, { exact: true });
		await expect(intro).toBeVisible();
		expect
			.soft(
				await intro.evaluate((el) => {
					const canvas = document.createElement("canvas").getContext("2d");
					if (!canvas) throw new Error("Cannot measure a ch");
					canvas.font = getComputedStyle(el).font;
					return (
						el.getBoundingClientRect().width <=
						56 * canvas.measureText("0").width + 1
					);
				}),
				"Intro is at most 56ch",
			)
			.toBe(true);
	}
	await styles(hero.getByRole("heading"), {
		"font-size": "32px",
		"font-weight": "700",
		"line-height": "40px",
	});
	await styles(hero, {
		"background-color": tint,
		"border-radius": "16px",
		"box-shadow": cardShadow,
		"border-width": "0px",
		padding: "24px",
	});
	await checkClock(hero.locator("svg"), 96);
	const welcomeShape = shapes.find(
		({ fill, r }) => fill === "#e3f1ef" && r === 16,
	);
	const draftShape = shapes.find(
		({ h, shadow }) => h === 164 && shadow === "url(#sh)",
	);
	if (!welcomeShape || !draftShape)
		throw new Error("Missing start.svg landmarks");
	const welcomeBox = await bounds(hero);
	const draftBox = await bounds(draftCard(page));
	near(welcomeBox.width, welcomeShape.w, 1, "Welcome width");
	near(welcomeBox.x, welcomeShape.x, 1, "Centered welcome");
	near(welcomeBox.y, welcomeShape.y, 2, "Welcome offset from header");
	// The spec specifies a 32px major gap; the SVG uses 24px before the Draft-ID card.
	near(
		draftBox.y - (welcomeBox.y + welcomeBox.height),
		draftShape.y - welcomeShape.y - welcomeShape.h,
		9,
		"Welcome to Draft-ID gap",
	);
	near(draftBox.width, draftShape.w + 1, 1, "Draft-ID card width");
	await card(draftCard(page), "24px");
	await variant(button(page, "New appointment"), "primary");
	await button(page, "New appointment").hover();
	await expect(button(page, "New appointment")).toHaveCSS(
		"background-color",
		"rgb(10, 85, 81)",
	);
	for (const row of await rows.all()) {
		await card(row, "16px 24px");
		const open = row.getByRole("link", { name: "Open", exact: true });
		await variant(open, "secondary");
		await variant(button(row, "Copy appointment"), "tertiary");
		await styles(
			row.getByRole("button", { name: /^Delete(?: appointment)?$/ }),
			{ color: danger },
		);
		await icon(row, 18);
		await expect(row).not.toHaveAttribute("tabindex", "0");
		await row.getByText(/^Created /).click();
		expect(page.url()).toBe(`${origin}/`);
	}
});

test("TM-05 AC1/7 VD-17/20/21/60: Draft-ID layout and existing validation at both breakpoints", async ({
	page,
	origin,
}) => {
	await page.goto(origin);
	const input = page.getByLabel("Draft ID", { exact: true });
	const submit = button(page, "Open a saved draft");
	for (const width of [600, 599]) {
		await page.setViewportSize({ width, height: 900 });
		const field = await bounds(input);
		const action = await bounds(submit);
		near(field.height, 48, 1, "Draft-ID field height");
		if (width >= 600) {
			near(
				action.y + action.height / 2,
				field.y + field.height / 2,
				4,
				"Draft-ID controls share a row",
			);
			expect.soft(action.x).toBeGreaterThanOrEqual(field.x + field.width);
		} else {
			expect.soft(action.y).toBeGreaterThanOrEqual(field.y + field.height);
			near(action.width, field.width, 1, "Stacked controls are full width");
		}
	}
	await styles(input, {
		"background-color": white,
		"border-color": fieldBorder,
		"border-radius": "10px",
		"font-size": "18px",
	});
	await variant(submit, "secondary");
	await input.fill("invalid");
	await submit.click();
	const message = page
		.getByRole("alert")
		.filter({ hasText: "Enter a valid draft ID." });
	await expect(message).toBeVisible();
	await expect
		.soft(input)
		.toHaveAccessibleDescription("Enter a valid draft ID.", { timeout: 1000 });
	await styles(message, { color: danger });
	await icon(message, 20);
});

for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 390, height: 844 },
]) {
	test(`TM-05 AC4 VD-3/4/21/22/24/36/37/40: editor cards match editor-${viewport.width === 1280 ? "wide" : "mobile"}.svg`, async ({
		page,
		origin,
		request,
	}, info) => {
		const wide = viewport.width === 1280;
		await page.setViewportSize(viewport);
		await openEditor(page, await seed(request, origin));
		await page.keyboard.press("Tab");
		await expect(fields(page).nth(1)).toBeFocused();
		if (!wide) {
			await fields(page).first().fill(`${sections[0]} `);
			await expect(status(page, "Unsaved changes")).toBeVisible();
		}
		const shapes = await mockup(
			page,
			wide ? "editor-wide" : "editor-mobile",
			info,
		);
		const box = shapes.find(
			({ shadow, w }) => shadow === "url(#sh)" && w === (wide ? 679 : 357),
		);
		const text = shapes.find(
			({ fill, r, w }) =>
				fill === "#ffffff" && r === 10 && w === (wide ? 631 : 325),
		);
		if (!box || !text) throw new Error("Missing editor mockup card or field");
		let bottom: number | undefined;
		for (const [index, field] of (await fields(page).all()).entries()) {
			const current = sectionCard(field);
			const currentBox = await bounds(current);
			const fieldBox = await bounds(field);
			near(currentBox.width, box.w + 1, 1, "Section card width");
			if (!wide) near(currentBox.x, box.x - 0.5, 1, "Narrow page gutter");
			if (bottom !== undefined)
				near(currentBox.y - bottom, 16, 1, "Section card gap");
			bottom = currentBox.y + currentBox.height;
			near(fieldBox.width, text.w + 1, 2, "Mockup textarea width");
			// VD-22 sets the minimum in lines; the mockups illustrate the scale, not fixed heights.
			expect
				.soft(fieldBox.height)
				.toBeGreaterThanOrEqual((wide ? 6 : 5) * 28.8);
			await card(current, wide ? "24px" : "16px");
			await expect(field).toHaveAccessibleName(
				`${titles[index]}${index === 0 ? " (required)" : ""}`,
			);
			const label = current.locator("label");
			await styles(label, {
				"font-weight": "700",
				"font-size": "18px",
				"line-height": "25.2px",
			});
			await expect(field).not.toHaveAttribute("placeholder");
			const badge = current
				.locator('[aria-hidden="true"]')
				.getByText(new RegExp(`^${index + 1}$`))
				.or(
					current
						.locator('[aria-hidden="true"]')
						.filter({ hasText: new RegExp(`^${index + 1}$`) }),
				)
				.first();
			await expect.soft(badge).toBeVisible({ timeout: 500 });
			if (await badge.count()) {
				near((await bounds(badge)).width, 28, 1, "Section number badge width");
				await styles(badge, { color: teal, "background-color": tint });
			}
			const count = current.getByText(/\d+ \/ \d+ characters/);
			await styles(count, {
				"font-size": "16px",
				"line-height": "24px",
				color: muted,
			});
			const titleBottom = Math.max(
				...(await Promise.all(
					[label, ...((await badge.count()) ? [badge] : [])].map(
						async (item) => {
							const rect = await bounds(item);
							return rect.y + rect.height;
						},
					),
				)),
			);
			near(fieldBox.y - titleBottom, 8, 2, "Title-to-field gap");
			near(
				(await bounds(count)).y - fieldBox.y - fieldBox.height,
				8,
				2,
				"Field-to-footer gap",
			);
			await styles(field, {
				"background-color": white,
				"border-radius": "10px",
				padding: "16px",
				"font-size": "18px",
				"line-height": "28.8px",
				resize: "vertical",
			});
		}
		const save = button(page, "Save");
		const review = button(page, "Review");
		await variant(save, "secondary");
		await variant(review, "secondary");
		await expect(page.getByText(/Golden Web|Count:/)).toHaveCount(0);
	});
}

test("TM-05 AC4 VD-51/52/54: Review matches review.svg and stacks its unchanged actions on mobile", async ({
	page,
	origin,
	request,
}, info) => {
	await page.setViewportSize({ width: 1280, height: 1170 });
	await openEditor(page, await seed(request, origin));
	await openReview(page);
	const shapes = await mockup(page, "review", info);
	const paperShape = shapes.find(({ shadow }) => shadow === "url(#pp)");
	const fitShape = shapes.find(({ fill, r }) => fill === "#e6f2ea" && r === 10);
	if (!paperShape || !fitShape) throw new Error("Missing review.svg landmarks");
	await expect(
		page.getByRole("heading", { name: "Review appointment notes" }),
	).toBeVisible();
	await expect(page.getByText(/Golden Web|Count:/)).toHaveCount(0);
	const fit = findBanner(status(page, "Fits on one page"));
	const edits = editors(page);
	const paper = containing(
		edits[0],
		`.//button[normalize-space(.)="Edit ${titles[5]}"] or .//*[@aria-label="Edit ${titles[5]}"]`,
	);
	const paperBox = await bounds(paper);
	near(paperBox.width, paperShape.w, 1, "A4 preview width");
	near(paperBox.x + paperBox.width / 2, 640, 1, "Centered A4 preview");
	near(
		paperBox.height / paperBox.width,
		297 / 210,
		0.02,
		"A4 preview aspect ratio",
	);
	await styles(paper, {
		"background-color": white,
		"border-radius": "6px",
		border: `1px solid ${subtle}`,
		"box-shadow": paperShadow,
	});
	near(
		await paper.evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft)),
		paperBox.width * 0.071,
		2,
		"Paper padding",
	);
	await expect(
		page.getByText("Blank. Not included on the PDF.", { exact: true }),
	).toHaveCount(4);
	for (const edit of edits) await variant(edit, "tertiary");
	await expect(fit).toBeVisible({ timeout: 2000 });
	await banner(fit, successBg, success);
	near((await bounds(fit)).width, fitShape.w, 1, "Review fit banner width");
	const back = button(page, "Back to editing");
	const pdf = button(page, "Create PDF");
	await variant(back, "secondary");
	await variant(pdf, "primary");
	await page.setViewportSize({ width: 390, height: 844 });
	await styles(paper, { "aspect-ratio": "auto" });
	const backBox = await bounds(back);
	const pdfBox = await bounds(pdf);
	near(backBox.width, 358, 2, "Full-width Back to editing");
	near(pdfBox.width, 358, 2, "Full-width Create PDF");
	expect.soft(pdfBox.y).toBeGreaterThanOrEqual(backBox.y + backBox.height);
});

test("TM-05 AC5 VD-13/16/20/41/42: measured contrast, keyboard outlines, tab order and forced colors", async ({
	page,
	origin,
	request,
}) => {
	const url = await seed(request, origin);
	await page.goto(origin);
	const open = page.getByRole("link", { name: "Open", exact: true });
	const deleteAction = page.getByRole("button", {
		name: /^Delete(?: appointment)?$/,
	});
	await expect(open).toBeVisible();
	await contrast(page);
	await keyboardFocus(page, [
		button(page, "New appointment"),
		page.getByLabel("Draft ID"),
		button(page, "Open a saved draft"),
		open,
		button(page, "Copy appointment"),
		deleteAction,
	]);
	await deleteAction.click();
	const dialog = page.getByRole("dialog", { name: "Delete appointment" });
	await styles(dialog, { "background-color": white, "border-radius": "16px" });
	await variant(button(dialog, "Delete permanently"), "danger");
	await contrast(page);
	await openEditor(page, url);
	await contrast(page);
	for (const field of await fields(page).all()) {
		await expect(field).toBeFocused();
		await styles(field, {
			"outline-color": focusColor,
			"outline-width": "3px",
			"outline-style": "solid",
			"outline-offset": "2px",
			"border-width": "2px",
		});
		await expect.soft(field).toHaveCSS("border-color", teal, { timeout: 1000 });
		await contrast(page);
		await page.keyboard.press("Tab");
	}
	await expect(button(page, "Save")).toBeFocused();
	await styles(button(page, "Save"), {
		"outline-color": focusColor,
		"outline-width": "3px",
		"outline-offset": "2px",
	});
	await page.keyboard.press("Tab");
	await expect(button(page, "Review")).toBeFocused();
	await styles(button(page, "Review"), {
		"outline-color": focusColor,
		"outline-width": "3px",
		"outline-offset": "2px",
	});
	await openReview(page);
	await contrast(page);
	await keyboardFocus(page, [
		...editors(page),
		button(page, "Back to editing"),
		button(page, "Create PDF"),
	]);
	await page.emulateMedia({ forcedColors: "active" });
	const forced = [
		...editors(page),
		button(page, "Back to editing"),
		button(page, "Create PDF"),
	];
	await openEditor(page, url);
	for (const target of [
		...(await fields(page).all()),
		sectionCard(fields(page).first()),
		button(page, "Save"),
		button(page, "Review"),
	]) {
		const hasBorder = await target.evaluate((el) => {
			const css = getComputedStyle(el);
			return (
				parseFloat(css.borderTopWidth) >= 1 &&
				css.borderTopStyle !== "none" &&
				css.borderTopColor !== "rgba(0, 0, 0, 0)"
			);
		});
		expect
			.soft(hasBorder, `${target} keeps a border in forced colors`)
			.toBe(true);
	}
	await page.keyboard.press("Tab");
	expect
		.soft(
			await fields(page)
				.nth(1)
				.evaluate((el) => {
					const css = getComputedStyle(el);
					return (
						css.outlineStyle === "solid" &&
						parseFloat(css.outlineWidth) >= 3 &&
						css.outlineColor !== css.backgroundColor
					);
				}),
			"Forced-colors keyboard focus",
		)
		.toBe(true);
	await openReview(page);
	for (const control of forced) {
		expect
			.soft(
				await control.evaluate((el) =>
					parseFloat(getComputedStyle(el).borderTopWidth),
				),
				`${control} forced-colors border`,
			)
			.toBeGreaterThanOrEqual(1);
	}
});

test("TM-05 AC1 VD-4/5/6/11: reflow at 320 effective CSS px and WCAG text spacing", async ({
	page,
	origin,
	request,
}) => {
	const url = await seed(request, origin);
	for (const width of [599, 600, 1023, 1024, 320]) {
		await page.setViewportSize({ width, height: 1000 });
		await page.goto(origin);
		await expect(button(page, "New appointment")).toBeVisible();
		const expectedGutter = width < 600 ? 16 : width < 1024 ? 24 : 32;
		const content = page.locator("main");
		const rect = await bounds(content);
		expect.soft(rect.x).toBeGreaterThanOrEqual(expectedGutter - 1);
		near(
			rect.width,
			Math.min(width - 2 * expectedGutter, 680),
			2,
			`Fluid start width at ${width}px`,
		);
		await noClipping(page);
	}
	// 320 CSS px is also the layout viewport of a 1280px browser at 400% page zoom.
	for (const screen of ["start", "editor", "review", "not-found"]) {
		await page.goto(
			screen === "start"
				? origin
				: screen === "not-found"
					? `${origin}/appointments/00000000-0000-4000-8000-000000000000`
					: url,
		);
		if (screen === "editor" || screen === "review")
			await expect(fields(page)).toHaveCount(6);
		if (screen === "review") await openReview(page);
		if (screen === "not-found")
			await expect(page.getByRole("alert")).toHaveText("Appointment not found");
		await noClipping(page);
		await page.evaluate(() => {
			const sheet = new CSSStyleSheet();
			sheet.replaceSync(`
				* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
				p { margin-bottom: 2em !important; }
			`);
			document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		});
		await noClipping(page);
		await expect
			.soft(page.getByText(/Golden Web|Count:/))
			.toHaveCount(0, { timeout: 500 });
	}
});

async function hold(page: Page, url: string, method: string) {
	const pending = Promise.withResolvers<Route>();
	const release = Promise.withResolvers<void>();
	await page.route(url, async (route) => {
		if (route.request().method() !== method) return route.fallback();
		pending.resolve(route);
		await release.promise;
	});
	return { route: pending.promise, release: () => release.resolve() };
}

test("TM-05 AC1 VD-19/27/39/57: saving keeps its label and tallies progress beside the button", async ({
	page,
	origin,
	request,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	const url = await seed(request, origin);
	await openEditor(page, url);
	await fields(page).first().fill("A changed concern.");
	const dirty = status(page, "Unsaved changes");
	await expect(dirty).toBeVisible();
	await styles(dirty, {
		color: ink,
		"background-color": tint,
		"border-radius": "999px",
		"font-size": "16px",
		"font-weight": "700",
		padding: "2px 12px",
	});
	const save = button(page, "Save");
	const before = await bounds(save);
	const pending = await hold(page, "**/api/appointments/*", "PUT");
	try {
		await save.click();
		const route = await pending.route;
		const progress = status(page, /^Saving(?:\.\.\.|…)$/);
		await expect(progress).toBeVisible();
		await expect(save).toHaveAccessibleName("Save");
		const during = await bounds(save);
		near(during.width, before.width, 1, "Save width while busy");
		near(during.height, before.height, 1, "Save height while busy");
		near(during.x, before.x, 1, "Save x while busy");
		near(
			(await bounds(progress)).y + (await bounds(progress)).height / 2,
			during.y + during.height / 2,
			8,
			"Progress beside Save",
		);
		await styles(save, { "transition-duration": "0s" });
		await icon(progress, 18);
		await styles(progress.locator("svg"), { "animation-name": "none" });
		await route.continue();
	} finally {
		pending.release();
	}
	await expect(status(page, /^Saved/)).toBeVisible();
});

for (const code of [409, 422, 500]) {
	test(`TM-05 AC1/7 VD-19/25/26/53/54/56: Review keeps export label and distinct HTTP ${code} state`, async ({
		page,
		origin,
		request,
	}) => {
		await openEditor(page, await seed(request, origin));
		await openReview(page);
		const create = button(page, "Create PDF");
		// Measure from the same viewport position that Playwright will click from.
		await create.scrollIntoViewIfNeeded();
		const before = await bounds(create);
		const server = await hold(page, "**/api/appointments/*/pdf", "POST");
		const message =
			code === 409
				? "This review is out of date. Review the latest version before creating the PDF."
				: "My main concern today: does not fit.";
		try {
			await create.click();
			const route = await server.route;
			await expect(create).toHaveAccessibleName("Create PDF");
			const busy = status(page, /^Creating PDF(?:\.\.\.|…)$/);
			await expect.soft(busy).toBeVisible({ timeout: 1000 });
			const during = await bounds(create);
			near(during.width, before.width, 1, "Create PDF width while busy");
			near(during.y, before.y, 1, "Create PDF position while busy");
			if (await busy.count()) {
				near(
					(await bounds(busy)).y,
					during.y,
					20,
					"Progress beside Create PDF",
				);
				await icon(busy, 18);
			}
			await route.fulfill({ status: code, json: { error: message } });
		} finally {
			server.release();
		}
		if (code === 422) {
			await expect(page.getByText(message, { exact: true })).toBeVisible();
			await banner(
				findBanner(status(page, "Does not fit")),
				warningBg,
				warning,
			);
			await expect(button(page, "Review again")).toHaveCount(0);
		} else if (code === 409) {
			await expect(button(page, "Review again")).toBeVisible();
			const alert = page.getByRole("alert").filter({ hasText: message });
			await expect(alert).toBeVisible();
			await banner(findBanner(alert), tint, ink);
			await expect(status(page, "Does not fit")).toHaveCount(0);
		} else {
			const alert = page.getByRole("alert").filter({
				hasText:
					"The PDF could not be created. Your notes are saved and unchanged. Try again.",
			});
			await expect(alert).toBeVisible();
			await banner(findBanner(alert), errorBg, danger);
		}
	});
}

test("TM-05 AC1/7 VD-15/25/26/35: list skeletons, empty card and retryable load failure", async ({
	page,
	origin,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	const pending = await hold(page, `**${api}`, "GET");
	try {
		await page.goto(origin);
		const route = await pending.route;
		const loading = status(page, "Loading appointments...");
		await expect(loading).toBeAttached();
		expect
			.soft(
				await loading.evaluate((el) => {
					const css = getComputedStyle(el);
					return (
						css.clipPath !== "none" ||
						css.clip !== "auto" ||
						el.getBoundingClientRect().width <= 1
					);
				}),
				"Loading text visually hidden but still a status",
			)
			.toBe(true);
		const skeletons = await page
			.getByRole("region", { name: "Saved appointments" })
			.evaluate((el) =>
				[...el.querySelectorAll("*")]
					.filter(
						(child) =>
							getComputedStyle(child).backgroundColor === "rgb(236, 232, 224)",
					)
					.map((child) => ({
						height: child.getBoundingClientRect().height,
						animation: getComputedStyle(child).animationName,
					})),
			);
		expect
			.soft(skeletons)
			.toEqual(
				Array.from({ length: 3 }, () => ({ height: 72, animation: "none" })),
			);
		await route.fulfill({ status: 503, json: {} });
	} finally {
		pending.release();
	}
	await expect(button(page, "Try again")).toBeVisible();
	const alert = page
		.getByRole("alert")
		.filter({ hasText: "The list could not be loaded." });
	if (await findBanner(alert).count())
		await banner(findBanner(alert), errorBg, danger);
	else
		expect
			.soft(
				await findBanner(alert).count(),
				"Load failure banner includes an icon",
			)
			.toBe(1);
	await page.unroute(`**${api}`);
	await button(page, "Try again").click();
	const empty = status(page, "No saved appointments yet.");
	await expect(empty).toBeVisible();
	const emptyCard = findBanner(empty);
	await expect(emptyCard).toBeVisible({ timeout: 1000 });
	await styles(emptyCard, {
		border: `2px dashed ${fieldBorder}`,
		color: muted,
	});
	await icon(emptyCard, 40);
});

test("TM-05 AC1 VD-38: required, unprintable and line-fit messages style the affected section without replacing its text", async ({
	page,
	origin,
	request,
}) => {
	await openEditor(page, await seed(request, origin));
	const first = fields(page).first();
	const other = fields(page).nth(1);
	await first.fill("");
	await expect(first).toHaveAccessibleDescription(
		/My main concern today is required\./,
	);
	await styles(sectionCard(first), {
		"border-left-color": danger,
		"border-left-width": "4px",
	});
	await first.fill(sections[0]);
	for (const [text, issue] of [
		["Example 🙂", /cannot be printed/i],
		[Array.from({ length: 12 }, () => "Example line").join("\n"), /lines/i],
	] as const) {
		await other.fill(text);
		await expect(other).toHaveAccessibleDescription(issue);
		await expect(other).toHaveValue(text);
		await styles(sectionCard(other), {
			"border-left-color": warning,
			"border-left-width": "4px",
		});
		const message = sectionCard(other).getByText(issue).first();
		await expect(
			containing(message, ".//*[local-name()='svg']")
				.or(message.filter({ has: page.locator("svg") }))
				.first(),
		).toBeVisible({ timeout: 1200 });
	}
});

test("TM-05 AC1/7/8 VD-22/26/38/39: field grows, over-cap text saves, only a real failure is Not saved", async ({
	page,
	origin,
	request,
}) => {
	const url = await seed(request, origin);
	await openEditor(page, url);
	const field = fields(page).first();
	const before = await bounds(field);
	await field.fill(Array.from({ length: 9 }, () => "Example line").join("\n"));
	expect.soft((await bounds(field)).height).toBeGreaterThan(before.height);
	await field.fill(Array.from({ length: 22 }, () => "Example line").join("\n"));
	expect
		.soft(
			await field.evaluate((el) => ({
				scrolls: el.scrollHeight > el.clientHeight,
				lines:
					(el.clientHeight - 32) / parseFloat(getComputedStyle(el).lineHeight),
			})),
		)
		.toEqual({ scrolls: true, lines: expect.closeTo(16, 0) });
	const over = "a".repeat(caps[0] + 1);
	await field.fill(over);
	await expect(
		sectionCard(field).getByText(/Over by 1 character\b/i),
	).toBeVisible();
	await expect(field).toHaveAccessibleDescription(/Over by 1 character\b/i);
	await styles(sectionCard(field), {
		"border-left-color": warning,
		"border-left-width": "4px",
	});
	await expect(page.getByText(/not saved/i)).toHaveCount(0);
	await button(page, "Save").click();
	await expect(status(page, /^Saved/)).toBeVisible();
	await expect(page.getByText(/not saved/i)).toHaveCount(0);
	const reopened = await request.get(
		url.replace("/appointments/", "/api/appointments/"),
	);
	expect((await reopened.json()).sections[0]).toBe(over);
	await page.route("**/api/appointments/*", (route) =>
		route.request().method() === "PUT"
			? route.fulfill({ status: 503, json: {} })
			: route.fallback(),
	);
	await field.fill("Text remains after a failed save.");
	await button(page, "Save").click();
	const alert = page.getByRole("alert").filter({
		hasText: "Not saved. Your text is still on this screen. Try again.",
	});
	await expect(alert).toBeVisible();
	await expect(field).toHaveValue("Text remains after a failed save.");
	await banner(findBanner(alert), errorBg, danger);
});
