import { describe, expect, test } from "vitest";
import { generateUuid, isMaxUuid, MAX_UUID, NIL_UUID } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";

describe("uuid", () => {
	describe("isMaxUuid", () => {

		test(`isMaxUuid(MAX_UUID) === true`, () => {
			expect(isMaxUuid(MAX_UUID)).toBe(true);
		});

		test(`isMaxUuid(NIL_UUID) === false`, () => {
			expect(isMaxUuid(NIL_UUID)).toBe(false);
		});

		test(`isMaxUuid(uuid) === false`, () => {
			expect(isMaxUuid(uuid)).toBe(false);
			expect(isMaxUuid(generateUuid())).toBe(false);
		});

		test(`quirk: uppercase max is rejected (strict equality against the lowercase constant)`, () => {
			expect(isMaxUuid(MAX_UUID.toUpperCase())).toBe(false);
		});

		test(`"control" and non-strings are false`, () => {
			expect(isMaxUuid("control")).toBe(false);
			for (const value of [null, undefined, NaN] as unknown[]) {
				expect(isMaxUuid(value as never)).toBe(false);
			}
		});

	});
});
