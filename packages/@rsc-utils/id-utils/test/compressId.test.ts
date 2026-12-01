import { describe, expect, test } from "vitest";
import { compressId, NIL_SNOWFLAKE, NIL_UUID } from "../build/index.js";

const did = "644942473315090434";
const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";
const maxUuid = "ffffffff-ffff-ffff-ffff-ffffffffffff";

describe("id", () => {
	describe("compressId", () => {

		describe("snowflake", () => {

			test(`compressId(did) compresses base-10 digits to base 36`, () => {
				expect(compressId(did)).toBe("4wed0y0iluki");
			});

			test(`compressId(did, 16) honors an explicit radix`, () => {
				expect(compressId(did, 16)).toBe("8f34bc32e820002");
			});

			test(`compressId(NIL_SNOWFLAKE) collapses to "0"`, () => {
				expect(compressId(NIL_SNOWFLAKE)).toBe("0");
			});

		});

		describe("uuid", () => {

			test(`compressId(uuid) compresses each dash-separated segment (hex → base 36)`, () => {
				expect(compressId(uuid)).toBe("1shkfcl-dde-emr-ymb-12gkwjqoap");
			});

			test(`compressId(maxUuid) compresses each segment too`, () => {
				expect(compressId(maxUuid)).toBe("1z141z3-1ekf-1ekf-1ekf-2rrvthnxtr");
			});

			test(`NIL_UUID compresses each dash-separated segment to "0" ("0-0-0-0-0")`, () => {
				expect(compressId(NIL_UUID)).toBe("0-0-0-0-0");
			});

		});

		describe("nil input", () => {

			test(`compressId(undefined) returns undefined`, () => {
				expect(compressId(undefined)).toBeUndefined();
			});

			test(`compressId("") returns undefined (falsy guard)`, () => {
				expect(compressId("" as never)).toBeUndefined();
			});

		});

		describe("invalid input returns undefined", () => {

			test(`compressId("bob") returns undefined — input is validated as Snowflake or UUID`, () => {
				expect(compressId("bob" as never)).toBeUndefined();
			});

			test(`quirk: radix outside 2..36 throws — BigInt.toString validates the radix`, () => {
				expect(() => compressId(did, 62)).toThrow(RangeError);
			});

		});

	});
});
