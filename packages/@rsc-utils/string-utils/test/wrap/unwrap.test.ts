import { describe, expect, test } from "vitest";
import { unwrap } from "../../build/index.js";

describe("wrap", () => {
	describe("unwrap", () => {

		test(`unwrap("(value)", "()") === "value"`, () => {
			expect(unwrap("(value)", "()")).toBe("value");
		});

		test(`unwrap("[value]", "[]") === "value"`, () => {
			expect(unwrap("[value]", "[]")).toBe("value");
		});

		test(`multi-char even pair: unwrap("[[value]]", "[[]]") === "value"`, () => {
			expect(unwrap("[[value]]", "[[]]")).toBe("value");
		});

		test(`triple-nested pair: unwrap("[[[value]]]", "[[[]]]") === "value"`, () => {
			expect(unwrap("[[[value]]]", "[[[]]]")).toBe("value");
		});

		test(`odd single char unwraps both sides: unwrap("'value'", "'") === "value"`, () => {
			expect(unwrap("'value'", "'")).toBe("value");
		});

		test(`even double char: unwrap("'value'", "''") === "value"`, () => {
			expect(unwrap("'value'", "''")).toBe("value");
		});

		test(`odd triple char: unwrap("'''value'''", "'''") === "value"`, () => {
			expect(unwrap("'''value'''", "'''")).toBe("value");
		});

		test(`odd multi-char right side is reversed: unwrap("'|:value:|'", "'|:") === "value"`, () => {
			expect(unwrap("'|:value:|'", "'|:")).toBe("value");
		});

		test(`unwraps multiple layers in one call: unwrap("((v))", "()") === "v" (loop quirk)`, () => {
			expect(unwrap("((v))", "()")).toBe("v");
		});

		test(`partial wrapping is left alone: unwrap("(v", "()") === "(v"`, () => {
			expect(unwrap("(v", "()")).toBe("(v");
		});

		test(`empty chars returns the input unchanged (guard runs before splitWrapChars, so no throw)`, () => {
			expect(unwrap("(v)", "")).toBe("(v)");
		});

		test(`null is returned as-is`, () => {
			expect(unwrap(null, "()")).toBeNull();
		});

		test(`undefined is returned as-is`, () => {
			expect(unwrap(undefined, "()")).toBeUndefined();
		});

	});
});
