import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../src/server/app.js";

// TM-10 AC (b): the server picks its database at startup - an explicit path
// wins, an existing data directory holds the production database, and a
// missing one (read-only preview) keeps the in-memory default. Tests use a
// temporary directory in place of /data.
const clientDistDir = fileURLToPath(
	new URL("./fixtures/client/", import.meta.url),
);
const fontsDir = fileURLToPath(
	new URL("../../src/client/public/fonts/noto-sans-2.008/", import.meta.url),
);
const dbFile = "ten-minutes.db";
const headers = { host: "localhost", origin: "http://localhost" };

const tempDirs: string[] = [];

function tempDir() {
	const dir = mkdtempSync(join(tmpdir(), "tm10-unit-"));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) rmSync(dir, { recursive: true, force: true });
	}
});

async function saveNote(app: ReturnType<typeof buildApp>) {
	const created = await app.inject({
		method: "POST",
		url: "/api/appointments",
		headers,
		payload: {},
	});
	expect(created.statusCode).toBe(201);
	const { id } = created.json();
	const saved = await app.inject({
		method: "PUT",
		url: `/api/appointments/${id}`,
		headers,
		payload: { sections: ["Stored note", "", "", "", "", ""], clientSeq: 1 },
	});
	expect(saved.statusCode).toBe(200);
	expect(saved.json()).toMatchObject({ revision: 1 });
	return id as string;
}

describe("buildApp database selection", () => {
	it("uses the database file inside an existing data directory", async () => {
		const dir = tempDir();
		const dataDir = join(dir, "data");
		mkdirSync(dataDir);
		const app = buildApp({ clientDistDir, fontsDir, dataDir });
		const id = await saveNote(app);
		await app.close();

		const path = join(dataDir, dbFile);
		expect(existsSync(path)).toBe(true);
		using db = new DatabaseSync(path, { readOnly: true });
		expect(
			db.prepare("SELECT revision, s1 FROM appointments WHERE id = ?").get(id),
		).toEqual({ revision: 1, s1: "Stored note" });
	});

	it("prefers an explicit dbPath over an existing data directory", async () => {
		const dir = tempDir();
		const dataDir = join(dir, "data");
		mkdirSync(dataDir);
		const dbPath = join(dir, "explicit.sqlite");
		const app = buildApp({ clientDistDir, fontsDir, dbPath, dataDir });
		await saveNote(app);
		await app.close();

		expect(existsSync(dbPath)).toBe(true);
		expect(existsSync(join(dataDir, dbFile))).toBe(false);
	});

	it("treats an empty dbPath as unset and uses the data directory", async () => {
		const dir = tempDir();
		const dataDir = join(dir, "data");
		mkdirSync(dataDir);
		const app = buildApp({ clientDistDir, fontsDir, dbPath: "", dataDir });
		await saveNote(app);
		await app.close();

		expect(existsSync(join(dataDir, dbFile))).toBe(true);
	});

	it("keeps memory when the data directory is missing and never creates it", async () => {
		const dir = tempDir();
		const dataDir = join(dir, "missing-data");
		const app = buildApp({ clientDistDir, fontsDir, dataDir });
		await saveNote(app);
		await app.close();

		expect(existsSync(dataDir)).toBe(false);
	});

	it("keeps memory when the data path is a regular file", async () => {
		const dir = tempDir();
		const dataFile = join(dir, "data");
		writeFileSync(dataFile, "not a directory");
		const app = buildApp({ clientDistDir, fontsDir, dataDir: dataFile });
		await saveNote(app);
		await app.close();

		expect(existsSync(join(dataFile, dbFile))).toBe(false);
	});

	// Read-only permissions do not block root on Unix and chmod is a no-op on
	// Windows, so the unwritable-database cases below run on POSIX as non-root.
	const supportsReadOnly =
		process.platform !== "win32" && process.getuid?.() !== 0;
	const unwritableError =
		/(?:open|writ).*(?:database|sqlite)|(?:database|sqlite).*(?:open|writ)/i;

	it.skipIf(!supportsReadOnly)(
		"fails loudly when an existing database file is not writable",
		async () => {
			const dir = tempDir();
			const dataDir = join(dir, "data");
			mkdirSync(dataDir);
			const app = buildApp({ clientDistDir, fontsDir, dataDir });
			await saveNote(app);
			await app.close();

			// The database is already at the current schema, so migration writes
			// nothing: only a startup write probe catches the read-only file
			// (SQLite falls back to read-only silently on open).
			const dbFile = join(dataDir, "ten-minutes.db");
			chmodSync(dbFile, 0o444);
			try {
				expect(() => buildApp({ clientDistDir, fontsDir, dataDir })).toThrow(
					unwritableError,
				);
			} finally {
				chmodSync(dbFile, 0o644);
			}
		},
	);

	it.skipIf(!supportsReadOnly)(
		"fails loudly when an existing database sits in a read-only data directory",
		async () => {
			const dir = tempDir();
			const dataDir = join(dir, "data");
			mkdirSync(dataDir);
			const app = buildApp({ clientDistDir, fontsDir, dataDir });
			await saveNote(app);
			await app.close();

			// The file itself stays writable, but SQLite cannot create its
			// journal in the read-only directory.
			chmodSync(dataDir, 0o555);
			try {
				expect(() => buildApp({ clientDistDir, fontsDir, dataDir })).toThrow(
					unwritableError,
				);
			} finally {
				chmodSync(dataDir, 0o755);
			}
		},
	);

	it("fails loudly when the data directory cannot hold the database", () => {
		const dir = tempDir();
		const dataDir = join(dir, "data");
		mkdirSync(dataDir);
		// Read-only permissions do not block root on Unix; a directory at the
		// database path fails to open on every platform.
		const supportsReadOnly =
			process.platform !== "win32" && process.getuid?.() !== 0;
		if (supportsReadOnly) {
			chmodSync(dataDir, 0o555);
		} else {
			mkdirSync(join(dataDir, dbFile));
		}
		try {
			expect(() => buildApp({ clientDistDir, fontsDir, dataDir })).toThrow(
				/(?:open|writ).*(?:database|sqlite)|(?:database|sqlite).*(?:open|writ)/i,
			);
		} finally {
			if (supportsReadOnly) chmodSync(dataDir, 0o755);
		}
	});
});
