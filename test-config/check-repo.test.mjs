import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

function checkFixture(t, edit = () => {}) {
	const dir = mkdtempSync(
		join(process.env.RUNNER_TEMP || tmpdir(), "check-repo-"),
	);
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	cpSync(join(root, "test-config"), join(dir, "test-config"), {
		recursive: true,
	});
	cpSync(
		join(root, ".github", "workflows"),
		join(dir, ".github", "workflows"),
		{
			recursive: true,
		},
	);
	copyFileSync(join(root, "package-lock.json"), join(dir, "package-lock.json"));
	copyFileSync(join(root, "package.json"), join(dir, "package.json"));
	edit(dir);
	const result = spawnSync(process.execPath, ["test-config/check-repo.mjs"], {
		cwd: dir,
		encoding: "utf8",
	});
	if (result.error) throw result.error;
	return result;
}

function editLockfile(dir, edit) {
	const file = join(dir, "package-lock.json");
	const lock = JSON.parse(readFileSync(file, "utf8"));
	edit(lock.packages);
	writeFileSync(file, JSON.stringify(lock));
}

function editManifest(dir, edit) {
	const file = join(dir, "package.json");
	const manifest = JSON.parse(readFileSync(file, "utf8"));
	edit(manifest);
	writeFileSync(file, JSON.stringify(manifest));
}

test("accepts the checked-in lockfile and workflow", (t) => {
	const result = checkFixture(t);
	t.assert.strictEqual(result.status, 0, result.stderr);
});

