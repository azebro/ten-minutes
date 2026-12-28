import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page } from "@playwright/test";

export const button = (page: Page | Locator, name: string) =>
	page.getByRole("button", { name, exact: true });

export const bounds = async (locator: Locator) => {
	const rect = await locator.boundingBox();
	expect(rect, `Rendered bounds for ${locator}`).not.toBeNull();
	if (!rect) throw new Error(`No bounds for ${locator}`);
	return rect;
};

export async function styles(
	locator: Locator,
	expected: Record<string, string>,
) {
	// Soft comparisons retain independent diagnostics without waiting for a restyle.
	const actual = await locator.evaluate(
		(el, properties) => {
			const css = getComputedStyle(el);
			return properties.map((property) => css.getPropertyValue(property));
		},
		Object.keys(expected),
		{ timeout: 2000 },
	);
	for (const [index, [property, value]] of Object.entries(expected).entries()) {
		expect.soft(actual[index], `${locator}: ${property}`).toBe(value);
	}
}

export const teal = "rgb(14, 107, 102)";
export const tint = "rgb(227, 241, 239)";
export const ink = "rgb(31, 42, 46)";
export const muted = "rgb(85, 96, 106)";
export const white = "rgb(255, 255, 255)";
export const pageColor = "rgb(247, 245, 240)";
export const subtle = "rgb(226, 222, 214)";
export const fieldBorder = "rgb(122, 130, 136)";
export const focusColor = "rgb(43, 89, 195)";
export const danger = "rgb(179, 38, 30)";
export const success = "rgb(30, 107, 58)";
export const warning = "rgb(138, 75, 0)";
export const errorBg = "rgb(251, 234, 232)";
export const successBg = "rgb(230, 242, 234)";
export const warningBg = "rgb(251, 240, 220)";

export const cardShadow =
	"rgba(31, 42, 46, 0.06) 0px 1px 2px 0px, rgba(31, 42, 46, 0.06) 0px 4px 16px 0px";
export const paperShadow =
	"rgba(31, 42, 46, 0.08) 0px 2px 4px 0px, rgba(31, 42, 46, 0.1) 0px 12px 32px 0px";

export async function card(locator: Locator, padding: string) {
	await styles(locator, {
		"background-color": white,
		border: `1px solid ${subtle}`,
		"border-radius": "16px",
		"box-shadow": cardShadow,
		padding,
	});
}

export async function variant(
	locator: Locator,
	kind: "primary" | "secondary" | "tertiary" | "danger",
) {
	const rect = await bounds(locator);
	expect
		.soft(rect.height, `${locator}: target height`)
		.toBeGreaterThanOrEqual(44);
	expect
		.soft(rect.width, `${locator}: target width`)
		.toBeGreaterThanOrEqual(44);
	await styles(locator, {
		"border-radius": "10px",
		"font-size": "18px",
		"font-weight": "700",
		padding: "12px 24px",
		color: kind === "primary" || kind === "danger" ? white : teal,
		"background-color": {
			primary: teal,
			secondary: white,
			tertiary: "rgba(0, 0, 0, 0)",
			danger,
		}[kind],
		...(kind === "secondary" ? { border: `2px solid ${teal}` } : {}),
	});
}

export async function icon(locator: Locator, size: number) {
	const svg = locator.locator("svg");
	await expect(svg).toHaveCount(1, { timeout: 2000 });
	await iconShape(svg);
	const rect = await bounds(svg);
	expect.soft(rect.width, `${svg}: icon width`).toBeCloseTo(size, 0);
	expect.soft(rect.height, `${svg}: icon height`).toBeCloseTo(size, 0);
}

async function iconShape(svg: Locator) {
	expect.soft(await svg.getAttribute("viewBox")).toBe("0 0 24 24");
	expect.soft(await svg.getAttribute("aria-hidden")).toBe("true");
	await styles(svg, {
		"stroke-width": "2px",
		"stroke-linecap": "round",
		"stroke-linejoin": "round",
	});
	const usesCurrentColor = await svg.evaluate((el) => {
		const css = getComputedStyle(el);
		return css.stroke === css.color;
	});
	expect.soft(usesCurrentColor, "Icon stroke follows currentColor").toBe(true);
}

export async function banner(
	locator: Locator,
	background: string,
	color: string,
) {
	await expect(locator, "Status text and icon share a banner").toBeVisible({
		timeout: 1500,
	});
	await styles(locator, {
		"background-color": background,
		color,
		"border-radius": "10px",
		padding: "16px",
	});
	await icon(locator, 20);
}

// Compare the spec's landmarks, not pixels of sample text/dates or TM-06 geometry.
export async function mockup(
	page: Page,
	name: "start" | "editor-wide" | "editor-mobile" | "review",
	testInfo: {
		attach: (
			name: string,
			options: { body: Buffer; contentType: string },
		) => Promise<void>;
	},
) {
	const body = await readFile(
		new URL(`../../docs/ux/mockups/${name}.svg`, import.meta.url),
	);
	await testInfo.attach(`${name} (approved)`, {
		body,
		contentType: "image/svg+xml",
	});
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	await testInfo.attach(`${name} (rendered)`, {
		body: await page.screenshot({ animations: "disabled" }),
		contentType: "image/png",
	});
	return page.evaluate((source) => {
		const svg = new DOMParser().parseFromString(source, "image/svg+xml");
		return [...svg.querySelectorAll("rect")].map((rect) => ({
			x: Number(rect.getAttribute("x")),
			y: Number(rect.getAttribute("y")),
			w: Number(rect.getAttribute("width")),
			h: Number(rect.getAttribute("height")),
			r: Number(rect.getAttribute("rx")),
			fill: rect.getAttribute("fill")?.toLowerCase(),
			shadow: rect.getAttribute("filter"),
		}));
	}, body.toString());
}

