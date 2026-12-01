import { describe, expect, test } from "vitest";
import { generateUuid, isNilUuid, MAX_UUID, NIL_UUID } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";

describe("uuid", () => {
	describe("isNilUuid", () => {

		test(`isNilUuid(NIL_UUID) === true`, () => {
			expect(isNilUuid(NIL_UUID)).toBe(true);
		});

		test(`isNilUuid(MAX_UUID) === false`, () => {
			expect(isNilUuid(MAX_UUID)).toBe(false);
		});

		test(`isNilUuid(uuid) === false`, () => {
			expect(isNilUuid(uuid)).toBe(false);
			expect(isNilUuid(generateUuid())).toBe(false);
		});

		test(`a near-miss (one digit short) is not nil`, () => {
			expect(isNilUuid("00000000-0000-0000-0000-00000000000")).toBe(false);
		});

		test(`"control" and non-strings are false`, () => {
			expect(isNilUuid("control")).toBe(false);
			for (const value of [null, undefined, NaN] as unknown[]) {
				expect(isNilUuid(value as never)).toBe(false);
			}
		});

	});
});
