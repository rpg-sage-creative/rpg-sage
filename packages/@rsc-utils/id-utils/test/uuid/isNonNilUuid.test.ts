import { describe, expect, test } from "vitest";
import { generateUuid, isNonNilUuid, MAX_UUID, NIL_UUID } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";

describe("uuid", () => {
	describe("isNonNilUuid", () => {

		test(`isNonNilUuid(uuid) === true`, () => {
			expect(isNonNilUuid(uuid)).toBe(true);
		});

		test(`a freshly generated uuid is non-nil`, () => {
			expect(isNonNilUuid(generateUuid())).toBe(true);
		});

		test(`uppercase input validates too`, () => {
			expect(isNonNilUuid(uuid.toUpperCase())).toBe(true);
		});

		test(`quirk: MAX_UUID counts as non-nil (isValidId excludes it separately)`, () => {
			expect(isNonNilUuid(MAX_UUID)).toBe(true);
		});

		test(`isNonNilUuid(NIL_UUID) === false`, () => {
			expect(isNonNilUuid(NIL_UUID)).toBe(false);
		});

		test(`"control" and non-strings are false`, () => {
			expect(isNonNilUuid("control")).toBe(false);
			for (const value of [null, undefined, NaN] as unknown[]) {
				expect(isNonNilUuid(value as never)).toBe(false);
			}
		});

	});
});
