import { expect } from "@playwright/test";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

export const titles = [
	"My main concern today",
	"What's happening and since when",
	"What I've already tried",
	"Current medications",
	"Questions I want to ask",
	"What I'd like to leave with",
];
export const caps = [320, 320, 200, 160, 280, 160];
export const budgets = [6, 6, 5, 4, 6, 4];

type GlyphRow = { text: string; y: number; font: string };
const pt = (mm: number) => (mm * 72) / 25.4;
const margin = pt(15);
const epsilon = 0.25;

export async function expectOnePage(bytes: Buffer, saved: string[]) {
	const task = getDocument({
		data: new Uint8Array(bytes),
		fontExtraProperties: true,
	});
	try {
		const pdf = await task.promise;
		expect(pdf.numPages).toBe(1);
		const page = await pdf.getPage(1);
		const [left, bottom, right, top] = page.view;
		expect(Math.abs(right - left - pt(210))).toBeLessThanOrEqual(pt(1));
		expect(Math.abs(top - bottom - pt(297))).toBeLessThanOrEqual(pt(1));

		const { fnArray, argsArray } = await page.getOperatorList();
		const rows: GlyphRow[] = [];
		let y = Number.NaN;
		let font = "";
		// The frozen PDFKit renderer emits a text matrix for each positioned run.
		// Read Unicode from painted glyphs, not PDF.js's inferred word spacing.
		for (const [index, op] of fnArray.entries()) {
			if (op === OPS.setTextMatrix) {
				y = argsArray[index][0][5];
			} else if (op === OPS.setFont) {
				font = argsArray[index][0];
			} else if (op === OPS.showText) {
				const glyphs: (number | { unicode: string })[] = argsArray[index][0];
				const text = glyphs
					.filter((glyph) => typeof glyph !== "number")
					.map(({ unicode }) => unicode)
					.join("");
				expect(Number.isFinite(y)).toBe(true);
				const last = rows.at(-1);
				if (last && last.font === font && Math.abs(last.y - y) < epsilon) {
					last.text += text;
				} else {
					rows.push({ text, y, font });
				}
			}
		}

		const { items, styles } = await page.getTextContent({
			disableNormalization: true,
		});
		const regular = new Set<string>();
		const bold = new Set<string>();
		for (const id of new Set(rows.map((row) => row.font))) {
			const embedded: {
				name: string;
				data?: Uint8Array;
				missingFile?: boolean;
			} = await new Promise((resolve) => page.commonObjs.get(id, resolve));
			expect(embedded.missingFile).not.toBe(true);
			expect(embedded.data?.byteLength).toBeGreaterThan(0);
			expect(embedded.name).toMatch(/^(?:[A-Z]{6}\+)?NotoSans-(Regular|Bold)$/);
			(embedded.name.endsWith("-Bold") ? bold : regular).add(id);
		}
		expect(regular.size).toBe(1);
		expect(bold.size).toBe(1);
		for (const item of items) {
			if (!("str" in item) || !item.str) continue;
			const [a, b, c, d, x, baseline] = item.transform;
			const { ascent, descent } = styles[item.fontName];
			expect(x).toBeGreaterThanOrEqual(left + margin - epsilon);
			expect(x + item.width).toBeLessThanOrEqual(right - margin + epsilon);
			expect(baseline + item.height * descent).toBeGreaterThanOrEqual(
				bottom + margin - epsilon,
			);
			expect(baseline + item.height * ascent).toBeLessThanOrEqual(
				top - margin + epsilon,
			);
			if (regular.has(item.fontName)) {
				expect(Math.hypot(a, b)).toBeCloseTo(10, 2);
				expect(Math.hypot(c, d)).toBeCloseTo(10, 2);
			}
		}

		let next = 0;
		expect(rows[next++]?.text).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
		for (const [index, source] of saved.entries()) {
			if (!source.trim()) continue;
			const heading = rows[next++];
			expect(heading?.text).toBe(titles[index]);
			expect(bold.has(heading.font), titles[index]).toBe(true);
			let previous: GlyphRow | undefined;
			let lineSteps = 1;
			let visualLines = 0;
			// Derive wrap boundaries from painted rows. Consume an authored LF
			// only after its entire source line has matched. A blank authored
			// line must leave a vacant 13 pt baseline between painted rows.
			for (const authored of source.split("\n")) {
				if (!authored) {
					lineSteps++;
					visualLines++;
					continue;
				}
				let remaining = authored;
				while (remaining) {
					const row = rows[next++];
					expect(row?.text, `${titles[index]}: painted body row`).toBeTruthy();
					expect(regular.has(row.font), titles[index]).toBe(true);
					expect(remaining.startsWith(row.text), titles[index]).toBe(true);
					if (previous) {
						expect(
							Math.abs(Math.abs(row.y - previous.y) - 13 * lineSteps),
						).toBeLessThan(epsilon);
					}
					remaining = remaining.slice(row.text.length);
					previous = row;
					lineSteps = 1;
					visualLines++;
				}
			}
			expect(visualLines, titles[index]).toBeLessThanOrEqual(budgets[index]);
		}
		expect(rows.slice(next).map(({ text }) => text)).toEqual([
			"Patient's own notes. Not medical advice.",
		]);
	} finally {
		await task.destroy();
	}
}
