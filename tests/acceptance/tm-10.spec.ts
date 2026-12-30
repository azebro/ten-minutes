import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const dbFile = "ten-minutes.db";
const dbPath = `/data/${dbFile}`;
const appointments = "/api/appointments";
const sections = ["Synthetic TM-10 appointment", "", "", "", "", ""];
const noteQuery = "SELECT revision, s1 FROM appointments WHERE id = ?";
const savedNote = { revision: 1, s1: sections[0] };

async function waitForApp(origin: string, checkProcess: () => void) {
	await expect
		.poll(
			async () => {
				checkProcess();
				try {
					const response = await fetch(`${origin}/health`, {
						signal: AbortSignal.timeout(1000),
					});
					return response.status;
				} catch (error) {
					// Docker opens the port before the app listens and drops early connections.
					if (
						error instanceof TypeError &&
						error.cause instanceof Error &&
						"code" in error.cause &&
						["ECONNREFUSED", "ECONNRESET", "UND_ERR_SOCKET"].includes(
							String(error.cause.code),
						)
					)
						return "starting";
					throw error;
				}
			},
			{ message: "App must be healthy before saving a note", timeout: 10_000 },
		)
		.toBe(200);
}

async function saveNote(origin: string) {
	const headers = { origin, "content-type": "application/json" };
	const created = await fetch(`${origin}${appointments}`, {
		method: "POST",
		headers,
		body: "{}",
		signal: AbortSignal.timeout(5000),
	});
	expect(created.status, "Create appointment").toBe(201);
	const { id } = await created.json();
	if (typeof id !== "string")
		throw new Error("Create response did not include an appointment ID");
	const saved = await fetch(`${origin}${appointments}/${id}`, {
		method: "PUT",
		headers,
		body: JSON.stringify({ sections, clientSeq: 1 }),
		signal: AbortSignal.timeout(5000),
	});
	expect(saved.status, "Save appointment").toBe(200);
	expect(await saved.json()).toMatchObject({ revision: 1 });
	return id;
}

function docker(...args: string[]) {
	const result = spawnSync("docker", args, {
		cwd: root,
		encoding: "utf8",
		timeout: 15_000,
	});
	if (result.error) throw result.error;
	expect(
		result.status,
		`docker ${args[0]} ${args[1]}:\n${result.stdout}${result.stderr}`,
	).toBe(0);
	return result.stdout.trim();
}

const readNote = `
	const { DatabaseSync } = require("node:sqlite");
	const [path, id, query] = process.argv.slice(1);
	const db = new DatabaseSync(path, { readOnly: true });
	console.log(JSON.stringify(db.prepare(query).get(id) ?? null));
	db.close();
`;

async function loadBuildApp() {
	const { buildApp } = await import(
		new URL("../../dist/server/app.js", import.meta.url).href
	);
	return buildApp as (options?: {
		dataDir?: string;
		dbPath?: string;
	}) => ReturnType<typeof import("../../src/server/app.js").buildApp>;
}

const withTempRoot = test.extend<{ tempRoot: string }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires fixture destructuring.
	tempRoot: async ({}, use) => {
		const dir = mkdtempSync(join(tmpdir(), "tm10-"));
		try {
			await use(dir);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	},
});

for (const [name, explicit] of [
	["an existing data mount stores the note in SQLite", false],
	["an explicit database path overrides the data mount", true],
] as const) {
	withTempRoot(`AC (b): ${name}`, async ({ tempRoot }) => {
		const dataDir = join(tempRoot, "data");
		mkdirSync(dataDir);
		const defaultPath = join(dataDir, dbFile);
		const path = explicit ? join(tempRoot, "explicit.sqlite") : defaultPath;
		const buildApp = await loadBuildApp();
		const app = buildApp({ dataDir, dbPath: explicit ? path : undefined });
		try {
			const origin = await app.listen({ host: "127.0.0.1", port: 0 });
			const id = await saveNote(origin);
			expect(existsSync(path), "Saved note must use the selected file").toBe(
				true,
			);
			using db = new DatabaseSync(path, { readOnly: true });
			expect(db.prepare(noteQuery).get(id)).toEqual(savedNote);
			if (explicit) expect(existsSync(defaultPath)).toBe(false);
		} finally {
			await app.close();
		}
	});
}

withTempRoot(
	"AC (b): a missing data mount uses memory",
	async ({ tempRoot }) => {
		const dataDir = join(tempRoot, "missing-data");
		const buildApp = await loadBuildApp();
		await expectIsolatedMemory(() => buildApp({ dataDir }));
		expect(existsSync(dataDir)).toBe(false);
	},
);

