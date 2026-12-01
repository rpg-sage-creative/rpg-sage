import { describe, expect, test } from "vitest";
import { generateSnowflake, NIL_SNOWFLAKE, parseSnowflake } from "../../build/index.js";

const short = "123456789012345";
const min = "1234567890123456";
const id = generateSnowflake();

describe("snowflake", () => {
	describe("parseSnowflake", () => {

		describe("bare ids", () => {

			test(`parses a snowflake-shaped string`, () => {
				expect(parseSnowflake(min)).toBe(min);
			});

			test(`parses a freshly generated snowflake`, () => {
				expect(parseSnowflake(id)).toBe(id);
			});

			test(`NIL_SNOWFLAKE parses to itself (zeros are digits)`, () => {
				expect(parseSnowflake(NIL_SNOWFLAKE)).toBe(NIL_SNOWFLAKE);
			});

			test(`captures all digits of a longer run, not just 16`, () => {
				expect(parseSnowflake("12345678901234567")).toBe("12345678901234567");
			});

		});

		describe("discord mentions", () => {

			test(`extracts the id from a channel mention`, () => {
				expect(parseSnowflake(`<#${id}>`)).toBe(id);
			});

			test(`extracts the id from a role mention`, () => {
				expect(parseSnowflake(`<@&${id}>`)).toBe(id);
			});

			test(`extracts the id from a user mention`, () => {
				expect(parseSnowflake(`<@${id}>`)).toBe(id);
			});

		});

		describe("no match", () => {

			test(`too short returns undefined`, () => {
				expect(parseSnowflake(short)).toBeUndefined();
			});

			test(`"control" returns undefined`, () => {
				expect(parseSnowflake("control")).toBeUndefined();
			});

			test(`word boundaries intentionally block ids embedded in longer alphanumeric runs`, () => {
				expect(parseSnowflake(`abc${min}def`)).toBeUndefined();
			});

			test(`nil input returns undefined`, () => {
				expect(parseSnowflake(undefined)).toBeUndefined();
				expect(parseSnowflake(null)).toBeUndefined();
			});

		});

	});
});
