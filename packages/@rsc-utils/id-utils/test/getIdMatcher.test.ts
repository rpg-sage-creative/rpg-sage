import { describe, expect, test } from "vitest";
import { getIdMatcher, SnowflakeMatcher, UuidMatcher } from "../build/index.js";

const snowflake = "1234567890123456";
const uuid = "1b6ace60-64cf-4a52-ab74-db0349655157";

describe("id", () => {
	describe("getIdMatcher", () => {

		describe("snowflake input", () => {

			test(`returns a SnowflakeMatcher`, () => {
				expect(getIdMatcher(snowflake)).toBeInstanceOf(SnowflakeMatcher);
			});

			test(`matches itself and the original value, not other ids`, () => {
				const matcher = getIdMatcher(snowflake);
				expect(matcher.matches(snowflake)).toBe(true);
				expect(matcher.matches(matcher)).toBe(true);
				expect(matcher.matches(uuid)).toBe(false);
			});

		});

		describe("uuid input", () => {

			test(`returns a UuidMatcher`, () => {
				expect(getIdMatcher(uuid)).toBeInstanceOf(UuidMatcher);
			});

			test(`matches itself and the original value, not other ids`, () => {
				const matcher = getIdMatcher(uuid);
				expect(matcher.matches(uuid)).toBe(true);
				expect(matcher.matches(matcher)).toBe(true);
				expect(matcher.matches(snowflake)).toBe(false);
			});

		});

		describe("invalid input returns an inert matcher", () => {

			test(`fields report invalid with the original value preserved`, () => {
				const matcher = getIdMatcher("bob");
				expect(matcher).not.toBeInstanceOf(SnowflakeMatcher);
				expect(matcher).not.toBeInstanceOf(UuidMatcher);
				expect(matcher.isNonNil).toBe(false);
				expect(matcher.isValid).toBe(false);
				expect(matcher.matchValue).toBe("");
				expect(matcher.value).toBe("bob");
				expect(matcher.toString()).toBe("bob");
			});

			test(`matches nothing, including itself`, () => {
				const matcher = getIdMatcher("bob");
				expect(matcher.matches(snowflake)).toBe(false);
				expect(matcher.matches(uuid)).toBe(false);
				expect(matcher.matches(matcher)).toBe(false);
				expect(matcher.matchesAny([snowflake, uuid])).toBe(false);
				expect(matcher.matchesAny(snowflake, uuid)).toBe(false);
			});

			test(`matches every invalid value as false`, () => {
				const matcher = getIdMatcher("bob");
				for (const value of [null, undefined, NaN, Infinity, true, -1, 0, 1, {}, [], new Map(), new Set(), new Date()] as unknown[]) {
					expect(matcher.matches(value as never)).toBe(false);
				}
			});

		});

		describe("nil input", () => {

			test(`getIdMatcher(undefined) keeps toString/value undefined and matches nothing`, () => {
				const matcher = getIdMatcher(undefined);
				expect(matcher.isValid).toBe(false);
				expect(matcher.value).toBeUndefined();
				expect(matcher.toString()).toBeUndefined();
				expect(matcher.matches(snowflake)).toBe(false);
			});

			test(`getIdMatcher("") takes the falsy branch and preserves ""`, () => {
				const matcher = getIdMatcher("");
				expect(matcher.isValid).toBe(false);
				expect(matcher.value).toBe("");
				expect(matcher.toString()).toBe("");
			});

		});

	});
});
