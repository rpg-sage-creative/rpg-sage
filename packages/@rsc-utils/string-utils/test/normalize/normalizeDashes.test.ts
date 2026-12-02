import { describe, expect, test } from "vitest";
import { normalizeDashes } from "../../build/index.js";

describe("normalize", () => {
	describe("normalizeDashes", () => {

		test(`n-dash U+2013 becomes -`, () => {
			expect(normalizeDashes("a\u2013b")).toBe("a-b");
		});

		test(`m-dash U+2014 becomes -`, () => {
			expect(normalizeDashes("a\u2014b")).toBe("a-b");
		});

		test(`hyphen-minus is untouched: normalizeDashes("a-b") === "a-b"`, () => {
			expect(normalizeDashes("a-b")).toBe("a-b");
		});

		test(`all dash kinds together: "a\u2013b\u2014c-d" becomes "a-b-c-d"`, () => {
			expect(normalizeDashes("a\u2013b\u2014c-d")).toBe("a-b-c-d");
		});

		test(`empty string returns empty string`, () => {
			expect(normalizeDashes("")).toBe("");
		});

	});
});
