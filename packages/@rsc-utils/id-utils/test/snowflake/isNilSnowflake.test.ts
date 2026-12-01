import { describe, expect, test } from "vitest";
import { generateSnowflake, isNilSnowflake, NIL_SNOWFLAKE } from "../../build/index.js";

const did = "644942473315090434";

describe("snowflake", () => {
	describe("isNilSnowflake", () => {

		test(`isNilSnowflake(NIL_SNOWFLAKE) === true`, () => {
			expect(isNilSnowflake(NIL_SNOWFLAKE)).toBe(true);
		});

		test(`accepts longer runs of zeros too (legacy data with non-standard length)`, () => {
			expect(isNilSnowflake("0".repeat(20))).toBe(true);
		});

		test(`rejects fewer than 16 zeros`, () => {
			expect(isNilSnowflake("00000")).toBe(false);
			expect(isNilSnowflake("0".repeat(15))).toBe(false);
		});

		test(`isNilSnowflake(did) === false`, () => {
			expect(isNilSnowflake(did)).toBe(false);
		});

		test(`isNilSnowflake(generateSnowflake()) === false`, () => {
			expect(isNilSnowflake(generateSnowflake())).toBe(false);
		});

		test(`rejects non-numeric and short numeric strings`, () => {
			expect(isNilSnowflake("1234567890")).toBe(false);
			expect(isNilSnowflake("control")).toBe(false);
		});

		test(`rejects nil-shaped values with a letter`, () => {
			expect(isNilSnowflake(`${NIL_SNOWFLAKE}a`)).toBe(false);
		});

		test(`non-string values are false`, () => {
			for (const value of [null, undefined, NaN, 0] as unknown[]) {
				expect(isNilSnowflake(value as never)).toBe(false);
			}
		});

	});
});
