import { resolve } from "node:path";
import { migrateFromEnv, snapshotFromEnv } from "./db.js";

// Deploy hook behind migrate.sh and snapshot.sh: exits non-zero with the
// SQLite error on a failed migration (TM-08 AC (c)).
export function runCli(args: string[], env: NodeJS.ProcessEnv): number {
	try {
		const [command, ...rest] = args;
		if (command === "migrate") {
			migrateFromEnv(env);
		} else if (command === "snapshot") {
			snapshotFromEnv(env, rest[0]);
		} else {
			throw new Error(
				`usage: db-cli <migrate|snapshot [dest]>, got: ${command ?? "(none)"}`,
			);
		}
		return 0;
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		return 1;
	}
}

if (
	process.argv[1] !== undefined &&
	resolve(process.argv[1]) === import.meta.filename
) {
	process.exitCode = String(runCli(process.argv.slice(2), process.env));
}
