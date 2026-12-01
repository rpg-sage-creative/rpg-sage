import { describe, expect, test } from "vitest";
import { NIL_SNOWFLAKE, SnowflakeMatcher } from "../../build/index.js";

const snowflake = "1234567890123456";
const nilSnowflakes = "0".repeat(20);

describe("snowflake", () => {
	describe("SnowflakeMatcher", () => {

		describe("non-nil value", () => {

			const matcher = new SnowflakeMatcher(snowflake);

			test(`isValid and isNonNil are true; matchValue keeps the value`, () => {
				expect(matcher.isValid).toBe(true);
				expect(matcher.isNonNil).toBe(true);
				expect(matcher.matchValue).toBe(snowflake);
			});

			test(`toString returns the original value`, () => {
				expect(matcher.toString()).toBe(snowflake);
			});

			test(`matches the same string and itself`, () => {
				expect(matcher.matches(snowflake)).toBe(true);
				expect(matcher.matches(matcher)).toBe(true);
			});

			test(`does not match a different snowflake-shaped string (plain equality)`, () => {
				expect(matcher.matches("0" + snowflake)).toBe(false);
			});

			test(`does not match "control", nil, or nullish values`, () => {
				expect(matcher.matches("control")).toBe(false);
				expect(matcher.matches(NIL_SNOWFLAKE)).toBe(false);
				expect(matcher.matches(null)).toBe(false);
				expect(matcher.matches(undefined)).toBe(false);
			});

			test(`does not match a nil matcher (isNonNil differs)`, () => {
				expect(matcher.matches(new SnowflakeMatcher(NIL_SNOWFLAKE))).toBe(false);
			});

			test(`does not match an invalid matcher`, () => {
				expect(matcher.matches(new SnowflakeMatcher("control" as never))).toBe(false);
			});

		});

		describe("nil value", () => {

			const nilMatcher = new SnowflakeMatcher(NIL_SNOWFLAKE);

			test(`isValid is true (zeros are digits) but isNonNil is false; matchValue is NIL`, () => {
				expect(nilMatcher.isValid).toBe(true);
				expect(nilMatcher.isNonNil).toBe(false);
				expect(nilMatcher.matchValue).toBe(NIL_SNOWFLAKE);
			});

			test(`matches any all-zeros string, even longer than 16`, () => {
				expect(nilMatcher.matches(NIL_SNOWFLAKE)).toBe(true);
				expect(nilMatcher.matches(nilSnowflakes)).toBe(true);
			});

			test(`matches another nil matcher`, () => {
				expect(nilMatcher.matches(new SnowflakeMatcher(NIL_SNOWFLAKE))).toBe(true);
			});

			test(`does not match a non-nil snowflake`, () => {
				expect(nilMatcher.matches(snowflake)).toBe(false);
			});

		});

		describe("invalid value", () => {

			const invalid = new SnowflakeMatcher("control" as never);

			test(`isValid and isNonNil are false; matchValue falls back to NIL`, () => {
				expect(invalid.isValid).toBe(false);
				expect(invalid.isNonNil).toBe(false);
				expect(invalid.matchValue).toBe(NIL_SNOWFLAKE);
			});

			test(`matches nothing, including itself`, () => {
				expect(invalid.matches("control")).toBe(false);
				expect(invalid.matches(invalid)).toBe(false);
			});

		});

		describe("matchesAny", () => {

			const matcher = new SnowflakeMatcher(snowflake);

			test(`array form matches when any entry matches`, () => {
				expect(matcher.matchesAny(["control", snowflake])).toBe(true);
			});

			test(`variadic form matches when any argument matches`, () => {
				expect(matcher.matchesAny(snowflake, "control")).toBe(true);
			});

			test(`no values and no matches return false`, () => {
				expect(matcher.matchesAny()).toBe(false);
				expect(matcher.matchesAny([])).toBe(false);
				expect(matcher.matchesAny(["control"])).toBe(false);
			});

		});

		describe("from", () => {

			test(`from(string) wraps the string`, () => {
				expect(SnowflakeMatcher.from(snowflake).value).toBe(snowflake);
			});

			test(`from(matcher) unwraps its value`, () => {
				expect(SnowflakeMatcher.from(new SnowflakeMatcher(snowflake)).value).toBe(snowflake);
			});

			test(`from(undefined) produces a matcher with an undefined value`, () => {
				const matcher = SnowflakeMatcher.from(undefined);
				expect(matcher.value).toBeUndefined();
				expect(matcher.isValid).toBe(false);
			});

		});

	});
});
