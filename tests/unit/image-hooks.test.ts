import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Regression test for the TM-08 review finding: the deploy runner and the
// backup timer invoke `migrate.sh` and `snapshot.sh` by name inside the
// runtime image, so the image must expose both scripts on PATH with an
// executable mode that does not depend on checkout file modes.
const root = fileURLToPath(new URL("../../", import.meta.url));
const dockerfile = readFileSync(`${root}Dockerfile`, "utf8");
const runtime =
	dockerfile
		.split(/^[ \t]*FROM[ \t]+/im)
		.at(-1)
		?.replace(/\\\r?\n/g, " ") ?? "";

describe("runtime image deploy hooks", () => {
	it("ships migrate.sh and snapshot.sh in the repository", () => {
		for (const name of ["migrate.sh", "snapshot.sh"]) {
			expect(existsSync(`${root}src/scripts/${name}`)).toBe(true);
		}
	});

	it("copies the hooks into the image with an executable mode", () => {
		expect(runtime).toMatch(/^COPY --chmod=0755 src\/scripts \.\/scripts$/m);
	});

	it("exposes the hooks on PATH so they run by name", () => {
		expect(runtime).toMatch(/^ENV PATH="\/app\/scripts:\$\{PATH\}"$/m);
	});
});

describe("TM-10: read-only preview runtime image", () => {
	it("AC (a): omits TM_DB_PATH from the final stage ENV", () => {
		expect(runtime).not.toMatch(/^[ \t]*ENV[ \t]+.*\bTM_DB_PATH(?:[ \t=]|$)/im);
	});

	it("AC (a): does not create /data in the final stage", () => {
		expect(runtime).not.toMatch(
			/^[ \t]*RUN[ \t]+.*\b(?:mkdir|install)\b.*[ \t"']\/data(?=[/"'\s]|$)/im,
		);
		expect(runtime).not.toMatch(
			/^[ \t]*(?:WORKDIR|VOLUME)\b.*[ \t"']\/data(?=[/"'\s]|$)/im,
		);
	});
});
