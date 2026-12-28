import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

type Migration = { version: number; sql: string };

// TM-08 baseline: schema v1. Later migrations live as <version>.sql files in
// TM_MIGRATIONS_DIR (deploy-time seam); startup applies the same baseline.
const baseline: Migration = {
	version: 1,
	sql: `
		CREATE TABLE IF NOT EXISTS appointments (
			id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
			revision INTEGER NOT NULL DEFAULT 0, s1 TEXT NOT NULL DEFAULT '',
			s2 TEXT NOT NULL DEFAULT '', s3 TEXT NOT NULL DEFAULT '',
			s4 TEXT NOT NULL DEFAULT '', s5 TEXT NOT NULL DEFAULT '', s6 TEXT NOT NULL DEFAULT ''
		);
		PRAGMA user_version = 1;
	`,
};

function extraMigrations(migrationsDir: string | undefined): Migration[] {
	if (migrationsDir === undefined) return [];
	const migrationFile = /^(\d+)\.sql$/;
	return readdirSync(migrationsDir)
		.map((name) => migrationFile.exec(name))
		.filter((match): match is RegExpExecArray => match !== null)
		.map((match) => ({
			version: Number(match[1]),
			sql: readFileSync(join(migrationsDir, `${match[1]}.sql`), "utf8"),
		}));
}

// Idempotent: applies only migrations newer than PRAGMA user_version, each
// inside one transaction, so a failing migration leaves the database
// unchanged (TM-08 AC (b)/(c)).
export function migrateDatabase(
	db: DatabaseSync,
	migrationsDir?: string,
): void {
	const row = db.prepare("PRAGMA user_version").get() as
		| { user_version?: number }
		| undefined;
	const current = row?.user_version ?? 0;
	const pending = [baseline, ...extraMigrations(migrationsDir)]
		.filter((migration) => migration.version > current)
		.sort((a, b) => a.version - b.version);
	for (const migration of pending) {
		db.exec("BEGIN IMMEDIATE");
		try {
			db.exec(migration.sql);
			db.exec("COMMIT");
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
	}
}

// Consistent offline copy via VACUUM INTO, which also sees WAL-committed data
// (TM-08 AC (d)).
export function snapshotDatabase(dbPath: string, dest: string): void {
	const db = new DatabaseSync(dbPath);
	try {
		db.exec(`VACUUM INTO '${dest.replaceAll("'", "''")}'`);
	} finally {
		db.close();
	}
}

// TM-10: in production the Foreman mounts the ten-minutes-data volume at
// /data (release manifest sqlite block), so the deploy hooks use
// TM_DB_PATH when set and the volume database otherwise.
export const dataDirectory = "/data";
export const databaseFile = "ten-minutes.db";

export function dbPathFromEnv(env: NodeJS.ProcessEnv): string {
	const dbPath = env.TM_DB_PATH;
	if (dbPath === undefined || dbPath === "") {
		return `${dataDirectory}/${databaseFile}`;
	}
	return dbPath;
}

export function migrateFromEnv(env: NodeJS.ProcessEnv): void {
	const db = new DatabaseSync(dbPathFromEnv(env));
	try {
		migrateDatabase(db, env.TM_MIGRATIONS_DIR);
	} finally {
		db.close();
	}
}

export function snapshotFromEnv(
	env: NodeJS.ProcessEnv,
	dest: string | undefined,
): void {
	if (dest === undefined || dest === "") {
		throw new Error("usage: snapshot.sh <dest>");
	}
	snapshotDatabase(dbPathFromEnv(env), dest);
}
