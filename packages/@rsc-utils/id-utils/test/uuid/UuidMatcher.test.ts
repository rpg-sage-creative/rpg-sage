import { describe, expect, test } from "vitest";
import { generateUuid, MAX_UUID, NIL_UUID, UuidMatcher, type UUID } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";
// toUpperCase() returns plain string; the value is still a valid UUID shape.
const upperUuid = uuid.toUpperCase() as UUID;

describe("uuid", () => {
	describe("UuidMatcher", () => {

		describe("non-nil value", () => {

			const matcher = new UuidMatcher(uuid);

			test(`isValid and isNonNil are true; matchValue keeps the value`, () => {
				expect(matcher.isValid).toBe(true);
				expect(matcher.isNonNil).toBe(true);
				expect(matcher.matchValue).toBe(uuid);
			});

			test(`toString returns the original value`, () => {
				expect(matcher.toString()).toBe(uuid);
			});

			test(`matches the same string and itself`, () => {
				expect(matcher.matches(uuid)).toBe(true);
				expect(matcher.matches(matcher)).toBe(true);
			});

			test(`does not match a different uuid, "control", or nullish values`, () => {
				expect(matcher.matches(generateUuid())).toBe(false);
				expect(matcher.matches("control")).toBe(false);
				expect(matcher.matches(null)).toBe(false);
				expect(matcher.matches(undefined)).toBe(false);
			});

			test(`does not match a nil matcher (isNonNil differs)`, () => {
				expect(matcher.matches(new UuidMatcher(NIL_UUID))).toBe(false);
			});

		});

		describe("uppercase value is folded to lowercase for comparison", () => {

			const upperMatcher = new UuidMatcher(upperUuid);

			test(`isValid is true and matchValue is lowercased`, () => {
				expect(upperMatcher.isValid).toBe(true);
				expect(upperMatcher.matchValue).toBe(uuid);
			});

			test(`matches both the uppercase and lowercase forms`, () => {
				expect(upperMatcher.matches(upperUuid)).toBe(true);
				expect(upperMatcher.matches(uuid)).toBe(true);
			});

		});

		describe("nil value", () => {

			const nilMatcher = new UuidMatcher(NIL_UUID);

			test(`isValid is true but isNonNil is false; matchValue is NIL`, () => {
				expect(nilMatcher.isValid).toBe(true);
				expect(nilMatcher.isNonNil).toBe(false);
				expect(nilMatcher.matchValue).toBe(NIL_UUID);
			});

			test(`matches the nil string and another nil matcher, not MAX`, () => {
				expect(nilMatcher.matches(NIL_UUID)).toBe(true);
				expect(nilMatcher.matches(new UuidMatcher(NIL_UUID))).toBe(true);
				expect(nilMatcher.matches(MAX_UUID)).toBe(false);
			});

			test(`does not match a non-nil uuid`, () => {
				expect(nilMatcher.matches(uuid)).toBe(false);
			});

		});

		describe("max value is treated as non-nil for matching", () => {

			const maxMatcher = new UuidMatcher(MAX_UUID);

			test(`isValid and isNonNil are both true (only isValidId excludes MAX)`, () => {
				expect(maxMatcher.isValid).toBe(true);
				expect(maxMatcher.isNonNil).toBe(true);
			});

			test(`matches the max string`, () => {
				expect(maxMatcher.matches(MAX_UUID)).toBe(true);
			});

		});

		describe("invalid value", () => {

			const invalid = new UuidMatcher("control" as never);

			test(`isValid and isNonNil are false; matchValue falls back to NIL`, () => {
				expect(invalid.isValid).toBe(false);
				expect(invalid.isNonNil).toBe(false);
				expect(invalid.matchValue).toBe(NIL_UUID);
			});

			test(`matches nothing, including itself`, () => {
				expect(invalid.matches("control")).toBe(false);
				expect(invalid.matches(invalid)).toBe(false);
			});

		});

		describe("matchesAny", () => {

			const matcher = new UuidMatcher(uuid);

			test(`array form matches when any entry matches`, () => {
				expect(matcher.matchesAny(["control", uuid])).toBe(true);
			});

			test(`variadic form matches when any argument matches`, () => {
				expect(matcher.matchesAny(uuid, "control")).toBe(true);
			});

			test(`no values and no matches return false`, () => {
				expect(matcher.matchesAny()).toBe(false);
				expect(matcher.matchesAny([])).toBe(false);
				expect(matcher.matchesAny(["control"])).toBe(false);
			});

		});

		describe("from", () => {

			test(`from(string) wraps the string`, () => {
				expect(UuidMatcher.from(uuid).value).toBe(uuid);
			});

			test(`from(matcher) unwraps its value`, () => {
				expect(UuidMatcher.from(new UuidMatcher(uuid)).value).toBe(uuid);
			});

			test(`from(undefined) produces a matcher with an undefined value`, () => {
				const matcher = UuidMatcher.from(undefined);
				expect(matcher.value).toBeUndefined();
				expect(matcher.isValid).toBe(false);
			});

		});

	});
});
