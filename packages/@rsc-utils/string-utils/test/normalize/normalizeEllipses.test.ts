import { describe, expect, test } from "vitest";
import { normalizeEllipses } from "../../build/index.js";

describe("normalize", () => {
	describe("normalizeEllipses", () => {

		test(`ellipsis U+2026 becomes three dots: "a…b" becomes "a...b"`, () => {
			expect(normalizeEllipses("a…b")).toBe("a...b");
			expect(normalizeEllipses("a\u2026b")).toBe("a...b");
		});

		test(`three literal dots are untouched (and not re-expanded): "a...b" stays "a...b"`, () => {
			expect(normalizeEllipses("a...b")).toBe("a...b");
		});

		test(`empty string returns empty string`, () => {
			expect(normalizeEllipses("")).toBe("");
		});

	});
});
