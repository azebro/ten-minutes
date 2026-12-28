import { expect } from "@playwright/test";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

export const concern = "My main concern today";
const footer = "Patient's own notes. Not medical advice.";
const points = (mm: number) => (mm * 72) / 25.4;

function londonDate(instant: Date) {
	const fields = new Intl.DateTimeFormat("en-GB", {
		timeZone: "Europe/London",
		day: "numeric",
		month: "short",
		year: "numeric",
	}).formatToParts(instant);
	return ["day", "month", "year"]
		.map((kind) => fields.find((field) => field.type === kind)?.value)
		.join(" ");
}

export async function inspectPdf(
	bytes: Buffer,
	saved: string,
	started: Date,
	finished: Date,
	requiresWrap = false,
) {
	expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
	const task = getDocument({
		data: new Uint8Array(bytes),
		fontExtraProperties: true,
		useSystemFonts: false,
	});
	try {
		const document = await task.promise;
		expect(document.numPages).toBe(1);
		const page = await document.getPage(1);
		const [left, bottom, right, top] = page.view;
		expect(Math.abs(right - left - points(210))).toBeLessThanOrEqual(points(1));
		expect(Math.abs(top - bottom - points(297))).toBeLessThanOrEqual(points(1));

		const { items, styles } = await page.getTextContent({
			disableNormalization: true,
		});
		const text = items.filter((item) => "str" in item && item.str.length);
		for (const item of text) {
			if (!("str" in item)) continue;
			const [, , c, d, x, y] = item.transform;
			const { ascent, descent } = styles[item.fontName];
			const size = Math.hypot(c, d);
			const margin = points(15) - 0.5;
			expect(x).toBeGreaterThanOrEqual(left + margin);
			expect(x + item.width).toBeLessThanOrEqual(right - margin);
			expect(y + descent * size).toBeGreaterThanOrEqual(bottom + margin);
			expect(y + ascent * size).toBeLessThanOrEqual(top - margin);
		}

		// PDF.js text items can infer or coalesce spaces. Read emitted glyphs,
		// not item.str or a renderer-supplied copy of the note.
		const { fnArray, argsArray } = await page.getOperatorList();
		const lines: { y: number; text: string; font: string; size: number }[] = [];
		let y = Number.NaN;
		let font = "";
		let size = 0;
		for (const [index, op] of fnArray.entries()) {
			const args = argsArray[index];
			if (op === OPS.setTextMatrix) y = args[0][5];
			if (op === OPS.setFont) [font, size] = args;
			if (op !== OPS.showText) continue;
			expect(Number.isFinite(y), "a positioned text-showing operator").toBe(
				true,
			);
			const glyphs: (number | { unicode: string })[] = args[0];
			const fragment = glyphs
				.map((glyph) => (typeof glyph === "number" ? "" : glyph.unicode))
				.join("");
			if (!fragment) continue;
			const last = lines.at(-1);
			if (last?.y === y && last.font === font && last.size === size) {
				last.text += fragment;
			} else {
				lines.push({ y, text: fragment, font, size });
			}
		}

		const [date, heading, ...rest] = lines;
		expect([londonDate(started), londonDate(finished)]).toContain(date?.text);
		expect(heading?.text).toBe(concern);
		expect(rest.pop()?.text).toBe(footer);
		expect(rest.length).toBeGreaterThan(0);
		expect(rest.length).toBeLessThanOrEqual(6);
		for (const id of new Set(lines.map((line) => line.font))) {
			const embedded = page.commonObjs.get(id);
			expect(embedded.name).toMatch(/NotoSans[- ]?(Regular|Bold)/i);
			expect(embedded.missingFile).not.toBe(true);
			expect(
				embedded.data?.byteLength,
				"embedded font program",
			).toBeGreaterThan(0);
		}
		expect(page.commonObjs.get(heading.font).name).toMatch(/Bold/i);

		// Consume whole positioned lines for each authored line. A wrap joins
		// actual glyphs; an empty authored line instead consumes baseline space.
		let index = 0;
		let priorY: number | undefined;
		let gap = 1;
		let wrapped = false;
		for (const authored of saved.split("\n")) {
			if (!authored) {
				gap++;
				continue;
			}
			let actual = "";
			let fragments = 0;
			while (actual.length < authored.length && index < rest.length) {
				const line = rest[index++];
				expect(page.commonObjs.get(line.font).name).toMatch(/Regular/i);
				expect(Math.abs(line.size)).toBeCloseTo(10, 2);
				if (priorY !== undefined) {
					expect(Math.abs(line.y - priorY)).toBeCloseTo(13 * gap, 1);
				}
				priorY = line.y;
				gap = 1;
				actual += line.text;
				fragments++;
			}
			expect(actual).toBe(authored);
			wrapped ||= fragments > 1;
		}
		expect(index, "no additional body or optional-section text").toBe(
			rest.length,
		);
		if (requiresWrap)
			expect(wrapped, "fixture exercises a soft wrap").toBe(true);
	} finally {
		await task.destroy();
	}
}
