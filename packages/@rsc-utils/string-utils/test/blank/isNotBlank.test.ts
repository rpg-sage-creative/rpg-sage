import { describe, expect, test } from "vitest";
import { isNotBlank } from "../../build/index.js";

describe("blank", () => {
	describe("isNotBlank", () => {

		test(`null is not non-blank`, () => {
			expect(isNotBlank(null)).toBe(false);
		});

		test(`undefined is not non-blank`, () => {
			expect(isNotBlank(undefined)).toBe(false);
		});

		test(`empty string is not non-blank`, () => {
			expect(isNotBlank("")).toBe(false);
		});

		test(`spaces only is not non-blank`, () => {
			expect(isNotBlank("      ")).toBe(false);
		});

		test(`newline only is not non-blank`, () => {
			expect(isNotBlank("\n")).toBe(false);
		});

		test(`tab only is not non-blank`, () => {
			expect(isNotBlank("\t")).toBe(false);
		});

		test(`mixed whitespace "\\n\\t" is not non-blank`, () => {
			expect(isNotBlank("\n\t")).toBe(false);
		});

		test(`mixed whitespace "\\n \\t" is not non-blank`, () => {
			expect(isNotBlank("\n \t")).toBe(false);
		});

		test(`"bob" is non-blank`, () => {
			expect(isNotBlank("bob")).toBe(true);
		});

		test(`"." is non-blank`, () => {
			expect(isNotBlank(".")).toBe(true);
		});

	});
});
