import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { create } from "fontkit";
import PDFDocument from "pdfkit";
import { caps, titles } from "./draft.js";

const pt = (mm: number) => (mm * 72) / 25.4;
const page: [number, number] = [pt(210), pt(297)];
const margin = pt(15);
const width = page[0] - 2 * margin;
const size = 10;
const leading = 13;
const footerY =
	margin + Math.floor((page[1] - 2 * margin - 14) / leading) * leading;
const budgets = [6, 6, 5, 4, 6, 4];
const footer = "Patient's own notes. Not medical advice.";
const featureMap = {
	liga: false,
	clig: false,
	dlig: false,
	hlig: false,
	rlig: false,
	calt: false,
};
const textOptions: PDFKit.Mixins.TextOptions = {
	lineBreak: false,
	// @ts-expect-error PDFKit supports a feature map; its types only list the array form.
	features: featureMap,
};
const londonDate = new Intl.DateTimeFormat("en-GB", {
	timeZone: "Europe/London",
	day: "numeric",
	month: "short",
	year: "numeric",
});

function checkedFile(dir: string, name: string, hash: string) {
	const bytes = readFileSync(join(dir, name));
	if (createHash("sha256").update(bytes).digest("hex") !== hash) {
		throw new Error(`PDF asset failed integrity check: ${name}`);
	}
	return bytes;
}

// U+03BC is the Greek letter that pasted text often uses for "micro". U+FFFC and
// U+FFFD stand for missing content, so they stay blocked.
function supported(character: string) {
	return (
		character === "\n" ||
		(/^[ \p{Script=Latin}\p{Punctuation}\p{Symbol}\p{Number}\u00b5\u03bc]$/u.test(
			character,
		) &&
			!/[\p{Mark}\u00ad\ufffc\ufffd]/u.test(character))
	);
}

function singleFont(bytes: Buffer) {
	const font = create(bytes);
	if (!("hasGlyphForCodePoint" in font))
		throw new Error("Expected a single PDF font");
	return font;
}

function wrap(text: string, measure: (text: string) => number) {
	const lines: string[] = [];
	for (const authored of text.split("\n")) {
		const characters = [...authored];
		let start = 0;
		while (start < characters.length) {
			let end = start + 1;
			let space = start;
			while (
				end <= characters.length &&
				measure(characters.slice(start, end).join("")) <= width
			) {
				if (characters[end - 1] === " ") space = end;
				end++;
			}
			const next =
				end > characters.length
					? characters.length
					: space > start
						? space
						: Math.max(start + 1, end - 1);
			lines.push(characters.slice(start, next).join(""));
			start = next;
		}
		if (!characters.length) lines.push("");
	}
	return lines;
}

type Line = { text: string; y: number; heading?: boolean };
type Layout =
	| { fits: false; issues: string[] }
	| { fits: true; issues: []; lines: Line[] };

export function pdfService(fontsDir: string) {
	const regular = checkedFile(
		fontsDir,
		"NotoSans-Regular.ttf",
		"b85c38ecea8a7cfb39c24e395a4007474fa5a4fc864f6ee33309eb4948d232d5",
	);
	const bold = checkedFile(
		fontsDir,
		"NotoSans-Bold.ttf",
		"c976e4b1b99edc88775377fcc21692ca4bfa46b6d6ca6522bfda505b28ff9d6a",
	);
	checkedFile(
		fontsDir,
		"LICENSE",
		"0dab92d0544f7b233403f14b84a663bdbfa746982eda629e7f4f9ffe1b036feb",
	);
	const regularFont = singleFont(regular);
	const boldFont = singleFont(bold);
	const metrics = new PDFDocument({ autoFirstPage: false })
		.font(regular)
		.fontSize(size);
	const measure = (text: string) => metrics.widthOfString(text, textOptions);

	function layout(sections: string[]): Layout {
		const issues: string[] = [];
		const lines: Line[] = [];
		let y = margin + 2 * leading;
		for (const [index, text] of sections.entries()) {
			const title = titles[index];
			if (index === 0 && !text.trim()) issues.push(`${title} is required.`);
			const characters = [...text];
			const bad = characters.findIndex((character) => {
				const point = character.codePointAt(0) ?? 0;
				return (
					!supported(character) ||
					(character !== "\n" &&
						(!regularFont.hasGlyphForCodePoint(point) ||
							!boldFont.hasGlyphForCodePoint(point)))
				);
			});
			if (characters.length > caps[index]) {
				const over = characters.length - caps[index];
				issues.push(
					`${title}: over by ${over} character${over === 1 ? "" : "s"}.`,
				);
			}
			if (bad >= 0)
				issues.push(
					`${title}: character at position ${bad + 1} cannot be printed.`,
				);
			if (!text.trim() || bad >= 0 || characters.length > caps[index]) continue;
			const body = wrap(text, measure);
			if (body.length > budgets[index]) {
				issues.push(
					`${title}: does not fit (${body.length} of ${budgets[index]} lines).`,
				);
				continue;
			}
			lines.push({ text: title, y, heading: true });
			y += leading;
			for (const line of body) {
				lines.push({ text: line, y });
				y += leading;
			}
			y += leading;
		}
		if (y > footerY) issues.push("Shorten your notes to fit one page.");
		return issues.length
			? { fits: false, issues }
			: { fits: true, issues: [], lines };
	}

	async function render(lines: Line[], instant: Date) {
		const doc = new PDFDocument({
			size: page,
			margin,
			bufferPages: true,
			tagged: true,
			lang: "en-GB",
			pdfVersion: "1.7",
			info: { Title: "Appointment notes", CreationDate: instant },
		});
		const structure = doc.struct("Document");
		doc.addStructure(structure);
		const contents = [
			{ text: londonDate.format(instant), y: margin },
			...lines,
			{ text: footer, y: footerY },
		];
		for (const { text, y, heading } of contents) {
			if (!text) continue;
			doc
				.font(heading ? bold : regular)
				.fontSize(size)
				.text(text, margin, y, {
					...textOptions,
					structParent: structure,
					structType: heading ? "H1" : "P",
				});
		}
		const onePage = doc.bufferedPageRange().count === 1;
		const result = new Promise<Buffer>((resolve, reject) => {
			const chunks: Buffer[] = [];
			doc.on("data", (chunk: Buffer) => chunks.push(chunk));
			doc.once("error", reject);
			doc.once("end", () => resolve(Buffer.concat(chunks)));
		});
		doc.end();
		const bytes = await result;
		if (!onePage)
			throw new Error("PDF layout did not produce exactly one page");
		return bytes;
	}

	return { layout, render };
}
