import { describe, expect, test } from "vitest";
import { generateSnowflake, generateUuid, isValidId, NIL_SNOWFLAKE } from "../build/index.js";

const maxUuid = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";
const minUuid = "00000000-0000-0000-0000-000000000000";
const did = "644942473315090434";

describe("id", () => {
	describe("isValidId", () => {

		describe("valid ids", () => {

			test(`isValidId(uuid) === true`, () => {
				expect(isValidId(uuid)).toBe(true);
			});

			test(`isValidId(did) === true`, () => {
				expect(isValidId(did)).toBe(true);
			});

			test(`a freshly generated snowflake is valid`, () => {
				expect(isValidId(generateSnowflake())).toBe(true);
			});

			test(`a freshly generated uuid is valid`, () => {
				expect(isValidId(generateUuid())).toBe(true);
			});

		});

		describe("nil and max ids are not valid", () => {

			test(`isValidId(NIL_SNOWFLAKE) === false`, () => {
				expect(isValidId(NIL_SNOWFLAKE)).toBe(false);
			});

			test(`isValidId(minUuid) === false`, () => {
				expect(isValidId(minUuid)).toBe(false);
			});

			test(`isValidId(maxUuid) === false (non-nil, but explicitly excluded)`, () => {
				expect(isValidId(maxUuid)).toBe(false);
			});

		});

		describe("invalid input", () => {

			test(`isValidId("bob") === false`, () => {
				expect(isValidId("bob")).toBe(false);
			});

			test(`isValidId("") === false`, () => {
				expect(isValidId("")).toBe(false);
			});

			test(`non-string values are all false`, () => {
				for (const value of [null, undefined, NaN, 0, {}, []] as unknown[]) {
					expect(isValidId(value as never)).toBe(false);
				}
			});

		});

	});
});
