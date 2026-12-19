import { describe, expect, test } from "vitest";
import { toModifier } from "../../../build/gameSystems/utils/toModifier.js";

describe("toModifier", () => {

	test("formats a positive number with a plus sign", () => {
		expect(toModifier(5)).toBe("+5");
	});

	test("formats a negative number with a minus sign", () => {
		expect(toModifier(-3)).toBe("-3");
	});

	test("DESIGN: zero is formatted with a plus sign", () => {
		expect(toModifier(0)).toBe("+0");
	});

	test("spaced option inserts a space between the sign and the number", () => {
		expect(toModifier(5, true)).toBe("+ 5");
		expect(toModifier(-3, true)).toBe("- 3");
	});

	test("uses an ASCII hyphen-minus, not the unicode minus sign", () => {
		expect(toModifier(-3)).toBe("-3");
		expect(toModifier(-3).includes("\u2212")).toBe(false);
	});

	test("non-integer values keep their decimals", () => {
		expect(toModifier(2.5)).toBe("+2.5");
	});

});