export function near(
	actual: number,
	expected: number,
	tolerance: number,
	label: string,
) {
	expect
		.soft(
			Math.abs(actual - expected),
			`${label}: ${actual}px vs ${expected}px (tolerance ${tolerance}px)`,
		)
		.toBeLessThanOrEqual(tolerance);
}

export async function noClipping(page: Page) {
	const issues = await page.evaluate(() => {
		const issues: string[] = [];
		const width = document.documentElement.clientWidth;
		if (document.documentElement.scrollWidth > width)
			issues.push("document scrolls horizontally");
		for (const element of document.querySelectorAll<HTMLElement>("body *")) {
			if (
				element.closest('aside, [aria-hidden="true"]') ||
				!element.getClientRects().length
			)
				continue;
			const css = getComputedStyle(element);
			if (
				css.visibility !== "visible" ||
				css.clipPath !== "none" ||
				css.clip !== "auto"
			)
				continue;
			const rect = element.getBoundingClientRect();
			if (!rect.width || !rect.height) continue;
			if (rect.left < -1 || rect.right > width + 1)
				issues.push(`${element.tagName} overflows viewport`);
			if (element.matches("textarea, input")) continue; // Long entered values may scroll within the field.
			if (
				(["hidden", "clip"].includes(css.overflowX) &&
					element.scrollWidth > element.clientWidth + 1) ||
				(["hidden", "clip"].includes(css.overflowY) &&
					element.scrollHeight > element.clientHeight + 1)
			)
				issues.push(`${element.tagName} clips content`);
		}
		return issues;
	});
	expect.soft(issues).toEqual([]);
}

export async function contrast(page: Page) {
	const violations = await page.evaluate(() => {
		type RGB = [number, number, number];
		function over(color: string, bg: RGB): RGB {
			const [r, g, b, a = 1] = color.match(/[\d.]+/g)?.map(Number) ?? [];
			if (r === undefined || g === undefined || b === undefined)
				throw new Error(`Unsupported computed color: ${color}`);
			return [
				r * a + bg[0] * (1 - a),
				g * a + bg[1] * (1 - a),
				b * a + bg[2] * (1 - a),
			];
		}
		function background(element: Element | null): RGB {
			if (!element) return [255, 255, 255];
			return over(
				getComputedStyle(element).backgroundColor,
				background(element.parentElement),
			);
		}
		function luminance(rgb: RGB) {
			const [r, g, b] = rgb.map((channel) => {
				const s = channel / 255;
				return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
			});
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		}
		const failures: string[] = [];
		function check(
			element: Element,
			kind: string,
			fg: string,
			bg: RGB,
			minimum: number,
		) {
			const values = [luminance(over(fg, bg)), luminance(bg)];
			const ratio = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
			if (ratio < minimum)
				failures.push(
					`${element.tagName} ${element.textContent?.trim().slice(0, 50)} ${kind}: ${ratio.toFixed(2)} < ${minimum}`,
				);
		}
		for (const element of document.querySelectorAll("body *")) {
			if (
				element.closest("aside, [disabled], [hidden]") ||
				!element.getClientRects().length
			)
				continue;
			const css = getComputedStyle(element);
			if (
				css.visibility !== "visible" ||
				css.clipPath !== "none" ||
				css.clip !== "auto" ||
				css.opacity === "0"
			)
				continue;
			const bg = background(element);
			const surrounding = background(element.parentElement);
			const field = element.matches("input:not([type=hidden]), textarea");
			if (
				field ||
				[...element.childNodes].some(
					(node) =>
						node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
				)
			) {
				check(element, "text", css.color, bg, 4.5);
			}
			if (field) {
				check(element, "field border (inside)", css.borderLeftColor, bg, 3);
				check(
					element,
					"field border (outside)",
					css.borderLeftColor,
					surrounding,
					3,
				);
			}
			if (element.matches("svg") && css.stroke !== "none")
				check(element, "icon", css.stroke, bg, 3);
			if (element.matches(":focus-visible"))
				check(element, "focus ring", css.outlineColor, surrounding, 3);
		}
		return failures;
	});
	expect
		.soft(
			violations,
			"WCAG contrast on rendered text, fields, icons and focused controls",
		)
		.toEqual([]);
}

export async function keyboardFocus(page: Page, controls: Locator[]) {
	const seen = new Set<number>();
	for (let step = 0; step <= controls.length + 3; step++) {
		const focused = page.locator(":focus");
		const id = await page.evaluate(() => document.activeElement?.outerHTML);
		for (const [index, control] of controls.entries()) {
			if (!(await control.and(focused).count()) || seen.has(index)) continue;
			seen.add(index);
			await styles(control, {
				"outline-width": "3px",
				"outline-style": "solid",
				"outline-color": focusColor,
				"outline-offset": "2px",
			});
			expect
				.soft(
					await control.evaluate((el) => {
						const rect = el.getBoundingClientRect();
						const x = Math.min(
							innerWidth - 1,
							Math.max(0, rect.x + rect.width / 2),
						);
						const y = Math.min(
							innerHeight - 1,
							Math.max(0, rect.y + rect.height / 2),
						);
						return el.contains(document.elementFromPoint(x, y));
					}),
					`Keyboard focus is not obscured: ${id?.slice(0, 140)}`,
				)
				.toBe(true);
		}
		if (seen.size === controls.length) break;
		await page.keyboard.press("Tab");
	}
	expect
		.soft(
			[...seen].sort((a, b) => a - b),
			"All scoped controls reached by keyboard",
		)
		.toEqual(controls.map((_, i) => i));
}
