import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { request } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { test as base, expect } from "@playwright/test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const appointments = "/api/appointments";
const host = "127.0.0.1";
const sections = [
	"A synthetic follow-up note",
	"Second section",
	"",
	"",
	"",
	"",
];

const test = base.extend<{ dbPath: string }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires fixture destructuring.
	dbPath: async ({}, use) => {
		const dir = mkdtempSync(join(tmpdir(), "tm-08-"));
		try {
			await use(join(dir, "notes.sqlite"));
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	},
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
			('a', '2026-01-01', '2026-01-02', 4, 'First note', 'Details', '', '', '', 'Last section'),
			('b', '2026-02-01', '2026-02-03', 2, 'Second note', '', 'Other details', '', '', '');
	`);
}

function databaseState(path: string) {
	using db = new DatabaseSync(path, { readOnly: true });
	return {
		version: db.prepare("PRAGMA user_version").get()?.user_version,
		columns: db.prepare("PRAGMA table_info(appointments)").all(),
		rows: db.prepare("SELECT * FROM appointments ORDER BY id").all(),
		integrity: db.prepare("PRAGMA integrity_check").all(),
	};
}

function command(
	file: string,
	args: string[],
	env: NodeJS.ProcessEnv = process.env,
	timeout = 15_000,
) {
	const result = spawnSync(file, args, {
		cwd: root,
		env,
		encoding: "utf8",
		timeout,
	});
	if (result.error) throw result.error;
	return result;
}

function successful(result: ReturnType<typeof command>, label: string) {
	expect(result.status, `${label}\n${result.stdout}\n${result.stderr}`).toBe(0);
	return result.stdout.trim();
}

function hook(
	name: "migrate.sh" | "snapshot.sh",
	dbPath: string,
	args: string[] = [],
	migrationsDir?: string,
) {
	const candidates = [join(root, "deploy", name), join(root, name)];
	const file = candidates.find(existsSync);
	expect(file, `Missing executable product hook: ${name}`).toBeDefined();
	if (!file) throw new Error(`Cannot invoke ${name}`);
	return command(file, args, {
		...process.env,
		TM_DB_PATH: dbPath,
		TM_MIGRATIONS_DIR: migrationsDir,
	});
}

// This also runs in `docker exec`, without publishing an HTTP port.
function api(
	socketPath: string | undefined,
	port: number,
	path: string,
	method = "GET",
	data?: object,
	send = request,
) {
	const origin = `http://127.0.0.1:${port}`;
	const payload = data === undefined ? undefined : JSON.stringify(data);
	return new Promise<{ status: number | undefined; body: unknown }>(
		(resolve, reject) => {
			const req = send(
				{
					socketPath,
					hostname: "127.0.0.1",
					port,
					path,
					method,
					headers: {
						host: `127.0.0.1:${port}`,
						origin,
						...(payload === undefined
							? {}
							: {
									"content-type": "application/json",
									"content-length": Buffer.byteLength(payload),
								}),
					},
				},
				(res) => {
					let text = "";
					res.setEncoding("utf8").on("data", (chunk) => {
						text += chunk;
					});
					res.on("error", reject);
					res.on("end", () => {
						try {
							resolve({
								status: res.statusCode,
								body: text ? JSON.parse(text) : null,
							});
						} catch (error) {
							reject(error);
						}
					});
				},
			);
			req.on("error", reject);
			req.setTimeout(1_000, () =>
				req.destroy(new Error("HTTP request timed out")),
			);
			req.end(payload);
		},
	);
}

async function withStartup(
	dbPath: string,
	check: (get: (path: string) => ReturnType<typeof api>) => Promise<void>,
) {
	const listener = createServer().listen(0, host);
	await once(listener, "listening");
	const address = listener.address();
	if (!address || typeof address === "string")
		throw new Error("No test TCP port");
	const { port } = address;
	await new Promise<void>((resolve, reject) =>
		listener.close((error) => (error ? reject(error) : resolve())),
	);

	const socket = join(dirname(dbPath), "app.sock");
	const child = spawn(process.execPath, ["dist/server/main.js"], {
		cwd: root,
		env: {
			...process.env,
			HOST: host,
			PORT: String(port),
			TM_MODE: "production",
			TM_SOCKET: socket,
			TM_HOST: `${host}:${port}`,
			TM_DB_PATH: dbPath,
		},
		stdio: ["ignore", "ignore", "pipe"],
	});
	const closed = once(child, "close");
	let stderr = "";
	child.stderr.setEncoding("utf8").on("data", (chunk) => {
		stderr += chunk;
	});
	const get = (path: string) =>
		api(existsSync(socket) ? socket : undefined, port, path);
	try {
		await expect
			.poll(
				async () => {
					if (child.exitCode !== null)
						throw new Error(`Startup exited ${child.exitCode}: ${stderr}`);
					try {
						return (await get("/health")).status;
					} catch (error) {
						if (
							error instanceof Error &&
							"code" in error &&
							(error.code === "ECONNREFUSED" || error.code === "ENOENT")
						)
							return "starting";
						throw error;
					}
				},
				{ message: "Built application must start with TM_DB_PATH set" },
			)
			.toBe(200);
		await check(get);
	} finally {
		child.kill("SIGTERM");
		const kill = setTimeout(() => child.kill("SIGKILL"), 2_000);
		await closed;
		clearTimeout(kill);
	}
}

