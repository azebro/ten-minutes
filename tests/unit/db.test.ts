import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	dbPathFromEnv,
	migrateDatabase,
	migrateFromEnv,
	snapshotDatabase,
	snapshotFromEnv,
} from "../../src/server/db.js";
import { runCli } from "../../src/server/db-cli.js";

const tempDirs: string[] = [];

function tempPath(name: string) {
	let dir = tempDirs.at(-1);
	if (!dir) {
		dir = mkdtempSync(join(tmpdir(), "tm-db-"));
		tempDirs.push(dir);
	}
	return join(dir, name);
}

afterEach(() => {
	vi.restoreAllMocks();
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) rmSync(dir, { recursive: true, force: true });
	}
});

function seedV1(path: string) {
	using db = new DatabaseSync(path);
	db.exec(`
		CREATE TABLE appointments (
			id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
			revision INTEGER NOT NULL DEFAULT 0, s1 TEXT NOT NULL DEFAULT '',
			s2 TEXT NOT NULL DEFAULT '', s3 TEXT NOT NULL DEFAULT '',
			s4 TEXT NOT NULL DEFAULT '', s5 TEXT NOT NULL DEFAULT '', s6 TEXT NOT NULL DEFAULT ''
		);
		PRAGMA user_version = 1;
		INSERT INTO appointments VALUES
			('a', '2026-01-01', '2026-01-02', 4, 'First note', '', '', '', '', ''),
			('b', '2026-02-01', '2026-02-03', 2, 'Second note', '', '', '', '', '');
	`);
}

function state(path: string) {
	using db = new DatabaseSync(path, { readOnly: true });
	return {
		version: db.prepare("PRAGMA user_version").get()?.user_version,
		rows: db.prepare("SELECT * FROM appointments ORDER BY id").all(),
		integrity: db.prepare("PRAGMA integrity_check").all(),
	};
}

function writeMigrations(files: Record<string, string>) {
	const dir = tempPath(`migrations-${Math.random().toString(36).slice(2)}`);
	mkdirSync(dir);
	for (const [name, sql] of Object.entries(files)) {
		writeFileSync(join(dir, name), sql);
	}
	return dir;
}

describe("migrateDatabase", () => {
	it("creates schema v1 as the baseline on an empty database", () => {
		const path = tempPath("baseline.sqlite");
		using db = new DatabaseSync(path);
		migrateDatabase(db);
		expect(state(path)).toMatchObject({
			version: 1,
			rows: [],
			integrity: [{ integrity_check: "ok" }],
		});
	});

	it("leaves an up-to-date v1 database byte-identical when run again", () => {
		const path = tempPath("idempotent.sqlite");
		seedV1(path);
		const before = state(path);
		const bytes = readFileSync(path);
		using db = new DatabaseSync(path);
		migrateDatabase(db);
		expect(state(path)).toEqual(before);
		expect(readFileSync(path).equals(bytes)).toBe(true);
	});

	it("applies extra migrations from the directory in version order", () => {
		const path = tempPath("extra.sqlite");
		seedV1(path);
		const dir = writeMigrations({
			"002.sql":
				"UPDATE appointments SET s1 = 'Mutated' WHERE id = 'a'; PRAGMA user_version = 2;",
			"notes.txt": "not a migration",
		});
		using db = new DatabaseSync(path);
		migrateDatabase(db, dir);
		expect(state(path)).toMatchObject({
			version: 2,
			rows: [
				{ id: "a", s1: "Mutated" },
				{ id: "b", s1: "Second note" },
			],
		});
	});

	it("rolls back a failing migration completely", () => {
		const path = tempPath("rollback.sqlite");
		seedV1(path);
		const dir = writeMigrations({
			"002.sql": `
				UPDATE appointments SET s1 = 'Mutated' WHERE id = 'a';
				PRAGMA user_version = 2;
				DELETE FROM appointments WHERE id = 'b';
			`,
		});
		{
			using db = new DatabaseSync(path);
			db.exec(`CREATE TRIGGER fail_delete BEFORE DELETE ON appointments
				WHEN old.id = 'b' BEGIN SELECT RAISE(ABORT, 'injected failure'); END;`);
		}
		const before = state(path);
		using db = new DatabaseSync(path);
		expect(() => migrateDatabase(db, dir)).toThrow("injected failure");
		expect(state(path)).toEqual(before);
	});
});

