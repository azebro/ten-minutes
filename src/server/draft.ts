export const titles = [
	"My main concern today",
	"What's happening and since when",
	"What I've already tried",
	"Current medications",
	"Questions I want to ask",
	"What I'd like to leave with",
];
export const caps = [320, 320, 200, 160, 280, 160];
export const jsonLimit = 65_536;

export function emptySections() {
	return titles.map(() => "");
}

const encoder = new TextEncoder();
export function byteLength(text: string) {
	return encoder.encode(text).byteLength;
}

export function validSections(value: unknown): value is string[] {
	return (
		Array.isArray(value) &&
		value.length === titles.length &&
		value.every(
			(section) =>
				typeof section === "string" &&
				section.isWellFormed() &&
				byteLength(section) <= 8192,
		)
	);
}

export type Fit = { fits: boolean; issues: string[] };
export type AppointmentSummary = { id: string; createdAt: string };
export type Draft = {
	id: string;
	sections: string[];
	revision: number;
	fit: Fit;
};
