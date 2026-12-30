import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../src/server/app.js";

const clientDistDir = fileURLToPath(
	new URL("./fixtures/client/", import.meta.url),
);

describe("Fastify app", () => {
	let app: ReturnType<typeof buildApp>;

	beforeEach(() => {
		const fontsDir = fileURLToPath(
			new URL(
				"../../src/client/public/fonts/noto-sans-2.008/",
				import.meta.url,
			),
		);
		app = buildApp({ clientDistDir, fontsDir });
	});

	afterEach(async () => {
		vi.unstubAllEnvs();
		await app.close();
	});

	it("reports health", async () => {
		const response = await app.inject("/health");
		expect(response.statusCode).toBe(200);
		expect(response.json()).toEqual({ status: "ok" });
	});

	it("returns the non-empty package name and version as JSON", async () => {
		vi.stubEnv("APP_NAME", undefined);
		const { name, version } = JSON.parse(
			await readFile(new URL("../../package.json", import.meta.url), "utf8"),
		);
		const response = await app.inject("/version");

		expect(response.statusCode).toBe(200);
		expect(response.headers["content-type"]).toMatch(/^application\/json\b/);
		expect(response.json()).toEqual({ name, version });
		expect(name).toMatch(/\S/);
		expect(version).toMatch(/\S/);
	});

	it("returns APP_NAME without changing the package version", async () => {
		vi.stubEnv("APP_NAME", "sample-generated-product");
		const { version } = JSON.parse(
			await readFile(new URL("../../package.json", import.meta.url), "utf8"),
		);
		const response = await app.inject("/version");

		expect(response.statusCode).toBe(200);
		expect(response.json()).toEqual({
			name: "sample-generated-product",
			version,
		});
	});

	it("serves the client index at the root", async () => {
		const response = await app.inject("/");
		expect(response.statusCode).toBe(200);
		expect(response.headers["content-type"]).toMatch(/^text\/html/);
		expect(response.body).toContain("Fixture client");
	});

	it("serves an existing static asset", async () => {
		const response = await app.inject("/sample.txt");
		expect(response.statusCode).toBe(200);
		expect(response.body.trim()).toBe("Fixture asset");
	});

	it("serves the SPA for a GET deep link with a query", async () => {
		const response = await app.inject("/some/route?next=page.html");
		expect(response.statusCode).toBe(200);
		expect(response.headers["content-type"]).toMatch(/^text\/html/);
		expect(response.body).toContain("Fixture client");
	});

	it("serves the SPA headers without a body for a HEAD deep link", async () => {
		const response = await app.inject({ method: "HEAD", url: "/some/route" });
		expect(response.statusCode).toBe(200);
		expect(response.headers["content-type"]).toMatch(/^text\/html/);
		expect(response.body).toBe("");
	});

	it.each([
		"/api/x",
		"/api",
		"/%61pi/x",
		"/missing.js?cache=off",
		"/missing%2Ejs",
	])("returns a 404 for %s", async (url) => {
		const response = await app.inject(url);
		expect(response.statusCode).toBe(404);
		expect(response.body).not.toContain("Fixture client");
	});

	it("does not serve the SPA for a POST deep link", async () => {
		const response = await app.inject({ method: "POST", url: "/some/route" });
		expect(response.statusCode).toBe(404);
	});

	const origin = "http://localhost";
	const headers = { host: "localhost", origin };
	const sections = (text: string) => [text, "", "", "", "", ""];

	async function createDraft() {
		const response = await app.inject({
			method: "POST",
			url: "/api/appointments",
			headers,
			payload: {},
		});
		expect(response.statusCode).toBe(201);
		return `/api/appointments/${response.json().id}`;
	}

	it("lists only appointment metadata, newest first even for the same creation time", async () => {
		const url = "/api/appointments";
		const empty = await app.inject(url);
		expect(empty.statusCode).toBe(200);
		expect(empty.json()).toEqual([]);

		vi.useFakeTimers({ toFake: ["Date"] });
		try {
			const createdAt = "2026-12-10T12:00:00.000Z";
			vi.setSystemTime(new Date(createdAt));
			const older = await createDraft();
			const newer = await createDraft();
			await app.inject({
				method: "PUT",
				url: older,
				headers,
				payload: { sections: sections("Private note"), clientSeq: 1 },
			});
			const listed = await app.inject(url);
			expect(listed.headers["cache-control"]).toBe("no-store");
			expect(listed.json()).toEqual(
				[newer, older].map((draft) => ({
					id: draft.split("/").at(-1),
					createdAt,
				})),
			);
		} finally {
			vi.useRealTimers();
		}
	});

	it("starts copies at revision zero and keeps succeeding past ten creations", async () => {
		const url = await createDraft();
		const values = [
			"  Caf\u00e9\nA  ",
			"unsupported \u0000 text",
			"",
			"4",
			"5",
			"6",
		];
		expect(
			(
				await app.inject({
					method: "PUT",
					url,
					headers,
					payload: { sections: values, clientSeq: 1 },
				})
			).statusCode,
		).toBe(200);
		const copy = (source: string, requestHeaders = headers) =>
			app.inject({
				method: "POST",
				url: `${source}/copy`,
				headers: requestHeaders,
				payload: {},
			});
		expect((await copy("/api/appointments/missing")).statusCode).toBe(404);
		expect(
			(await copy(url, { ...headers, origin: "http://other.test" })).statusCode,
		).toBe(403);
		for (let slot = 2; slot <= 9; slot++) await createDraft();
		const copied = await copy(url);
		expect(copied.statusCode).toBe(201);
		expect(copied.json()).toMatchObject({ revision: 0, sections: values });
		const { id } = copied.json();
		expect(url).not.toBe(`/api/appointments/${id}`);
		expect((await app.inject(`/api/appointments/${id}`)).json()).toEqual(
			copied.json(),
		);
		// TM-07 (a): the eleventh creation in one window is a copy, and it succeeds.
		expect((await copy(url)).statusCode).toBe(201);
	});

	it("commits whole revisions, retains unsupported text, and rejects stale exports", async () => {
		const url = await createDraft();
		const save = (text: string, clientSeq: number) =>
			app.inject({
				method: "PUT",
				url,
				headers,
				payload: { sections: sections(text), clientSeq },
			});
		const first = await save("  Caf\u00e9\nA  ", 1);
		expect(first.json()).toMatchObject({
			revision: 1,
			clientSeq: 1,
			fit: { fits: true },
		});
		const second = await save("Keep\u0000everything", 2);
		expect(second.json()).toMatchObject({
			revision: 2,
			clientSeq: 2,
			fit: { fits: false },
		});
		expect((await save("\u00e9".repeat(4097), 3)).statusCode).toBe(400);
		expect((await app.inject(url)).json()).toMatchObject({
			revision: 2,
			sections: sections("Keep\u0000everything"),
		});
		for (const [revision, status] of [
			[1, 409],
			[2, 422],
		]) {
			const response = await app.inject({
				method: "POST",
				url: `${url}/pdf`,
				headers,
				payload: { revision },
			});
			expect(response.statusCode).toBe(status);
			expect(response.headers["cache-control"]).toBe("no-store");
			expect(response.body).not.toContain("%PDF-");
		}
	});

	it("permits only same-origin JSON mutations and every creation under the cap", async () => {
		const url = "/api/appointments";
		expect(
			(
				await app.inject({
					method: "POST",
					url,
					headers: { ...headers, origin: "http://other.test" },
					payload: {},
				})
			).statusCode,
		).toBe(403);
		expect(
			(
				await app.inject({
					method: "POST",
					url,
					headers: { ...headers, "content-type": "text/plain" },
					payload: "{}",
				})
			).statusCode,
		).toBe(415);
		for (let index = 0; index < 10; index++) await createDraft();
		// TM-07 (a): the eleventh creation in one window now succeeds.
		expect(
			(await app.inject({ method: "POST", url, headers, payload: {} }))
				.statusCode,
		).toBe(201);
	});

	it.each([
		"http://notes.example",
		"https://notes.example",
		"http://notes.example:8080",
		"https://notes.example:8443",
	])("accepts every JSON write from its own address %s", async (address) => {
		const own = { host: new URL(address).host, origin: address };
		const write = (
			method: "POST" | "PUT" | "DELETE",
			url: string,
			payload: object = {},
		) => app.inject({ method, url, headers: own, payload });
		const list = "/api/appointments";
		const created = await write("POST", list);
		expect(created.statusCode).toBe(201);
		const url = `${list}/${created.json().id}`;
		const edit = { sections: sections("Patient note."), clientSeq: 1 };
		expect((await write("PUT", url, edit)).statusCode).toBe(200);
		expect((await write("POST", "/api/fit", edit)).statusCode).toBe(200);
		const pdf = await write("POST", `${url}/pdf`, { revision: 1 });
		expect(pdf.statusCode).toBe(200);
		expect((await write("POST", `${url}/copy`)).statusCode).toBe(201);
		expect((await write("DELETE", url)).statusCode).toBe(204);

		const untyped = await app.inject({
			method: "POST",
			url: list,
			headers: own,
		});
		expect(untyped.statusCode).toBe(415);
		const text = { ...own, "content-type": "text/plain" };
		expect(
			(
				await app.inject({
					method: "POST",
					url: list,
					headers: text,
					payload: "{}",
				})
			).statusCode,
		).toBe(415);
	});

	it.each([
		["missing", undefined],
		["null", "null"],
		["another host", "https://other.example"],
		["a longer host", "https://notes.example.other.example"],
		["another port", "https://notes.example:8443"],
		["another scheme", "ftp://notes.example"],
	])(
		"refuses a write when the origin is %s, whatever the forwarded headers say",
		async (_case, sender) => {
			const response = await app.inject({
				method: "POST",
				url: "/api/appointments",
				headers: {
					host: "notes.example",
					"x-forwarded-host": "other.example",
					"x-forwarded-proto": "https",
					...(sender === undefined ? {} : { origin: sender }),
				},
				payload: {},
			});
			expect(response.statusCode).toBe(403);
			expect(response.json()).toEqual({
				error: "Use the app from its own origin.",
			});
		},
	);

	it("deletes only the confirmed draft, with no delete quota", async () => {
		const drafts: string[] = [];
		for (let slot = 0; slot < 4; slot++) drafts.push(await createDraft());
		const remove = (url: string, requestHeaders = headers) =>
			app.inject({
				method: "DELETE",
				url,
				headers: requestHeaders,
				payload: {},
			});
		expect((await remove("/api/appointments/missing")).statusCode).toBe(404);
		expect(
			(
				await remove(drafts[0], {
					...headers,
					origin: "http://other.test",
				})
			).statusCode,
		).toBe(403);
		expect(
			(
				await app.inject({
					method: "DELETE",
					url: drafts[0],
					headers: { ...headers, "content-type": "text/plain" },
					payload: "{}",
				})
			).statusCode,
		).toBe(415);
		// TM-07 (b, d): every confirmed delete succeeds, and the fourth is no
		// longer refused with a 429 limit.
		for (const url of drafts) {
			expect((await remove(url)).statusCode).toBe(204);
			expect((await app.inject(url)).statusCode).toBe(404);
			expect((await remove(url)).statusCode).toBe(404);
		}
		const listed = await app.inject("/api/appointments");
		expect(listed.json()).toEqual([]);
	});

	it("refuses creation and copying at the 200-active cap but never refuses a delete for a limit", async () => {
		const fontsDir = fileURLToPath(
			new URL(
				"../../src/client/public/fonts/noto-sans-2.008/",
				import.meta.url,
			),
		);
		const dir = await mkdtemp(join(tmpdir(), "tm07-cap-"));
		const dbPath = join(dir, "appointments.db");
		const capApp = buildApp({ clientDistDir, fontsDir, dbPath });
		try {
			// Seed the 200 active rows without spending any creation allowance.
			const ids = Array.from({ length: 200 }, () => randomUUID());
			{
				using db = new DatabaseSync(dbPath);
				const insert = db.prepare(
					"INSERT INTO appointments (id, created_at, updated_at) VALUES (?, ?, ?)",
				);
				const timestamp = "2026-12-10T12:00:00.000Z";
				for (const id of ids) insert.run(id, timestamp, timestamp);
			}
			const create = await capApp.inject({
				method: "POST",
				url: "/api/appointments",
				headers,
				payload: {},
			});
			expect(create.statusCode).toBe(429);
			expect(create.json()).toEqual({
				error: "Draft limit reached. Try again later.",
			});
			const copy = await capApp.inject({
				method: "POST",
				url: `/api/appointments/${ids[0]}/copy`,
				headers,
				payload: {},
			});
			expect(copy.statusCode).toBe(429);
			// TM-07 (c): deleting is never refused for a limit at the cap.
			const removed = await capApp.inject({
				method: "DELETE",
				url: `/api/appointments/${ids[0]}`,
				headers,
				payload: {},
			});
			expect(removed.statusCode).toBe(204);
			const replacement = await capApp.inject({
				method: "POST",
				url: "/api/appointments",
				headers,
				payload: {},
			});
			expect(replacement.statusCode).toBe(201);
		} finally {
			await capApp.close();
			await rm(dir, { recursive: true, force: true });
		}
	});

	it("clears deleted note text from the raw database file", async () => {
		const fontsDir = fileURLToPath(
			new URL(
				"../../src/client/public/fonts/noto-sans-2.008/",
				import.meta.url,
			),
		);
		const dir = await mkdtemp(join(tmpdir(), "tm04-secure-delete-"));
		const dbPath = join(dir, "appointments.db");
		const fileApp = buildApp({ clientDistDir, fontsDir, dbPath });
		const marker = `ResidueCheck-9f3c1a-${Date.now()}`;
		try {
			const created = await fileApp.inject({
				method: "POST",
				url: "/api/appointments",
				headers,
				payload: {},
			});
			expect(created.statusCode).toBe(201);
			const url = `/api/appointments/${created.json().id}`;
			const saved = await fileApp.inject({
				method: "PUT",
				url,
				headers,
				payload: { sections: sections(marker), clientSeq: 1 },
			});
			expect(saved.statusCode).toBe(200);
			expect((await readFile(dbPath)).includes(Buffer.from(marker))).toBe(true);
			const deleted = await fileApp.inject({
				method: "DELETE",
				url,
				headers,
				payload: {},
			});
			expect(deleted.statusCode).toBe(204);
		} finally {
			await fileApp.close();
		}
		try {
			expect((await readFile(dbPath)).includes(Buffer.from(marker))).toBe(
				false,
			);
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});

	it("renders only fitting revisions, with no note-derived filename", async () => {
		const url = await createDraft();
		const saved = await app.inject({
			method: "PUT",
			url,
			headers,
			payload: { sections: sections("Patient note."), clientSeq: 4 },
		});
		const response = await app.inject({
			method: "POST",
			url: `${url}/pdf`,
			headers,
			payload: { revision: saved.json().revision },
		});
		expect(response.statusCode).toBe(200);
		expect(response.headers["content-disposition"]).toBe(
			'attachment; filename="appointment-notes.pdf"',
		);
		expect(response.body.startsWith("%PDF-")).toBe(true);
	});

	it("prints symbols, units and fractions, and names the position of a blocked character", async () => {
		const issues = async (text: string) => {
			const response = await app.inject({
				method: "POST",
				url: "/api/fit",
				headers,
				payload: { sections: sections(text), clientSeq: 1 },
			});
			return response.json().fit.issues;
		};
		expect(
			await issues(
				"38.5\u00b0C, 50 \u00b5g or 50 \u03bcg, \u00bd tablet, \u00a320",
			),
		).toEqual([]);
		for (const [text, position] of [
			["A\ufffcB", 2],
			["A\ufffdB", 2],
			["Caf\u00e9 \u03a9", 6],
			["Cafe\u0301", 5],
			["\u{1f642}", 1],
		] as const) {
			expect(await issues(text)).toEqual([
				`My main concern today: character at position ${position} cannot be printed.`,
			]);
		}
	});

	it("stops at once while a browser holds an unused connection open", async () => {
		const { port } = new URL(await app.listen({ host: "127.0.0.1", port: 0 }));
		const accepted = once(app.server, "connection");
		const spare = connect(Number(port), "127.0.0.1");
		const dropped = once(spare, "close");
		await accepted;
		await app.close();
		await dropped;
	});

	it("reports line and glyph issues for the exact unsaved edit sequence", async () => {
		const checkFit = (sections: string[], clientSeq: number) =>
			app.inject({
				method: "POST",
				url: "/api/fit",
				headers,
				payload: { sections, clientSeq },
			});
		expect(
			(
				await checkFit(sections("One\nTwo\nThree\nFour\nFive\nSix\nSeven"), 7)
			).json(),
		).toMatchObject({
			clientSeq: 7,
			fit: {
				fits: false,
				issues: ["My main concern today: does not fit (7 of 6 lines)."],
			},
		});
		expect((await checkFit(sections("A\tB"), 8)).json()).toMatchObject({
			clientSeq: 8,
			fit: {
				fits: false,
				issues: [
					"My main concern today: character at position 2 cannot be printed.",
				],
			},
		});
		expect((await checkFit(["Wrong envelope"], 9)).statusCode).toBe(400);
	});
});
