import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const rootPath = fileURLToPath(root);
if (readdirSync(root).some((name) => name.toLowerCase() === ".npmrc")) {
	throw new Error(
		"Do not add a repository-root .npmrc; CI configures npm explicitly.",
	);
}
rejectNodeModules(rootPath);

const manifest = JSON.parse(
	readFileSync(new URL("package.json", root), "utf8"),
);
for (const field of ["bin", "directories", "exports"]) {
	if (Object.hasOwn(manifest, field)) {
		throw new Error(
			`package.json: ${field} must not be set at the repository root`,
		);
	}
}
if (manifest.type !== "module") {
	throw new Error('package.json: type must be "module"');
}

const workflowDir = fileURLToPath(new URL(".github/workflows/", root));
const npmRegistry = "https://registry.npmjs.org/";
const lockfile = new URL("package-lock.json", root);
const { packages } = JSON.parse(readFileSync(lockfile, "utf8"));

if (!packages || typeof packages !== "object" || Array.isArray(packages)) {
	throw new Error("package-lock.json must contain a packages map");
}

const gateTools = JSON.parse(
	readFileSync(new URL("gate-tools.json", import.meta.url), "utf8"),
);
const dependencyNames = new Set(Object.keys(gateTools));
for (const field of [
	"dependencies",
	"devDependencies",
	"optionalDependencies",
	"peerDependencies",
]) {
	for (const name of Object.keys(manifest[field] ?? {})) {
		dependencyNames.add(name);
	}
}

for (const [name, version] of Object.entries(gateTools)) {
	const entry = packages[`node_modules/${name}`];
	if (entry?.version !== version || entry.link || entry.inBundle) {
		throw new Error(
			`${name}: expected an installed npm package at version ${version} in package-lock.json`,
		);
	}
	if (Object.hasOwn(entry, "name") && entry.name !== name) {
		throw new Error(`package-lock.json: ${name} must not alias ${entry.name}`);
	}
}

const packagePath =
	/^(?:node_modules\/(?:@[\w.-]+\/)?[\w.-]+\/)*node_modules\/((?:@[\w.-]+\/)?[\w.-]+)$/;
const packageVersion = /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/;
for (const [path, entry] of Object.entries(packages)) {
	if (!path) continue;
	const name = packagePath.exec(path)?.[1];
	if (
		!name ||
		typeof entry.version !== "string" ||
		!packageVersion.test(entry.version)
	) {
		throw new Error(
			`package-lock.json: expected a registry package name and version at ${path}`,
		);
	}
	dependencyNames.add(name);
	const basename = name.split("/").at(-1);
	const url = `${npmRegistry}${name}/-/${basename}-${entry.version}.tgz`;
	if (entry.resolved !== url || entry.link || entry.inBundle) {
		throw new Error(`package-lock.json: ${path} must resolve to ${url}`);
	}
	if (typeof entry.integrity !== "string" || !entry.integrity.trim()) {
		throw new Error(`package-lock.json: ${path} must have integrity`);
	}
}
if (dependencyNames.has(manifest.name)) {
	throw new Error(
		`package.json: name "${manifest.name}" shadows a dependency or gate package`,
	);
}

function rejectNodeModules(directory) {
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name);
		if (
			entry.name.toLowerCase() === "node_modules" &&
			(entry.isDirectory() || entry.isSymbolicLink())
		) {
			if (directory === rootPath) continue;
			throw new Error(
				`${relative(rootPath, path)} must not exist outside the root installation`,
			);
		}
		if (entry.isDirectory() && entry.name !== ".git") {
			rejectNodeModules(path);
		}
	}
}

