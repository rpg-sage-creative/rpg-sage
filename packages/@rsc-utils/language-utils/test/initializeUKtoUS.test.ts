import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import * as ukToUSModule from "../build/internal/ukToUS.js";
import { initializeUKtoUS, oneToUS } from "../build/index.js";

// TYPING GAP: getUKtoUS and hasUKtoUS are @internal, so stripInternal drops them from the emitted .d.ts (export {}) — but the runtime exports remain.
const { getUKtoUS, hasUKtoUS } = ukToUSModule as unknown as {
	getUKtoUS: () => Map<string, string>,
	hasUKtoUS: (uk?: string | null) => boolean,
};

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/language-utils", relPath));
	}
	return resolve(relPath);
}

describe("initializeUKtoUS", () => {

	test(`the map is empty before initialization — oneToUS("colour") passes through`, () => {
		expect(getUKtoUS().size).toBe(0);
		expect(oneToUS("colour")).toBe("colour");
	});

	test(`initializeUKtoUS returns 1716 — the "//" comment line is skipped and never enters the map`, () => {
		const count = initializeUKtoUS(resolvePath("./data/ukToUS.txt"));
		expect(count).toBe(1716);
		const commentKey = "// flyer / flier\tflier / flyer";
		expect(getUKtoUS().has(commentKey)).toBe(false);
	});

	test(`a second call short-circuits — returns 0 without reading any file`, () => {
		expect(getUKtoUS().size).toBe(1716); // guard: map is populated, so 0 can only come from the early return
		expect(initializeUKtoUS("/does/not/exist.txt")).toBe(0);
	});

	test(`QUIRK: a second call ignores a different filePath — the first load wins`, () => {
		const count = initializeUKtoUS(resolvePath("./data/noiseUS.txt"));
		expect(count).toBe(0);
		expect(getUKtoUS().size).toBe(1716);
	});

	test(`hasUKtoUS is false for the comment-line key — comments never enter the map`, () => {
		const commentKey = "// flyer / flier\tflier / flyer";
		expect(hasUKtoUS(commentKey)).toBe(false);
		expect(oneToUS(commentKey)).toBe(commentKey); // unmapped terms fall through to passthrough
	});

	test(`the first fixture pair loads — "accessorise" converts to "accessorize"`, () => {
		expect(oneToUS("accessorise")).toBe("accessorize");
	});

});
