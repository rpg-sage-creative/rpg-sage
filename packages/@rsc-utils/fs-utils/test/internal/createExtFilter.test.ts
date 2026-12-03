import { describe, expect, test } from "vitest";
import * as createExtFilterModule from "../../build/internal/createExtFilter.js";

// TYPING GAP: createExtFilter is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { createExtFilter } = createExtFilterModule as unknown as {
	createExtFilter:(ext:string) => (fileName:string) => boolean;
};

describe("fs", () => {
	describe("createExtFilter", () => {

		test(`matches names ending in the dotted extension`, () => {
			const json = createExtFilter("json");
			expect(json("one.json")).toBe(true);
		});

		test(`the extension match is case-insensitive`, () => {
			const json = createExtFilter("json");
			expect(json("ONE.JSON")).toBe(true);
		});

		test(`the dot is literal — a bare suffix without it does not match`, () => {
			const json = createExtFilter("json");
			expect(json("onejson")).toBe(false);
		});

		test(`multi-part extensions work (the dot is escaped, not wildcarded)`, () => {
			const testTs = createExtFilter("test.ts");
			expect(testTs("a.test.ts")).toBe(true);
			expect(testTs("a-testxts")).toBe(false);
		});

		test(`anchored to the end — mid-name matches do not count`, () => {
			const json = createExtFilter("json");
			expect(json("jsonFile.txt")).toBe(false);
		});

	});
});
