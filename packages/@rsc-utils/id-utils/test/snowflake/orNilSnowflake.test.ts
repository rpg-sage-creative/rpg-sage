import { describe, expect, test } from "vitest";
import { generateSnowflake, NIL_SNOWFLAKE, orNilSnowflake } from "../../build/index.js";

const did = "644942473315090434";

describe("snowflake", () => {
	describe("orNilSnowflake", () => {

		test(`a valid non-nil snowflake passes through`, () => {
			expect(orNilSnowflake(did)).toBe(did);
		});

		test(`a freshly generated snowflake passes through`, () => {
			const snowflake = generateSnowflake();
			expect(orNilSnowflake(snowflake)).toBe(snowflake);
		});

		test(`NIL_SNOWFLAKE is not non-nil, so it returns NIL anyway`, () => {
			expect(orNilSnowflake(NIL_SNOWFLAKE)).toBe(NIL_SNOWFLAKE);
		});

		test(`longer runs of zeros return NIL`, () => {
			expect(orNilSnowflake("0".repeat(20))).toBe(NIL_SNOWFLAKE);
		});

		test(`short numeric strings return NIL`, () => {
			expect(orNilSnowflake("1234567890")).toBe(NIL_SNOWFLAKE);
		});

		test(`non-numeric strings return NIL`, () => {
			expect(orNilSnowflake("control")).toBe(NIL_SNOWFLAKE);
		});

		test(`nil input returns NIL`, () => {
			expect(orNilSnowflake(undefined)).toBe(NIL_SNOWFLAKE);
			expect(orNilSnowflake(null)).toBe(NIL_SNOWFLAKE);
		});

	});
});