test("requires a mutation workflow", (t) => {
	const result = checkFixture(t, (dir) => {
		rmSync(join(dir, ".github", "workflows", "mutation.yml"), { force: true });
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /mutation\.yml.*required/);
});

test("rejects using mutation as a workflow dependency", (t) => {
	const result = checkFixture(t, (dir) => {
		writeFileSync(
			join(dir, ".github", "workflows", "dependent.yml"),
			"on: pull_request\njobs:\n  mutation:\n    uses: './.github/workflows/mutation.yml'\n",
		);
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(
		result.stderr,
		/mutation\.yml.*must not be a workflow dependency/,
	);
});

for (const [description, edit, diagnostic] of [
	[
		"automatic",
		(text) =>
			text.replace(
				"on: workflow_dispatch",
				"on:\n  workflow_dispatch:\n  pull_request:",
			),
		/mutation\.yml.*workflow_dispatch/,
	],
	[
		"gating",
		(text) =>
			text.replace("continue-on-error: true", "continue-on-error: false"),
		/mutation\.yml.*continue-on-error/,
	],
	[
		"missing its artifact",
		(text) => text.replace("name: mutation-report", "name: other-report"),
		/mutation\.yml.*mutation-report artifact/,
	],
	[
		"missing its score summary",
		(text) => text.replaceAll("GITHUB_STEP_SUMMARY", "OTHER_FILE"),
		/mutation\.yml.*GITHUB_STEP_SUMMARY/,
	],
]) {
	test(`rejects a mutation workflow that is ${description}`, (t) => {
		const result = checkFixture(t, (dir) => {
			const path = join(dir, ".github", "workflows", "mutation.yml");
			writeFileSync(path, edit(readFileSync(path, "utf8")));
		});
		t.assert.strictEqual(result.status, 1, result.stdout);
		t.assert.match(result.stderr, diagnostic);
	});
}

test("rejects a project .npmrc before running npm", (t) => {
	const result = checkFixture(t, (dir) => {
		writeFileSync(join(dir, ".npmrc"), "fund=false\n");
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /\.npmrc/);
});

test("ignores the root installation, including its transitive dependencies", (t) => {
	const result = checkFixture(t, (dir) => {
		mkdirSync(join(dir, "node_modules", "example", "node_modules"), {
			recursive: true,
		});
	});
	t.assert.strictEqual(result.status, 0, result.stderr);
});

for (const path of [
	join("tests", "node_modules"),
	join("tests", "deep", "NODE_MODULES"),
]) {
	test(`rejects a checkout containing ${path}`, (t) => {
		const result = checkFixture(t, (dir) => {
			mkdirSync(join(dir, path, "@playwright", "test"), { recursive: true });
		});
		t.assert.strictEqual(result.status, 1, result.stdout);
		t.assert.match(result.stderr, /node_modules.*must not exist/i);
	});
}

test("rejects a nested node_modules directory symlink", (t) => {
	const result = checkFixture(t, (dir) => {
		const target = join(dir, "example");
		mkdirSync(target);
		mkdirSync(join(dir, "tests"));
		symlinkSync(
			target,
			join(dir, "tests", "node_modules"),
			process.platform === "win32" ? "junction" : "dir",
		);
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /node_modules.*must not exist/);
});

for (const [field, value] of [
	["bin", { example: "./example.js" }],
	["directories", { bin: "./scripts" }],
	["exports", null],
]) {
	test(`rejects root package.json ${field}`, (t) => {
		const result = checkFixture(t, (dir) => {
			editManifest(dir, (manifest) => {
				manifest[field] = value;
			});
		});
		t.assert.strictEqual(result.status, 1, result.stdout);
		t.assert.match(
			result.stderr,
			new RegExp(`package\\.json.*${field}.*must not`),
		);
	});
}

for (const name of ["react", "playwright-core", "ast-v8-to-istanbul"]) {
	test(`rejects root package name ${name}`, (t) => {
		const result = checkFixture(t, (dir) => {
			editManifest(dir, (manifest) => {
				manifest.name = name;
			});
		});
		t.assert.strictEqual(result.status, 1, result.stdout);
		t.assert.match(result.stderr, /package\.json.*name.*shadows/);
	});
}

test("requires root package.json type module", (t) => {
	const result = checkFixture(t, (dir) => {
		editManifest(dir, (manifest) => {
			manifest.type = "commonjs";
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /package\.json.*type.*module/);
});

test("rejects a changed gate tool version", (t) => {
	const result = checkFixture(t, (dir) => {
		editLockfile(dir, (packages) => {
			packages["node_modules/vitest"].version = "0.0.0";
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /vitest.*expected/);
});

test("rejects a changed Node type definition version", (t) => {
	const result = checkFixture(t, (dir) => {
		editLockfile(dir, (packages) => {
			const entry = packages["node_modules/@types/node"];
			entry.resolved = entry.resolved.replace(
				`-${entry.version}.tgz`,
				"-0.0.0.tgz",
			);
			entry.version = "0.0.0";
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /@types\/node.*expected/);
});

test("rejects an alias at a pinned gate package path", (t) => {
	const result = checkFixture(t, (dir) => {
		editLockfile(dir, (packages) => {
			packages["node_modules/vitest"].name = "another-package";
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /vitest.*another-package/);
});

test("rejects a non-canonical npmjs URL for a transitive gate dependency", (t) => {
	const result = checkFixture(t, (dir) => {
		editLockfile(dir, (packages) => {
			packages["node_modules/ast-v8-to-istanbul"].resolved =
				"https://registry.npmjs.org/ast-v8-to-istanbul/-/ast-v8-to-istanbul-0.0.0.tgz";
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /ast-v8-to-istanbul.*must resolve to/);
});

test("rejects a missing gate tool", (t) => {
	const result = checkFixture(t, (dir) => {
		editLockfile(dir, (packages) => {
			delete packages["node_modules/playwright-core"];
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /playwright-core.*expected/);
});

test("rejects a lockfile URL outside npmjs", (t) => {
	const result = checkFixture(t, (dir) => {
		editLockfile(dir, (packages) => {
			packages["node_modules/react"].resolved =
				"https://example.invalid/react.tgz";
		});
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(
		result.stderr,
		/must resolve to https:\/\/registry\.npmjs\.org\//,
	);
});

test("rejects an unpinned action", (t) => {
	const result = checkFixture(t, (dir) => {
		writeFileSync(
			join(dir, ".github", "workflows", "unpinned.yml"),
			"jobs:\n  example:\n    steps:\n      - uses: actions/checkout@v7\n",
		);
	});
	t.assert.strictEqual(result.status, 1, result.stdout);
	t.assert.match(result.stderr, /pinned to a full commit SHA/);
});
