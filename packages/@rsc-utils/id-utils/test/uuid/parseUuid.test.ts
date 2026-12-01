import { describe, expect, test } from "vitest";
import { generateUuid, MAX_UUID, NIL_UUID, parseUuid } from "../../build/index.js";

const uuid = generateUuid();

describe("uuid", () => {
	describe("parseUuid", () => {

		test(`parses a bare uuid`, () => {
			expect(parseUuid(uuid)).toBe(uuid);
		});

		test(`extracts a uuid embedded in JSON`, () => {
			expect(parseUuid(`{"id":"${uuid}"}`)).toBe(uuid);
		});

		test(`uppercase input is lowercased`, () => {
			expect(parseUuid(uuid.toUpperCase())).toBe(uuid);
		});

		test(`NIL_UUID and MAX_UUID parse via their regex alternatives`, () => {
			expect(parseUuid(NIL_UUID)).toBe(NIL_UUID);
			expect(parseUuid(MAX_UUID)).toBe(MAX_UUID);
		});

		test(`a snowflake string does not parse`, () => {
			expect(parseUuid("1234567890123456")).toBeUndefined();
		});

		test(`"control" returns undefined`, () => {
			expect(parseUuid("control")).toBeUndefined();
		});

		test(`nil input returns undefined`, () => {
			expect(parseUuid(undefined)).toBeUndefined();
			expect(parseUuid(null)).toBeUndefined();
		});

	});
});
