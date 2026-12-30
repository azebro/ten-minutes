import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("the image ships runtime dependencies and serves port 3000 as node", (t) => {
	const [build, runtime, ...extra] = read("Dockerfile")
		.split(/^FROM /m)
		.slice(1);
	t.assert.deepEqual(extra, []);
	for (const stage of [build, runtime]) {
		t.assert.match(stage, /^node:24\.22\.3-bookworm-slim(?: AS \w+)?$/m);
	}
	t.assert.match(build, /^RUN npm ci --ignore-scripts\b/m);
	t.assert.match(build, /^RUN npm run build$/m);
	t.assert.match(build, /^RUN npm prune --omit=dev --ignore-scripts\b/m);
	t.assert.match(
		runtime,
		/^COPY --from=build \/app\/node_modules \.\/node_modules$/m,
	);
	t.assert.match(runtime, /^COPY --from=build \/app\/dist \.\/dist$/m);
	t.assert.match(runtime, /^COPY LICENSE THIRD_PARTY_NOTICES\.md \.\/$/m);
	t.assert.deepEqual(runtime.match(/^USER .+$/gm), ["USER node"]);
	t.assert.deepEqual(runtime.match(/^EXPOSE .+$/gm), ["EXPOSE 3000"]);
	t.assert.match(runtime, /^CMD \["node", "dist\/server\/main\.js"\]$/m);
	const context = read(".dockerignore").trim().split(/\r?\n/);
	t.assert.equal(context[0], "*");
	t.assert.deepEqual(context.slice(1).sort(), [
		"!LICENSE",
		"!THIRD_PARTY_NOTICES.md",
		"!package-lock.json",
		"!package.json",
		"!src/",
		"!src/**",
		"!test-config/",
		"!test-config/**",
	]);
});

test("Compose persists notes in a node-owned volume and binds only loopback", (t) => {
	const compose = read("deploy/compose.yaml");
	t.assert.match(compose, /127\.0\.0\.1:3000:3000/);
	t.assert.match(compose, /TM_DB_PATH: \/app\/data\/ten-minutes\.db/);
	t.assert.match(compose, /ten-minutes-data:\/app\/data/);
	t.assert.match(
		read("Dockerfile"),
		/^RUN mkdir -p \/app\/data && chown node:node \/app\/data$/m,
	);
	t.assert.match(compose, /fetch\('http:\/\/127\.0\.0\.1:3000\/health'\)/);
	t.assert.doesNotMatch(compose, /external:|edge|\$\{IMAGE\}/);
});

test("the Image workflow runs the Docker tests on the image it built and rejects skips", (t) => {
	const workflow = read(".github/workflows/image.yml");
	t.assert.match(workflow, /^ {2}pull_request:$/m);
	t.assert.match(workflow, /^ {2}push:\n {4}branches: \[main\]$/m);
	const steps = workflow.split(/^ {6}- /m).slice(1);
	const built = steps.findIndex((step) => /run: docker build /.test(step));
	const image = /--tag (\S+) \.$/m.exec(steps[built])?.[1];
	t.assert.ok(image, "the workflow must build a tagged image");
	const tested = steps.findIndex((step) => /playwright test /.test(step));
	t.assert.ok(tested > built, "the tests must run after the image is built");
	const tests = steps[tested];
	t.assert.match(tests, /--grep "Docker volume\|built Linux runtime image"/);
	t.assert.match(tests, /^ {10}TM08_DOCKER: "1"$/m);
	for (const name of ["TM08_IMAGE", "TM10_IMAGE"]) {
		t.assert.match(tests, new RegExp(`^ {10}${name}: ${image}$`, "m"));
	}
	// Playwright exits 0 when tests are skipped, so the step counts the passes.
	t.assert.match(tests, /report\.match\(\/"status": "passed"\/g\)/);
	t.assert.match(tests, /if \(passed !== 6 \|\| skipped\) process\.exit\(1\);/);
});

test("CI builds on hosted runners without Factory credentials or deployment", (t) => {
	for (const name of ["checks", "image", "mutation"]) {
		const workflow = read(`.github/workflows/${name}.yml`);
		t.assert.match(workflow, /runs-on: ubuntu-latest/);
		t.assert.doesNotMatch(
			workflow,
			/self-hosted|factory|secrets\.|production-build|azurecr\.io/,
		);
	}
	const image = read(".github/workflows/image.yml");
	t.assert.match(image, /docker build --build-arg APP_NAME=ten-minutes/);
	t.assert.doesNotMatch(image, /docker (?:push|login)|packages: write/);
});
