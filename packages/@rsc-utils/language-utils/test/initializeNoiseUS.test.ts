import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import * as noiseUSModule from "../build/internal/noiseUS.js";
import { initializeNoiseUS, reduceNoiseUS } from "../build/index.js";

// TYPING GAP: getNoiseUS is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { getNoiseUS } = noiseUSModule as unknown as {
	getNoiseUS: () => Set<string>;
};

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/language-utils", relPath));
	}
	return resolve(relPath);
}

describe("initializeNoiseUS", () => {

	test(`the set is empty before initialization — reduceNoiseUS keeps every word`, () => {
		expect(getNoiseUS().size).toBe(0);
		expect(reduceNoiseUS(["a", "water"])).toStrictEqual(["a", "water"]);
	});

	test(`initializeNoiseUS loads the four fixture noise words and returns the set size`, () => {
		expect(initializeNoiseUS(resolvePath("./data/noiseUS.txt"))).toBe(4);
		expect(getNoiseUS().size).toBe(4);
	});

	test(`a second call short-circuits — returns 0 without reading any file`, () => {
		expect(getNoiseUS().size).toBe(4); // guard: set is populated, so 0 can only come from the early return
		expect(initializeNoiseUS("/does/not/exist.txt")).toBe(0);
	});

	test(`QUIRK: a second call ignores a different filePath — the first load wins`, () => {
		expect(initializeNoiseUS(resolvePath("./data/ukToUS.txt"))).toBe(0);
		expect(getNoiseUS().size).toBe(4);
	});

	test(`a missing data file is swallowed — init returns 0 and loads nothing`, () => {
		expect(initializeNoiseUS(resolvePath("./data/does-not-exist.txt"))).toBe(0);
		expect(getNoiseUS().size).toBe(4);
	});

});
