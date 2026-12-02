import { describe, expect, test } from "vitest";
import { isWrapped } from "../../build/index.js";

describe("wrap", () => {
	describe("isWrapped", () => {

		test(`isWrapped("(value)", "()") === true`, () => {
			expect(isWrapped("(value)", "()")).toBe(true);
		});

		test(`isWrapped("[value]", "[]") === true`, () => {
			expect(isWrapped("[value]", "[]")).toBe(true);
		});

		test(`multi-char even pair: isWrapped("[[value]]", "[[]]") === true`, () => {
			expect(isWrapped("[[value]]", "[[]]")).toBe(true);
		});

		test(`triple-nested pair: isWrapped("[[[value]]]", "[[[]]]") === true`, () => {
			expect(isWrapped("[[[value]]]", "[[[]]]")).toBe(true);
		});

		test(`odd single char: isWrapped("'value'", "'") === true`, () => {
			expect(isWrapped("'value'", "'")).toBe(true);
		});

		test(`even double char: isWrapped("'value'", "''") === true`, () => {
			expect(isWrapped("'value'", "''")).toBe(true);
		});

		test(`odd triple char: isWrapped("'''value'''", "'''") === true`, () => {
			expect(isWrapped("'''value'''", "'''")).toBe(true);
		});

		test(`odd multi-char right side is reversed: isWrapped("'|:value:|'", "'|:") === true`, () => {
			expect(isWrapped("'|:value:|'", "'|:")).toBe(true);
		});

		test(`the chars themselves are not wrapped (length must EXCEED left+right, so "()" vs "()" is false)`, () => {
			expect(isWrapped("()", "()")).toBe(false);
		});

		test(`unwrapped input is false: isWrapped("value", "()") === false`, () => {
			expect(isWrapped("value", "()")).toBe(false);
		});

		test(`multi-char even pair unwrapped is false: isWrapped("value", "[[]]") === false`, () => {
			expect(isWrapped("value", "[[]]")).toBe(false);
		});

		test(`triple-nested unwrapped is false: isWrapped("value", "[[[]]]") === false`, () => {
			expect(isWrapped("value", "[[[]]]")).toBe(false);
		});

		test(`odd single char unwrapped is false: isWrapped("value", "'") === false`, () => {
			expect(isWrapped("value", "'")).toBe(false);
		});

		test(`even double char unwrapped is false: isWrapped("value", "''") === false`, () => {
			expect(isWrapped("value", "''")).toBe(false);
		});

		test(`odd triple char unwrapped is false: isWrapped("value", "'''") === false`, () => {
			expect(isWrapped("value", "'''")).toBe(false);
		});

		test(`odd multi-char unwrapped is false: isWrapped("value", "'|:") === false`, () => {
			expect(isWrapped("value", "'|:")).toBe(false);
		});

		test(`empty chars returns false (guard runs before splitWrapChars, so no throw)`, () => {
			expect(isWrapped("(v)", "")).toBe(false);
		});

		test(`null is false`, () => {
			expect(isWrapped(null, "()")).toBe(false);
		});

	});
});
