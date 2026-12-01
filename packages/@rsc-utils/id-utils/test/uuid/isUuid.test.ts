import { describe, expect, test } from "vitest";
import { generateUuid, isUuid, MAX_UUID, NIL_UUID } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";

describe("uuid", () => {
	describe("isUuid", () => {

		test(`isUuid(uuid) === true`, () => {
			expect(isUuid(uuid)).toBe(true);
		});

		test(`a freshly generated uuid is valid`, () => {
			expect(isUuid(generateUuid())).toBe(true);
		});

		test(`uppercase input is accepted regardless of case`, () => {
			expect(isUuid(uuid.toUpperCase())).toBe(true);
		});

		test(`NIL_UUID and MAX_UUID are both valid uuids`, () => {
			expect(isUuid(NIL_UUID)).toBe(true);
			expect(isUuid(MAX_UUID)).toBe(true);
		});

		test(`a snowflake is not a uuid`, () => {
			expect(isUuid("644942473315090434")).toBe(false);
		});

		test(`"control" and non-strings are false`, () => {
			expect(isUuid("control")).toBe(false);
			for (const value of [null, undefined, NaN] as unknown[]) {
				expect(isUuid(value as never)).toBe(false);
			}
		});

	});
});