test("(a) a replacement container reads the exact note saved on a Docker volume", async () => {
	test.skip(
		process.env.TM08_DOCKER !== "1",
		"Set TM08_DOCKER=1 to run the Docker volume acceptance test",
	);
	const info = spawnSync("docker", ["info", "--format", "{{.OSType}}"], {
		encoding: "utf8",
		timeout: 5_000,
	});
	test.skip(info.status !== 0, "Docker CLI or daemon unavailable");
	test.skip(info.stdout.trim() !== "linux", "Requires Linux containers");
	test.setTimeout(120_000);

	// Use a local image of this checkout so the test does not access an npm feed.
	const image = process.env.TM08_IMAGE;
	if (!image)
		throw new Error("Set TM08_IMAGE to a locally built Ten Minutes image");

	const id = `tm08-${randomUUID()}`;
	const docker = (args: string[]) =>
		successful(command("docker", args), `docker ${args[0]} ${args[1] ?? ""}`);

	const target = "/tm08-data";
	const dbPath = `${target}/notes.sqlite`;
	const mount = `type=volume,source=${id},target=${target},volume-nocopy`;
	const socket = "/tmp/tm08.sock";
	const port = 3000;
	const run = (name: string) =>
		docker([
			"run",
			"-d",
			"--pull=never",
			"--name",
			name,
			"--network",
			"none",
			"--mount",
			mount,
			"-e",
			`TM_DB_PATH=${dbPath}`,
			"-e",
			"TM_MODE=production",
			"-e",
			`TM_HOST=${host}:${port}`,
			"-e",
			`TM_SOCKET=${socket}`,
			"-e",
			`PORT=${port}`,
			"--",
			image,
		]);
	const inContainer = (
		name: string,
		path: string,
		method = "GET",
		data?: object,
	): Awaited<ReturnType<typeof api>> =>
		JSON.parse(
			docker([
				"exec",
				name,
				"node",
				"--input-type=commonjs",
				"-e",
				`const {request} = require("node:http");
			const {existsSync} = require("node:fs");
				const [path, method, data] = JSON.parse(process.argv[1]);
			(${api.toString()})(existsSync(${JSON.stringify(socket)}) ? ${JSON.stringify(socket)} : undefined,
					${port}, path, method, data, request)
				.then(result => console.log(JSON.stringify(result)), error => {
						if (path === "/health" && ["ECONNREFUSED", "ENOENT"].includes(error.code)) {
						console.log("{}");
					} else {
						console.error(error);
						process.exitCode = 1;
					}
				});`,
				JSON.stringify(
					data === undefined ? [path, method] : [path, method, data],
				),
			]),
		);
	const waitForHealth = (name: string) =>
		expect
			.poll(() => inContainer(name, "/health").status, { timeout: 15_000 })
			.toBe(200);

	const first = `${id}-first`;
	const replacement = `${id}-replacement`;
	try {
		docker(["volume", "create", id]);
		// Initialize the empty mount for the image's unprivileged `node` user.
		docker([
			"run",
			"--rm",
			"--pull=never",
			"--network",
			"none",
			"--user",
			"0:0",
			"--mount",
			mount,
			"--entrypoint",
			"chown",
			"--",
			image,
			"node:node",
			target,
		]);
		run(first);
		await waitForHealth(first);
		const created = inContainer(first, appointments, "POST", {});
		expect(created.status).toBe(201);
		expect(created.body).toEqual(
			expect.objectContaining({ id: expect.any(String) }),
		);
		const path = `${appointments}/${(created.body as { id: string }).id}`;
		expect(
			inContainer(first, path, "PUT", { sections, clientSeq: 1 }).status,
		).toBe(200);
		const saved = inContainer(first, path);
		expect(saved.status).toBe(200);
		expect(saved.body).toMatchObject({ revision: 1, sections });

		docker(["stop", first]);
		docker(["rm", first]);
		run(replacement);
		await waitForHealth(replacement);
		expect(inContainer(replacement, path)).toEqual(saved);
	} finally {
		for (const args of [
			["rm", "-f", first],
			["rm", "-f", replacement],
			["volume", "rm", id],
		]) {
			const result = command("docker", args);
			if (result.status !== 0 && !result.stderr.includes("No such")) {
				console.warn(`Could not clean up ${args.join(" ")}: ${result.stderr}`);
			}
		}
	}
});