const mapping = /^([\w.-]+|'[^']*'|"[^"\\]*")\s*:(?:\s+|$)(.*)$/;
const scalar = /^(?:[\w./-][\w ./*@+-]*|'(?:[^']|'')*'|"(?:[^"\\]|\\.)*")$/;
const flowList = /^\[[\w., /~*"'!?-]*\]$/;
const localWorkflow = /^\.\/\.github\/workflows\/[\w.-]+\.ya?ml$/;
const pinnedAction = /^[^@\s]+@[0-9a-f]{40}$/;

const mutationWorkflow = "mutation.yml";
const workflowNames = readdirSync(workflowDir);
if (!workflowNames.includes(mutationWorkflow)) {
	throw new Error(`${mutationWorkflow}: report-only workflow is required`);
}

for (const name of workflowNames) {
	if (!/\.ya?ml$/.test(name)) continue;
	const workflow = readFileSync(join(workflowDir, name), "utf8");
	let blockIndent = Infinity;

	for (const [index, raw] of workflow.split(/\r?\n/).entries()) {
		const line = raw.trim();
		const indent = raw.length - raw.trimStart().length;
		if (!line || line.startsWith("#") || indent > blockIndent) continue;
		blockIndent = Infinity;

		const listItem = /^-\s+/.exec(line)?.[0] ?? "";
		const content = line.slice(listItem.length);
		const entry = mapping.exec(content);
		const location = `${name}:${index + 1}`;
		// Check literal block mappings; fail closed on YAML that can conceal keys.
		if (!entry) {
			if (line === "-" || (listItem && scalar.test(withoutComment(content)))) {
				continue;
			}
			throw new Error(`${location}: use literal block-style workflow keys`);
		}

		const [, key, rawValue] = entry;
		const value = withoutComment(rawValue);
		if (/^(?:uses|'uses'|"uses")$/i.test(key)) {
			const ref = value.replace(/^(['"])(.*)\1$/, "$2");
			if (!localWorkflow.test(ref) && !pinnedAction.test(ref)) {
				throw new Error(
					`${location}: uses must be a local workflow or pinned to a full commit SHA`,
				);
			}
			if (/\/\.github\/workflows\/mutation\.yml(?:@|$)/.test(ref)) {
				throw new Error(
					`${location}: mutation.yml must not be a workflow dependency`,
				);
			}
		} else if (/^[>|][1-9+-]{0,2}$/.test(value)) {
			blockIndent = indent + listItem.length;
		} else if (
			/^[{!&*]/.test(value) ||
			(value.startsWith("[") && !flowList.test(value))
		) {
			throw new Error(
				`${location}: use block mappings without YAML tags, anchors, or aliases`,
			);
		}
	}
	if (name === mutationWorkflow) checkMutationWorkflow(workflow);
}

function withoutComment(value) {
	return value.replace(/(?:^|\s)#.*$/, "").trim();
}

function checkMutationWorkflow(workflow) {
	const text = workflow.replace(/\r\n/g, "\n");
	const triggers = text.match(/^['"]?on['"]?\s*:[^\n]*/gm) ?? [];
	if (
		triggers.length !== 1 ||
		withoutComment(triggers[0]) !== "on: workflow_dispatch"
	) {
		throw new Error(`${mutationWorkflow}: use only on: workflow_dispatch`);
	}
	const steps = text.split(/^ {6}- /m).slice(1);
	if (
		!steps.some(
			(step) =>
				/^ {8}run: npx --no-install stryker run\b/m.test(step) &&
				/^ {8}continue-on-error: true$/m.test(step),
		)
	) {
		throw new Error(
			`${mutationWorkflow}: Stryker requires continue-on-error: true`,
		);
	}
	if (
		!steps.some(
			(step) =>
				/^(?:uses:|.+\n {8}uses:) actions\/upload-artifact@/u.test(step) &&
				/^ {10}name: mutation-report$/m.test(step) &&
				/^ {10}path: \S/m.test(step) &&
				/^ {10}if-no-files-found: error$/m.test(step),
		)
	) {
		throw new Error(`${mutationWorkflow}: upload a mutation-report artifact`);
	}
	if (
		!steps.some((step) => /\brun: [\s\S]*"\$GITHUB_STEP_SUMMARY"/u.test(step))
	) {
		throw new Error(
			`${mutationWorkflow}: write the score to $GITHUB_STEP_SUMMARY`,
		);
	}
}

console.log("Repository policy check passed");
