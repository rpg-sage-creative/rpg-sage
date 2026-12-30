import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { readRepo } from "../build/index.js";

const repoPath = resolve(".");

// the exact contract readPackages implements: manifest-bearing dirs only, keyed and sorted by package.json name
function scopeNames(scopeDir: string) {
	return readdirSync(scopeDir)
		.filter(dirName => existsSync(`${scopeDir}/${dirName}/package.json`))
		.map(dirName => JSON.parse(readFileSync(`${scopeDir}/${dirName}/package.json`, "utf8")).name)
		.filter(name => !!name) // mirrors the readPackages identity rule — a nameless manifest is not a package
		.sort();
}

describe("readRepo", () => {

	test(`package is reduced to name and version — the multi-field root manifest collapses to two keys`, async () => {
		const pkg = JSON.parse(readFileSync("package.json", "utf8"));
		expect(Object.keys(pkg).length).toBeGreaterThan(2); // guard: the root manifest really is multi-field
		const repo = await readRepo(repoPath);
		expect(repo?.package).toStrictEqual({ name: pkg.name, version: pkg.version });
	});

	test(`branch and commit read live — hash is 40 hex and branch is a single line`, async () => {
		const repo = await readRepo(repoPath);
		expect(repo?.branch).toBeTruthy();
		expect(repo?.commit?.hash).toMatch(/^[0-9a-f]{40}$/);
	});

	test(`build is undefined at the monorepo root — there is no ./build directory, only per-package builds`, async () => {
		const repo = await readRepo(repoPath);
		expect(repo?.build).toBe(undefined);
	});

	test(`QUIRK: each scope reads exactly its manifest-bearing directories sorted by name — a directory without package.json is silently skipped`, async () => {
		const repo = await readRepo(repoPath);
		expect(repo?.rscUtils.map(pkg => pkg.name)).toStrictEqual(scopeNames("packages/@rsc-utils"));
		expect(repo?.rscSage.map(pkg => pkg.name)).toStrictEqual(scopeNames("packages/@rsc-sage"));
		expect(repo?.rscApps.map(pkg => pkg.name)).toStrictEqual(scopeNames("packages/@rsc-apps"));
		expect(repo?.rscChat.map(pkg => pkg.name)).toStrictEqual(scopeNames("packages/@rsc-chat"));
		expect(repo?.rscTools.map(pkg => pkg.name)).toStrictEqual(scopeNames("tools/@rsc-tools")); // the one scope that reads tools/, not packages/
		// the silent skip, demonstrated on a fixture so the pin never depends on live scaffold dirs:
		const dir = mkdtempSync(join(tmpdir(), "git-utils-"));
		try {
			writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "fixture", version: "0.0.0" }));
			mkdirSync(join(dir, "packages/@rsc-chat/with-manifest"), { recursive: true });
			writeFileSync(join(dir, "packages/@rsc-chat/with-manifest/package.json"), JSON.stringify({ name: "@fixture/with-manifest", version: "0.0.0" }));
			mkdirSync(join(dir, "packages/@rsc-chat/no-manifest"), { recursive: true }); // no package.json — invisible to the scope read
			const fixture = await readRepo(dir);
			expect(fixture?.rscChat.map(pkg => pkg.name)).toStrictEqual(["@fixture/with-manifest"]);
			expect(readdirSync(join(dir, "packages/@rsc-chat")).length).toBe(2); // the dir exists on disk but is not read
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test(`each listed package is reduced to name and version — extra manifest fields are dropped for scoped packages`, async () => {
		const repo = await readRepo(repoPath);
		for (const pkg of repo?.rscUtils ?? []) {
			expect(Object.keys(pkg).sort()).toStrictEqual(["name", "version"]);
		}
	});

	test(`a path without a package.json resolves undefined — readRepo gates the whole read on the manifest`, async () => {
		expect(await readRepo("/does/not/exist")).toBe(undefined);
	});

	test(`a malformed package.json resolves undefined — the decodeJson throw is caught inside the fs callback, not around readFile`, async () => {
		const dir = mkdtempSync(join(tmpdir(), "git-utils-")); // a try/catch around readFile itself would NOT catch this: the callback throws on a later tick
		try {
			writeFileSync(join(dir, "package.json"), "{oops");
			expect(await readRepo(dir)).toBe(undefined);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test(`the gate requires a name — a nameless package.json resolves undefined like any missing manifest`, async () => {
		const dir = mkdtempSync(join(tmpdir(), "git-utils-"));
		try {
			writeFileSync(join(dir, "package.json"), JSON.stringify({ description: "no name here" }));
			expect(await readRepo(dir)).toBe(undefined);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test(`QUIRK: the gate checks name only — a named manifest without version still resolves data with version undefined`, async () => {
		const dir = mkdtempSync(join(tmpdir(), "git-utils-"));
		try {
			writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "nameless-version" }));
			const repo = await readRepo(dir);
			expect(repo?.package).toStrictEqual({ name: "nameless-version", version: undefined });
			expect(repo?.branch).toBe(undefined); // plain temp dir, not a git repo — the gate says nothing about git
			expect(repo?.rscUtils).toStrictEqual([]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

});
