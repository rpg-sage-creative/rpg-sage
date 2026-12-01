import { describe, expect, test } from "vitest";
import { compressId, decompressId, NIL_SNOWFLAKE, NIL_UUID } from "../build/index.js";

const did = "644942473315090434";
const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";
const maxUuid = "ffffffff-ffff-ffff-ffff-ffffffffffff";

describe("id", () => {
	describe("decompressId", () => {

		describe("snowflake", () => {

			test(`decompressId(compressed did) restores the original digits`, () => {
				expect(decompressId("4wed0y0iluki")).toBe(did);
			});

			test(`decompressId(compressed did, 16) honors an explicit radix`, () => {
				expect(decompressId("8f34bc32e820002", 16)).toBe(did);
			});

			test(`decompressId("0") pads out to NIL_SNOWFLAKE (documented empty-snowflake case)`, () => {
				expect(decompressId("0")).toBe(NIL_SNOWFLAKE);
			});

			test(`decompressId("z") parses to 35 but fails Snowflake validation`, () => {
				expect(decompressId("z")).toBeUndefined();
			});

			test(`decompressId("g") is valid base 36 (16) yet too short to be a Snowflake`, () => {
				expect(decompressId("g")).toBeUndefined();
			});

		});

		describe("uuid", () => {

			test(`decompressId(compressed uuid) restores the original segments`, () => {
				expect(decompressId("1shkfcl-dde-emr-ymb-12gkwjqoap")).toBe(uuid);
			});

			test(`decompressId(compressed maxUuid) restores the original segments`, () => {
				expect(decompressId("1z141z3-1ekf-1ekf-1ekf-2rrvthnxtr")).toBe(maxUuid);
			});

			test(`padded garbage segments fail UUID validation and return undefined`, () => {
				expect(decompressId("z-z-z-z-z")).toBeUndefined();
			});

		});

		describe("round-trips", () => {

			test(`decompressId(compressId(did)) === did`, () => {
				expect(decompressId(compressId(did)!)).toBe(did);
			});

			test(`decompressId(compressId(NIL_SNOWFLAKE)) === NIL_SNOWFLAKE`, () => {
				expect(decompressId(compressId(NIL_SNOWFLAKE)!)).toBe(NIL_SNOWFLAKE);
			});

			test(`decompressId(compressId(uuid)) === uuid`, () => {
				expect(decompressId(compressId(uuid)!)).toBe(uuid);
			});

			test(`decompressId(compressId(maxUuid)) === maxUuid`, () => {
				expect(decompressId(compressId(maxUuid)!)).toBe(maxUuid);
			});

			test(`decompressId(compressId(NIL_UUID)) === NIL_UUID (segments pad back to full width)`, () => {
				expect(decompressId(compressId(NIL_UUID)!)).toBe(NIL_UUID);
			});

			test(`compression is strictly shorter than the original for every fixture`, () => {
				const fixtures = [did, NIL_SNOWFLAKE, uuid, maxUuid] as const;
				for (const value of fixtures) {
					expect(compressId(value).length).toBeLessThan(value.length);
				}
			});

		});

		describe("nil input", () => {

			test(`decompressId(undefined) returns undefined`, () => {
				expect(decompressId(undefined)).toBeUndefined();
			});

			test(`decompressId("") returns undefined (falsy guard)`, () => {
				expect(decompressId("")).toBeUndefined();
			});

		});

	});
});
