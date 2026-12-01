import { describe, expect, test } from "vitest";
import { generateSnowflake, isNonNilSnowflake, NIL_SNOWFLAKE } from "../../build/index.js";

const did = "644942473315090434";

describe("snowflake", () => {
	describe("isNonNilSnowflake", () => {

		test(`isNonNilSnowflake(did) === true`, () => {
			expect(isNonNilSnowflake(did)).toBe(true);
		});

		test(`accepts snowflakes longer than 16 digits`, () => {
			expect(isNonNilSnowflake("12345678901234567")).toBe(true);
		});

		test(`isNonNilSnowflake(generateSnowflake()) === true`, () => {
			expect(isNonNilSnowflake(generateSnowflake())).toBe(true);
		});

		test(`rejects NIL_SNOWFLAKE (negative lookahead on all-zeros)`, () => {
			expect(isNonNilSnowflake(NIL_SNOWFLAKE)).toBe(false);
		});

		test(`rejects longer runs of zeros too`, () => {
			expect(isNonNilSnowflake("0".repeat(20))).toBe(false);
		});

		test(`rejects short numeric strings`, () => {
			expect(isNonNilSnowflake("1234567890")).toBe(false);
			expect(isNonNilSnowflake("00000")).toBe(false);
		});

		test(`rejects non-numeric strings`, () => {
			expect(isNonNilSnowflake("control")).toBe(false);
		});

		test(`non-string values are false`, () => {
			for (const value of [null, undefined, NaN, 0] as unknown[]) {
				expect(isNonNilSnowflake(value as never)).toBe(false);
			}
		});

	});
});