withTempRoot(
	"AC (b): an unwritable mounted database fails startup",
	async ({ tempRoot }) => {
		const dataDir = join(tempRoot, "data");
		mkdirSync(dataDir);
		const buildApp = await loadBuildApp();
		const supportsReadOnly =
			process.platform !== "win32" && process.getuid?.() !== 0;
		if (supportsReadOnly) {
			chmodSync(dataDir, 0o555);
		} else {
			// Make the file impossible to open even as root or on Windows.
			mkdirSync(join(dataDir, dbFile));
		}
		try {
			const start = async () => {
				const app = buildApp({ dataDir });
				try {
					await app.listen({ host: "127.0.0.1", port: 0 });
				} finally {
					await app.close();
				}
			};
			await expect(start()).rejects.toThrow(
				/(?:open|writ).*(?:database|sqlite)|(?:database|sqlite).*(?:open|writ)/i,
			);
		} finally {
			if (supportsReadOnly) chmodSync(dataDir, 0o755);
		}
	},
);

// With local Linux Docker: docker build -t ten-minutes:tm10 .
// TM10_IMAGE=ten-minutes:tm10 npm run test:acceptance -- --project=tm-10
test.describe("built Linux runtime image", () => {
	const image = process.env.TM10_IMAGE ?? "";
	test.skip(!image, "Set TM10_IMAGE to an image built from this checkout");
	const info = image
		? spawnSync("docker", ["info", "--format", "{{.OSType}}"], {
				encoding: "utf8",
				timeout: 5000,
			})
		: undefined;
	test.skip(!!image && info?.status !== 0, "Docker CLI or daemon unavailable");
	test.skip(
		info?.status === 0 && info.stdout.trim() !== "linux",
		"Requires Linux containers",
	);

	async function withImageApp(
		args: string[],
		use: (origin: string, name: string) => Promise<void>,
	) {
		const name = `tm10-${randomUUID()}`;
		docker(
			"run",
			"-d",
			"--pull=never",
			"--name",
			name,
			"-p",
			"127.0.0.1::3000",
			...args,
			"--",
			image,
		);
		try {
			const origin = `http://${docker("port", name, "3000/tcp")}`;
			await waitForApp(origin, () => {
				if (
					docker("inspect", "--format", "{{.State.Running}}", name) !== "true"
				)
					throw new Error(`Container exited:\n${docker("logs", name)}`);
			});
			await use(origin, name);
		} finally {
			docker("rm", "-fv", name);
		}
	}

	const volumeTest = test.extend<{ dataMount: string }>({
		// biome-ignore lint/correctness/noEmptyPattern: Playwright requires fixture destructuring.
		dataMount: async ({}, use) => {
			const volume = `tm10-${randomUUID()}`;
			const mount = `type=volume,source=${volume},target=/data,volume-nocopy`;
			docker("volume", "create", volume);
			try {
				docker(
					"run",
					"--rm",
					"--pull=never",
					"--network",
					"none",
					"--user",
					"0:0",
					"--mount",
					mount,
					"--",
					image,
					"chown",
					"1000:1000",
					"/data",
				);
				await use(mount);
			} finally {
				docker("volume", "rm", volume);
			}
		},
	});

	test("AC (a): the image ships without TM_DB_PATH or /data", () => {
		const env: string[] = JSON.parse(
			docker(
				"image",
				"inspect",
				"--format",
				"{{json .Config.Env}}",
				"--",
				image,
			),
		);
		expect
			.soft(env)
			.not.toEqual(
				expect.arrayContaining([expect.stringMatching(/^TM_DB_PATH(?:=|$)/)]),
			);
		docker(
			"run",
			"--rm",
			"--pull=never",
			"--network",
			"none",
			"--",
			image,
			"sh",
			"-ec",
			`if [ -e /data ] || [ -L /data ]; then
				echo '/data must not exist in the runtime image' >&2
				exit 1
			fi`,
		);
	});

	volumeTest(
		"AC (b): the runtime stores a note on mounted /data",
		async ({ dataMount }) => {
			await withImageApp(["--mount", dataMount], async (origin, name) => {
				const id = await saveNote(origin);
				expect(
					JSON.parse(
						docker("exec", name, "node", "-e", readNote, dbPath, id, noteQuery),
					),
				).toEqual(savedNote);
			});
		},
	);

	test("AC (b): the read-only preview saves and reads a note in memory", async () => {
		await withImageApp(
			["--read-only", "--tmpfs", "/tmp"],
			async (origin, name) => {
				const id = await saveNote(origin);
				const response = await fetch(`${origin}${appointments}/${id}`, {
					signal: AbortSignal.timeout(5000),
				});
				expect(response.status).toBe(200);
				expect(await response.json()).toMatchObject({
					id,
					revision: 1,
					sections,
				});
				docker("exec", name, "sh", "-ec", "test ! -e /data");
			},
		);
	});

	volumeTest(
		"AC (c): migrate.sh initializes /data without TM_DB_PATH",
		({ dataMount }) => {
			const version = docker(
				"run",
				"--rm",
				"--pull=never",
				"--network",
				"none",
				"--mount",
				dataMount,
				"--",
				image,
				"sh",
				"-ec",
				`env -u TM_DB_PATH migrate.sh >&2
				node -e '
					const { DatabaseSync } = require("node:sqlite");
					const db = new DatabaseSync(process.argv[1], { readOnly: true });
					console.log(db.prepare("PRAGMA user_version").get().user_version);
					db.close();
				' "$1"`,
				"tm10",
				dbPath,
			);
			expect(
				Number(version),
				`Migrated schema version at ${dbPath}`,
			).toBeGreaterThanOrEqual(1);
		},
	);

	volumeTest(
		"AC (c): snapshot.sh uses an explicit DB or defaults to /data",
		({ dataMount }) => {
			// Seed using the existing explicit-path contract, independent of the
			// server's selection rule and the default-path migrate test.
			const id = randomUUID();
			expect(
				docker(
					"run",
					"--rm",
					"--pull=never",
					"--network",
					"none",
					"--mount",
					dataMount,
					"--",
					image,
					"sh",
					"-ec",
					`TM_DB_PATH="$1.explicit" migrate.sh >&2
						test ! -e "$1"
						node -e '
							const { DatabaseSync } = require("node:sqlite");
							const [path, id, note] = process.argv.slice(1);
							const db = new DatabaseSync(path);
							db.prepare("INSERT INTO appointments (id, created_at, updated_at, revision, s1) VALUES (?, ?, ?, 1, ?)").run(id, "created", "updated", note);
							db.close();
						' "$1.explicit" "$3" "$4"
						TM_DB_PATH="$1.explicit" snapshot.sh "$2.explicit" >&2
						node -e "$5" "$2.explicit" "$3" "$6"
						mv "$1.explicit" "$1"
						env -u TM_DB_PATH snapshot.sh "$2" >&2
						node -e "$5" "$2" "$3" "$6"`,
					"tm10",
					dbPath,
					"/tmp/tm10-snapshot.sqlite",
					id,
					sections[0],
					readNote,
					noteQuery,
				)
					.split("\n")
					.map((line) => JSON.parse(line)),
			).toEqual([savedNote, savedNote]);
		},
	);
});

