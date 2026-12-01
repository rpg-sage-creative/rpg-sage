import { describe, expect, test } from "vitest";
import { generateSnowflake, isSnowflake, NIL_SNOWFLAKE } from "../../build/index.js";

const did = "644942473315090434";

describe("snowflake", () => {
	describe("isSnowflake", () => {

		test(`isSnowflake(did) === true`, () => {
			expect(isSnowflake(did)).toBe(true);
		});

		test(`isSnowflake(generateSnowflake()) === true`, () => {
			expect(isSnowflake(generateSnowflake())).toBe(true);
		});

		test(`NIL_SNOWFLAKE is a snowflake (zeros are digits)`, () => {
			expect(isSnowflake(NIL_SNOWFLAKE)).toBe(true);
		});

		test(`accepts longer digit strings`, () => {
			expect(isSnowflake("12345678901234567")).toBe(true);
		});

		test(`rejects fewer than 16 digits`, () => {
			expect(isSnowflake("123456789012345")).toBe(false);
			expect(isSnowflake("1234567890")).toBe(false);
			expect(isSnowflake("00000")).toBe(false);
		});

		test(`rejects non-digit characters`, () => {
			expect(isSnowflake("control")).toBe(false);
			expect(isSnowflake(`${NIL_SNOWFLAKE}a`)).toBe(false);
		});

		test(`signs and exponents are not simple number strings`, () => {
			expect(isSnowflake("+1234567890123456")).toBe(false);
			expect(isSnowflake("1e500000000000000000000")).toBe(false);
		});

		test(`non-string values are false`, () => {
			for (const value of [null, undefined, NaN, 0] as unknown[]) {
				expect(isSnowflake(value as never)).toBe(false);
			}
		});

	});
});
