import { describe, expect, test } from "vitest";
import { normalizeQuotes } from "../../build/index.js";

describe("normalize", () => {
	describe("normalizeQuotes", () => {

		test(`left double quote U+201C becomes "`, () => {
			expect(normalizeQuotes("\u201Ca")).toBe('"a');
		});

		test(`right double quote U+201D becomes "`, () => {
			expect(normalizeQuotes("a\u201D")).toBe('a"');
			expect(normalizeQuotes("a\u201D").codePointAt(1)).toBe(34);
		});

		test(`straight quotes are untouched and only curly ones convert`, () => {
			expect(normalizeQuotes("\u201Ca\u201Db\"c")).toBe("\"a\"b\"c");
		});

		test(`single curly quotes are NOT converted (that is normalizeApostrophes' job)`, () => {
			expect(normalizeQuotes("\u2018a\u2019")).toBe("\u2018a\u2019");
		});

		test(`empty string returns empty string`, () => {
			expect(normalizeQuotes("")).toBe("");
		});

	});
});