describe("snapshotDatabase", () => {
	it("copies committed rows and schema into an intact, independent file", () => {
		const path = tempPath("snapshot.sqlite");
		seedV1(path);
		using writer = new DatabaseSync(path);
		writer.exec("PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;");
		writer.exec(
			"UPDATE appointments SET s6 = 'Committed in WAL' WHERE id = 'a';",
		);
		const before = state(path);
		const dest = tempPath("copy.sqlite");

		snapshotDatabase(path, dest);

		expect(state(dest)).toEqual(before);
		expect(state(path)).toEqual(before);
	});
});

describe("database CLI", () => {
	it("migrates the TM_DB_PATH database and exits zero", () => {
		const path = tempPath("cli-migrate.sqlite");
		expect(runCli(["migrate"], { TM_DB_PATH: path })).toBe(0);
		expect(state(path)).toMatchObject({ version: 1, rows: [] });
	});

	it("applies TM_MIGRATIONS_DIR during migration", () => {
		const path = tempPath("cli-dir.sqlite");
		seedV1(path);
		const dir = writeMigrations({
			"002.sql": "PRAGMA user_version = 2;",
		});
		expect(
			runCli(["migrate"], { TM_DB_PATH: path, TM_MIGRATIONS_DIR: dir }),
		).toBe(0);
		expect(state(path)).toMatchObject({ version: 2 });
	});

	it("snapshots TM_DB_PATH to the given destination", () => {
		const path = tempPath("cli-snapshot.sqlite");
		seedV1(path);
		const dest = tempPath("cli-copy.sqlite");
		expect(runCli(["snapshot", dest], { TM_DB_PATH: path })).toBe(0);
		expect(state(dest)).toEqual(state(path));
	});

	it("reports usage and bad commands as a non-zero exit", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const path = tempPath("cli-usage.sqlite");
		expect(runCli([], { TM_DB_PATH: path })).toBe(1);
		expect(error).toHaveBeenCalledWith(expect.stringContaining("usage"));
		expect(runCli(["snapshot"], { TM_DB_PATH: path })).toBe(1);
		expect(error).toHaveBeenCalledWith(expect.stringContaining("usage"));
		expect(runCli(["nope"], { TM_DB_PATH: path })).toBe(1);
		expect(error).toHaveBeenCalledWith(expect.stringContaining("nope"));
	});

	it("reports a failed migration with the SQLite error and exits one", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const path = tempPath("cli-fail.sqlite");
		seedV1(path);
		const dir = writeMigrations({ "002.sql": "SELECT * FROM missing_table;" });
		expect(
			runCli(["migrate"], { TM_DB_PATH: path, TM_MIGRATIONS_DIR: dir }),
		).toBe(1);
		expect(error).toHaveBeenCalledWith(
			expect.stringContaining("missing_table"),
		);
		expect(state(path)).toMatchObject({ version: 1, rows: expect.any(Array) });
	});
});

describe("environment helpers", () => {
	it("migrateFromEnv opens and migrates the configured database", () => {
		const path = tempPath("env-migrate.sqlite");
		migrateFromEnv({ TM_DB_PATH: path });
		expect(state(path)).toMatchObject({ version: 1 });
	});

	// TM-10 AC (c): the deploy hooks use TM_DB_PATH when set and default to
	// the production volume database otherwise, instead of requiring the
	// variable.
	it("defaults to the /data volume database when TM_DB_PATH is unset or empty", () => {
		expect(dbPathFromEnv({})).toBe("/data/ten-minutes.db");
		expect(dbPathFromEnv({ TM_DB_PATH: "" })).toBe("/data/ten-minutes.db");
		expect(dbPathFromEnv({ TM_DB_PATH: "/srv/notes.sqlite" })).toBe(
			"/srv/notes.sqlite",
		);
	});

	it("snapshotFromEnv rejects a missing destination", () => {
		const path = tempPath("env-snapshot.sqlite");
		seedV1(path);
		expect(() => snapshotFromEnv({ TM_DB_PATH: path }, undefined)).toThrow(
			"usage",
		);
	});
});
