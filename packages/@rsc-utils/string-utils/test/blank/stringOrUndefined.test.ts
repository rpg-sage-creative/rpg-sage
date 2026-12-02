import { describe, expect, test } from "vitest";
import { stringOrUndefined } from "../../build/index.js";

describe("blank", () => {
	describe("stringOrUndefined", () => {

		test(`null becomes undefined`, () => {
			expect(stringOrUndefined(null)).toBeUndefined();
		});

		test(`undefined stays undefined`, () => {
			expect(stringOrUndefined(undefined)).toBeUndefined();
		});

		test(`empty string becomes undefined`, () => {
			expect(stringOrUndefined("")).toBeUndefined();
		});

		test(`spaces only becomes undefined`, () => {
			expect(stringOrUndefined("      ")).toBeUndefined();
		});

		test(`newline only becomes undefined`, () => {
			expect(stringOrUndefined("\n")).toBeUndefined();
		});

		test(`tab only becomes undefined`, () => {
			expect(stringOrUndefined("\t")).toBeUndefined();
		});

		test(`mixed whitespace "\\n\\t" becomes undefined`, () => {
			expect(stringOrUndefined("\n\t")).toBeUndefined();
		});

		test(`mixed whitespace "\\n \\t" becomes undefined`, () => {
			expect(stringOrUndefined("\n \t")).toBeUndefined();
		});

		// why is this a quirk? (below notes trimOrUndefined)
		test(`non-blank strings are returned as-is, untrimmed: "bob " === "bob " (quirk)`, () => {
			expect(stringOrUndefined("bob ")).toBe("bob ");
		});

		test(`"." is returned as-is`, () => {
			expect(stringOrUndefined(".")).toBe(".");
		});

		test(`" . " keeps its edge spaces (only trimOrUndefined trims)`, () => {
			expect(stringOrUndefined(" .")).toBe(" .");
		});

	});
});
