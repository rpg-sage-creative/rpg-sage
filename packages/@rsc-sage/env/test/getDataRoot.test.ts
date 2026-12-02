import { afterAll, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDataRoot } from "../build/index.js";

// TYPING GAP: setDataRoot is @internal — stripped from the emitted .d.ts (including the barrel
// re-export) but still exported at runtime. This file's scratch-root seam reaches it via cast.
import * as dataRootModule from "../build/index.js";

const { setDataRoot } = dataRootModule as unknown as { setDataRoot: (dataPath: string) => string };

const scratch = mkdtempSync(join(tmpdir(), "env-getDataRoot-"));
const scratch2 = mkdtempSync(join(tmpdir(), "env-getDataRoot-b-"));

afterAll(() => {
	rmSync(scratch, { recursive:true, force:true });
	rmSync(scratch2, { recursive:true, force:true });
});

describe("setDataRoot", () => {

	test(`getDataRoot() throws "Environment Variable Missing: dataRoot" before any root is set`, () => {
		expect(getDataRoot).toThrow("Environment Variable Missing: dataRoot");
	});

	test(`QUIRK: setDataRoot("/does/not/exist") is silently ignored — the existsSync validator fails, no error is raised, and getDataRoot() still throws while no root has been set`, () => {
		expect(() => setDataRoot("/does/not/exist")).toThrow("Environment Variable Missing: dataRoot");
	});

	test(`setDataRoot(scratch) returns the scratch root and getDataRoot() === scratch`, () => {
		expect(setDataRoot(scratch)).toBe(scratch);
		expect(getDataRoot()).toBe(scratch);
	});

	test(`DESIGN: setDataRoot clears previously cached joined paths — after switching to scratch2, getDataRoot("a", "c") re-derives under the new root instead of returning a stale scratch path`, () => {
		setDataRoot(scratch);
		expect(getDataRoot("a", "c")).toBe(join(scratch, "a", "c")); // caches childPath "c" -> <scratch>/a/c
		setDataRoot(scratch2); // pathMap.clear() wipes "c" and the root
		expect(getDataRoot()).toBe(scratch2);
		expect(getDataRoot("a", "c")).toBe(join(scratch2, "a", "c")); // fresh derive — the stale scratch/"a"/"c" cache is gone
		setDataRoot(scratch); // restore the root for the getDataRoot describe below
	});

	test(`DESIGN: a failed setDataRoot leaves the cache intact — the existsSync validator gates the clear, so getDataRoot() keeps its current root`, () => {
		expect(setDataRoot("/does/not/exist")).toBe(scratch); // validator fails: no clear, no set — returns the current root
		expect(getDataRoot()).toBe(scratch);
	});

});

describe("getDataRoot", () => {

	test(`getDataRoot("sub") joins the root and CREATES the missing dir (mkdirSync recursive)`, () => {
		const sub = getDataRoot("sub");
		expect(sub).toBe(join(scratch, "sub"));
		expect(existsSync(sub)).toBe(true);
	});

	test(`getDataRoot(["a", "b"]) flattens array paths through join(): <scratch>/a/b`, () => {
		const ab = getDataRoot(["a", "b"]);
		expect(ab).toBe(join(scratch, "a", "b"));
		expect(existsSync(ab)).toBe(true);
	});

	test(`getDataRoot("sub") is cached — the second call returns the same path without re-walking`, () => {
		expect(getDataRoot("sub")).toBe(join(scratch, "sub"));
	});

	test(`DESIGN: childPath is cached under the composite join(dataPath, childPath) key — getDataRoot("b", "c") derives <scratch>/b/c fresh instead of colliding with the earlier a/c`, () => {
		expect(getDataRoot("a", "c")).toBe(join(scratch, "a", "c"));
		const bc = getDataRoot("b", "c");
		expect(bc).toBe(join(scratch, "b", "c")); // fresh derive — the old childPath-only key returned <scratch>/a/c here
		expect(existsSync(join(scratch, "b"))).toBe(true); // _getDataPath("b") created the dataPath…
		expect(existsSync(bc)).toBe(false); // …but childPath is never mkdir'd
	});

	test(`getDataRoot("a", ["c", "d"]) flattens array childPath like dataPath: <scratch>/a/c/d`, () => {
		expect(getDataRoot("a", ["c", "d"])).toBe(join(scratch, "a", "c", "d"));
	});

	test(`getDataRoot(["e", "f"], ["g"]) flattens both array args: <scratch>/e/f/g`, () => {
		expect(getDataRoot(["e", "f"], ["g"])).toBe(join(scratch, "e", "f", "g"));
	});

	test(`getDataRoot("boolpath") with no childPath falls through to _getDataPath — falsy second args are dropped, and the dir is created`, () => {
		const boolPath = getDataRoot("boolpath");
		expect(boolPath).toBe(join(scratch, "boolpath"));
		expect(existsSync(boolPath)).toBe(true);
	});

	test(`QUIRK: an empty argv pair \`dataRoot=""\` parses to a null value and is skipped — the cached scratch root keeps getDataRoot() working`, () => {
		process.argv.push(`dataRoot=""`);
		expect(getDataRoot()).toBe(scratch);
		process.argv = process.argv.filter(arg => !arg.startsWith("dataRoot="));
	});

});
