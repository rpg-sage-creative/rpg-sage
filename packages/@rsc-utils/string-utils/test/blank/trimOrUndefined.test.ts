import { describe, expect, test } from "vitest";
import { trimOrUndefined } from "../../build/index.js";

describe("blank", () => {
	describe("trimOrUndefined", () => {

		test(`null becomes undefined`, () => {
			expect(trimOrUndefined(null)).toBeUndefined();
		});

		test(`undefined stays undefined`, () => {
			expect(trimOrUndefined(undefined)).toBeUndefined();
		});

		test(`empty string becomes undefined`, () => {
			expect(trimOrUndefined("")).toBeUndefined();
		});

		test(`spaces only becomes undefined`, () => {
			expect(trimOrUndefined("      ")).toBeUndefined();
		});

		test(`newline only becomes undefined`, () => {
			expect(trimOrUndefined("\n")).toBeUndefined();
		});

		test(`tab only becomes undefined`, () => {
			expect(trimOrUndefined("\t")).toBeUndefined();
		});

		test(`mixed whitespace "\\n\\t" becomes undefined`, () => {
			expect(trimOrUndefined("\n\t")).toBeUndefined();
		});

		test(`mixed whitespace "\\n \\t" becomes undefined`, () => {
			expect(trimOrUndefined("\n \t")).toBeUndefined();
		});

		test(`non-blank strings are trimmed: " bob " === "bob"`, () => {
			expect(trimOrUndefined(" bob ")).toBe("bob");
		});

		test(`"." is returned as-is after trimming`, () => {
			expect(trimOrUndefined(".")).toBe(".");
		});

		test(`" . " trims to "."`, () => {
			expect(trimOrUndefined(" . ")).toBe(".");
		});

	});
});