// biome-ignore lint/correctness/noEmptyPattern: Playwright requires fixture destructuring.
test("AC (d): local startup honors an explicit TM_DB_PATH", async ({}, testInfo) => {
	const path = testInfo.outputPath("explicit.sqlite");
	const listener = createServer().listen(0, "127.0.0.1");
	await once(listener, "listening");
	const address = listener.address();
	await new Promise<void>((resolve, reject) =>
		listener.close((error) => (error ? reject(error) : resolve())),
	);
	if (!address || typeof address === "string")
		throw new Error("No test TCP port");
	const child = spawn(process.execPath, ["dist/server/main.js"], {
		cwd: root,
		env: {
			...process.env,
			TM_DB_PATH: path,
			HOST: address.address,
			PORT: String(address.port),
		},
		stdio: ["ignore", "ignore", "pipe"],
	});
	let stderr = "";
	child.stderr.setEncoding("utf8").on("data", (chunk) => {
		stderr += chunk;
	});
	const closed = once(child, "close");
	try {
		const origin = `http://${address.address}:${address.port}`;
		await waitForApp(origin, () => {
			if (child.exitCode !== null || child.signalCode !== null) {
				throw new Error(`Local server exited:\n${stderr}`);
			}
		});
		const id = await saveNote(origin);
		using db = new DatabaseSync(path, { readOnly: true });
		expect(db.prepare(noteQuery).get(id)).toEqual(savedNote);
	} finally {
		child.kill();
		const kill = setTimeout(() => child.kill("SIGKILL"), 2000);
		try {
			await closed;
		} finally {
			clearTimeout(kill);
		}
	}
});

async function expectIsolatedMemory(
	build: () => ReturnType<typeof import("../../src/server/app.js").buildApp>,
) {
	const first = build();
	try {
		const origin = await first.listen({ host: "127.0.0.1", port: 0 });
		const id = await saveNote(origin);
		const saved = await first.inject(`${appointments}/${id}`);
		expect(saved.json()).toMatchObject({ id, revision: 1, sections });
	} finally {
		await first.close();
	}
	const second = build();
	try {
		const list = await second.inject(appointments);
		expect(list.statusCode).toBe(200);
		expect(list.json()).toEqual([]);
	} finally {
		await second.close();
	}
}

test("AC (d): directly built apps work with isolated in-memory databases", async () => {
	await expectIsolatedMemory(await loadBuildApp());
});
