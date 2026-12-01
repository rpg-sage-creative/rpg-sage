import { describe, expect, test } from "vitest";
import { convertRadix } from "../../build/internal/convertRadix.js";

describe("internal", () => {
	describe("convertRadix", () => {

		test(`convertRadix("ff", 16, 10) === "255"`, () => {
			expect(convertRadix("ff", 16, 10)).toBe("255");
		});

		test(`convertRadix("255", 10, 16) === "ff"`, () => {
			expect(convertRadix("255", 10, 16)).toBe("ff");
		});

		test(`convertRadix("z", 36, 16) === "23"`, () => {
			expect(convertRadix("z", 36, 16)).toBe("23");
		});

		test(`values longer than one chunk convert exactly (chunked via stringToBigInt)`, () => {
			expect(convertRadix("10000000000", 36, 10)).toBe("3656158440062976");
		});

		test(`base-10 to base-10 round-trips unchanged`, () => {
			expect(convertRadix("12345678901234567890", 10, 10)).toBe("12345678901234567890");
		});

		test(`empty input throws RangeError (NaN cannot become a BigInt)`, () => {
			expect(() => convertRadix("", 36, 10)).toThrow(RangeError);
		});

		test(`characters outside the source radix throw RangeError`, () => {
			expect(() => convertRadix("~", 36, 10)).toThrow(RangeError);
		});

		test(`quirk: target radix outside 2..36 throws — BigInt.toString validates the radix`, () => {
			expect(() => convertRadix("5", 10, 62)).toThrow(RangeError);
		});

	});
});
