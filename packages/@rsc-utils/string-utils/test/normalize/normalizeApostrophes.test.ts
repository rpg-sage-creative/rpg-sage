import { describe, expect, test } from "vitest";
import { normalizeApostrophes } from "../../build/index.js";

describe("normalize", () => {
	describe("normalizeApostrophes", () => {

		test(`left single quote U+2018 becomes '`, () => {
			expect(normalizeApostrophes("\u2018a")).toBe("'a");
		});

		test(`right single quote U+2019 becomes '`, () => {
			expect(normalizeApostrophes("a\u2019b")).toBe("a'b");
			expect(normalizeApostrophes("a\u2019b").codePointAt(1)).toBe(39);
		});

		test(`straight apostrophes are untouched: normalizeApostrophes("'") === "'"`, () => {
			expect(normalizeApostrophes("'")).toBe("'");
		});

		test(`mixed quotes convert only the curly ones: "\u2018a\u2019b'c" becomes "'a'b'c"`, () => {
			expect(normalizeApostrophes("\u2018a\u2019b'c")).toBe("'a'b'c");
		});

		test(`empty string returns empty string`, () => {
			expect(normalizeApostrophes("")).toBe("");
		});

	});
});
