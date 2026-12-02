import { describe, expect, test } from "vitest";
import { normalizeAscii } from "../../build/index.js";

describe("normalize", () => {
	describe("normalizeAscii", () => {

		test(`by default every normalizer runs: "\u2018\u201C\u2013…\u2014" becomes "'\\"-...-"`, () => {
			expect(normalizeAscii("\u2018\u201C\u2013…\u2014")).toBe("'\"-...-");
		});

		test(`apostrophes:false leaves curly single quotes alone: "\u2018x\u2019" is returned unchanged`, () => {
			expect(normalizeAscii("\u2018x\u2019", { apostrophes:false })).toBe("\u2018x\u2019");
		});

		test(`dashes:false leaves m/n-dashes alone while other flags still run`, () => {
			expect(normalizeAscii("a\u2013b…c", { dashes:false })).toBe("a\u2013b...c");
		});

		test(`ellipses:false leaves the ellipsis character alone`, () => {
			expect(normalizeAscii("a…b", { ellipses:false })).toBe("a…b");
		});

		test(`quotes:false leaves curly double quotes alone`, () => {
			expect(normalizeAscii("\u201Ca\u201D", { quotes:false })).toBe("\u201Ca\u201D");
		});

		test(`empty string returns empty string (the if(text) guard skips all work)`, () => {
			expect(normalizeAscii("")).toBe("");
		});

		test(`works as a map callback; the index and array args are ignored`, () => {
			expect(["\u2018x\u2019", "a\u2013b"].map(normalizeAscii)).toStrictEqual(["'x'", "a-b"]);
		});

		test(`works as a forEach callback without throwing`, () => {
			expect(() => ["\u2018x\u2019"].forEach(normalizeAscii)).not.toThrow();
		});

	});
});
