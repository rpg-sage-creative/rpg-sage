import { describe, expect, test } from "vitest";
import { isBlank } from "../../build/index.js";

describe("blank", () => {
	describe("isBlank", () => {

		test(`null is blank`, () => {
			expect(isBlank(null)).toBe(true);
		});

		test(`undefined is blank`, () => {
			expect(isBlank(undefined)).toBe(true);
		});

		test(`empty string is blank`, () => {
			expect(isBlank("")).toBe(true);
		});

		test(`spaces only is blank`, () => {
			expect(isBlank("      ")).toBe(true);
		});

		test(`newline only is blank`, () => {
			expect(isBlank("\n")).toBe(true);
		});

		test(`tab only is blank`, () => {
			expect(isBlank("\t")).toBe(true);
		});

		test(`mixed whitespace "\\n\\t" is blank`, () => {
			expect(isBlank("\n\t")).toBe(true);
		});

		test(`mixed whitespace "\\n \\t" is blank`, () => {
			expect(isBlank("\n \t")).toBe(true);
		});

		test(`"bob" is not blank`, () => {
			expect(isBlank("bob")).toBe(false);
		});

		test(`"." is not blank`, () => {
			expect(isBlank(".")).toBe(false);
		});

	});
});
