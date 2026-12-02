import { describe, expect, test } from "vitest";
import { getBuildInfo } from "../build/index.js";

// DESIGN NOTE: live-repo integration style (same as git-utils pins) — readRepo(".") reads the
// monorepo root package.json and runs real git commands. Values that change with every commit
// (hash, subject) are pinned by shape; stable repo facts are pinned exactly.

describe("getBuildInfo", () => {

	test(`getBuildInfo() resolves the monorepo root: name "rpg-sage" and a semver version`, async () => {
		const info = await getBuildInfo();
		expect(info.name).toBe("rpg-sage");
		expect(info.version).toMatch(/^\d+\.\d+\.\d+$/);
	});

	test(`getBuildInfo() resolves branch and a 40-hex commit hash from the live repo`, async () => {
		const info = await getBuildInfo();
		expect(info.branch).toMatch(/\S/);
		expect(info.commit).toMatch(/^[0-9a-f]{40}$/);
	});

	test(`getBuildInfo() resolves a non-empty commitSubject and the live git author (fallback "RPG Sage Creative, LLC" only applies when aName is missing)`, async () => {
		const info = await getBuildInfo();
		expect(info.commitSubject).toMatch(/\S/);
		expect(info.author).toMatch(/\S/);
	});

	test(`QUIRK: commitDate is the RELATIVE string from readRepo ("3 days ago"), not an ISO date — the field name misleads`, async () => {
		const info = await getBuildInfo();
		expect(info.commitDate).toMatch(/ ago$/);
	});

	test(`DESIGN: buildTs falls back to 0 and buildDate to the sentinel "2022-08-22-0000" when readRepo finds no <repo>/build — absent at the monorepo root`, async () => {
		const info = await getBuildInfo();
		expect(info.buildTs).toBe(0);
		expect(info.buildDate).toBe("2022-08-22-0000");
	});

	test(`getBuildInfo().rscLibs lists every @rsc-utils package with name and version`, async () => {
		const info = await getBuildInfo();
		expect(info.rscLibs.length).toBeGreaterThanOrEqual(20);
		for (const lib of info.rscLibs) {
			expect(lib.name).toMatch(/^@rsc-utils\//);
			expect(lib.version).toMatch(/^\d+\.\d+\.\d+$/);
		}
	});

	test(`getBuildInfo() never rejects — readRepo failures are swallowed by .catch(noop) into the full fallback shape`, async () => {
		const info = await getBuildInfo();
		expect(info).toBeDefined();
	});

});
