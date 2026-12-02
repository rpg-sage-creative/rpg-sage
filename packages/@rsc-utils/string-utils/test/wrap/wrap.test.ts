import { describe, expect, test } from "vitest";
import { wrap } from "../../build/index.js";

describe("wrap", () => {
	describe("wrap", () => {

		test(`wrap("value", "()") === "(value)"`, () => {
			expect(wrap("value", "()")).toBe("(value)");
		});

		test(`wrap("value", "[]") === "[value]"`, () => {
			expect(wrap("value", "[]")).toBe("[value]");
		});

		test(`multi-char even pair: wrap("value", "[[]]") === "[[value]]"`, () => {
			expect(wrap("value", "[[]]")).toBe("[[value]]");
		});

		test(`triple-nested pair: wrap("value", "[[[]]]") === "[[[value]]]"`, () => {
			expect(wrap("value", "[[[]]]")).toBe("[[[value]]]");
		});

		test(`odd single char wraps on both sides: wrap("value", "'") === "'value'"`, () => {
			expect(wrap("value", "'")).toBe("'value'");
		});

		test(`even double char splits to one quote per side: wrap("value", "''") === "'value'"`, () => {
			expect(wrap("value", "''")).toBe("'value'");
		});

		test(`odd triple char uses all three on each side: wrap("value", "'''") === "'''value'''"`, () => {
			expect(wrap("value", "'''")).toBe("'''value'''");
		});

		test(`odd multi-char right side is reversed: wrap("value", "'|:") === "'|:value:|'"`, () => {
			expect(wrap("value", "'|:")).toBe("'|:value:|'");
		});

		test(`empty chars returns the input unwrapped (guard runs before splitWrapChars, so no throw)`, () => {
			expect(wrap("v", "")).toBe("v");
		});

		test(`null is returned as-is`, () => {
			expect(wrap(null, "()")).toBeNull();
		});

		test(`undefined is returned as-is`, () => {
			expect(wrap(undefined, "()")).toBeUndefined();
		});

	});
});
