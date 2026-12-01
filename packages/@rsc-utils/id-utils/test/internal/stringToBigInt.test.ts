import * as stringToBigIntModule from "../../build/internal/stringToBigInt.js";
import { describe, expect, test } from "vitest";

// TYPING GAP: stringToBigInt is @internal, so stripInternal drops it from the emitted .d.ts (export {}) — but the runtime export remains.
const { stringToBigInt } = stringToBigIntModule as unknown as { stringToBigInt: (value: string, radix: number) => bigint };

describe("internal", () => {
	describe("stringToBigInt", () => {

		describe("single chunk (length <= 10)", () => {

			test(`stringToBigInt("f", 16) === 15n`, () => {
				expect(stringToBigInt("f", 16)).toBe(15n);
			});

			test(`stringToBigInt("ff", 16) === 255n`, () => {
				expect(stringToBigInt("ff", 16)).toBe(255n);
			});

			test(`a full 10-char chunk parses in one piece`, () => {
				expect(stringToBigInt("zzzzzzzzzz", 36).toString()).toBe("3656158440062975");
			});

		});

		describe("multi-chunk (length > 10)", () => {

			test(`an 11-char value splits into a leading 1-char chunk plus one full chunk`, () => {
				// equals 36^10 exactly — the radix**10 factor stays precise for every supported radix (< 2^53)
				expect(stringToBigInt("10000000000", 36).toString()).toBe("3656158440062976");
			});

			test(`a 20-digit decimal reassembles exactly`, () => {
				expect(stringToBigInt("12345678901234567890", 10).toString()).toBe("12345678901234567890");
			});

		});

		describe("invalid input throws (unreachable via the public API's falsy guard)", () => {

			test(`empty string parses to NaN and BigInt() throws RangeError`, () => {
				expect(() => stringToBigInt("", 36)).toThrow(RangeError);
			});

			test(`a character outside the radix parses to NaN and throws RangeError`, () => {
				expect(() => stringToBigInt("~", 36)).toThrow(RangeError);
			});

		});

	});
});
