import { describe, expect, test } from "vitest";
import { splitChars, splitWrapChars } from "../../build/index.js";

describe("wrap", () => {
	describe("splitWrapChars", () => {

		test(`even chars split in half: splitWrapChars("()") === { left:"(", right:")" }`, () => {
			expect(splitWrapChars("()")).toStrictEqual({ left:"(", right:")" });
		});

		test(`multi-char even pairs: splitWrapChars("[[]]") === { left:"[[", right:"]]" }`, () => {
			expect(splitWrapChars("[[]]")).toStrictEqual({ left:"[[", right:"]]" });
		});

		test(`odd chars are used whole as left and reversed as right: splitWrapChars("_*~") === { left:"_*~", right:"~*_" }`, () => {
			expect(splitWrapChars("_*~")).toStrictEqual({ left:"_*~", right:"~*_" });
		});

		test(`single char becomes both sides: splitWrapChars("'") === { left:"'", right:"'" }`, () => {
			expect(splitWrapChars("'")).toStrictEqual({ left:"'", right:"'" });
		});

		test(`empty string throws TypeError (must be a non-blank string)`, () => {
			expect(() => splitWrapChars("")).toThrow(TypeError);
			expect(() => splitWrapChars("")).toThrow(/non-blank string/);
		});

		test(`whitespace-only chars throw TypeError too`, () => {
			expect(() => splitWrapChars("   ")).toThrow(TypeError);
		});

		test(`splitChars is the deprecated alias and refers to the same function`, () => {
			expect(splitChars).toBe(splitWrapChars);
		});

	});
});