test("(b) migrate.sh initializes v1 and the next run does not change version or notes", ({
	dbPath,
}) => {
	successful(hook("migrate.sh", dbPath), "initial migration");
	const initial = databaseState(dbPath);
	expect(initial).toMatchObject({
		version: 1,
		rows: [],
		integrity: [{ integrity_check: "ok" }],
	});
	{
		using db = new DatabaseSync(dbPath);
		db.exec(
			"INSERT INTO appointments (id, created_at, updated_at, revision, s1) VALUES ('saved', '2026-01-01', '2026-01-02', 3, 'Keep me')",
		);
	}
	const before = databaseState(dbPath);
	const bytes = readFileSync(dbPath);
	successful(hook("migrate.sh", dbPath), "repeated migration");
	expect(databaseState(dbPath)).toEqual(before);
	expect(
		readFileSync(dbPath).equals(bytes),
		"A v1 migration must not rewrite the database",
	).toBe(true);
});

test("(c) migrate.sh rolls back a migration that fails after touching rows and version", ({
	dbPath,
}) => {
	// Test seam: an explicit migration directory containing the injected next-version SQL.
	const migrations = join(dirname(dbPath), "migrations");
	mkdirSync(migrations);
	writeFileSync(
		join(migrations, "002.sql"),
		`
		UPDATE appointments SET s1 = 'Mutated' WHERE id = 'a';
		PRAGMA user_version = 2;
		DELETE FROM appointments WHERE id = 'b';
	`,
	);
	const control = join(dirname(dbPath), "control.sqlite");
	seedV1(control);
	seedV1(dbPath);
	const before = databaseState(dbPath);
	successful(
		hook("migrate.sh", control, [], migrations),
		"same next migration without the failure trigger",
	);
	expect(databaseState(control)).toMatchObject({
		version: 2,
		rows: [{ id: "a", s1: "Mutated" }],
	});

	{
		using db = new DatabaseSync(dbPath);
		db.exec(`CREATE TRIGGER fail_tm08_delete BEFORE DELETE ON appointments
			WHEN old.id = 'b' BEGIN SELECT RAISE(ABORT, 'tm08 injected migration failure'); END;`);
	}
	const failed = hook("migrate.sh", dbPath, [], migrations);
	expect(
		failed.status,
		"The real migrator must report a nonzero exit, not a signal",
	).toBeGreaterThan(0);
	expect(`${failed.stdout}\n${failed.stderr}`).toContain(
		"tm08 injected migration failure",
	);
	expect(databaseState(dbPath)).toEqual(before);
});

test("(d) snapshot.sh makes an intact, independent copy of the rows and schema", ({
	dbPath,
}) => {
	seedV1(dbPath);
	// A copy of only the main file misses the latest committed note in the WAL.
	using writer = new DatabaseSync(dbPath);
	writer.exec("PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;");
	writer.exec(
		"UPDATE appointments SET s6 = 'Committed in WAL' WHERE id = 'a';",
	);
	const before = databaseState(dbPath);
	const dest = join(dirname(dbPath), "restore check.sqlite");
	successful(hook("snapshot.sh", dbPath, [dest]), "snapshot");
	expect(
		existsSync(dest),
		"Snapshot must be created at the requested destination",
	).toBe(true);
	const restored = databaseState(dest);
	expect(restored.integrity).toEqual([{ integrity_check: "ok" }]);
	expect(restored).toEqual(before);
	expect(databaseState(dbPath)).toEqual(before);
	writer.exec(
		"UPDATE appointments SET s6 = 'After the backup' WHERE id = 'a';",
	);
	expect(databaseState(dest)).toEqual(before);
});

test("(e) startup initializes schema v1 on an empty data directory", async ({
	dbPath,
}) => {
	const reference = join(dirname(dbPath), "v1.sqlite");
	seedV1(reference);
	const expected = { ...databaseState(reference), rows: [] };
	await withStartup(dbPath, async (get) => {
		expect(
			existsSync(dbPath),
			"Startup must initialize the configured database on disk",
		).toBe(true);
		expect(databaseState(dbPath)).toEqual(expected);
		expect(await get(appointments)).toEqual({ status: 200, body: [] });
	});
});

test("(e) startup serves existing v1 notes without rewriting the database", async ({
	dbPath,
}) => {
	seedV1(dbPath);
	const before = databaseState(dbPath);
	const bytes = readFileSync(dbPath);
	await withStartup(dbPath, async (get) => {
		expect(await get(`${appointments}/a`)).toMatchObject({
			status: 200,
			body: {
				id: "a",
				revision: 4,
				sections: ["First note", "Details", "", "", "", "Last section"],
			},
		});
	});
	expect(databaseState(dbPath)).toEqual(before);
	expect(
		readFileSync(dbPath).equals(bytes),
		"Existing v1 startup must not rewrite the database",
	).toBe(true);
});
