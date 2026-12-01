import { describe, expect, test } from "vitest";
import { MAX_UUID, NIL_UUID, UuidRegExp } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";
const upperUuid = "E86B3BB5-43B2-4A13-AF43-62AE79C5B081";

describe("uuid", () => {
	describe("UuidRegExp", () => {

		test(`is case-insensitive with the v flag`, () => {
			expect(UuidRegExp.flags).toContain("i");
			expect(UuidRegExp.flags).toContain("v");
		});

		test(`captures a lowercase uuid in the "uuid" group`, () => {
			expect(UuidRegExp.exec(uuid)?.groups?.uuid).toBe(uuid);
		});

		test(`matches uppercase input and preserves its case`, () => {
			expect(UuidRegExp.exec(upperUuid)?.groups?.uuid).toBe(upperUuid);
		});

		test(`the nil uuid matches via its own alternative`, () => {
			expect(UuidRegExp.exec(NIL_UUID)?.groups?.uuid).toBe(NIL_UUID);
		});

		test(`the max uuid matches via its own alternative`, () => {
			expect(UuidRegExp.exec(MAX_UUID)?.groups?.uuid).toBe(MAX_UUID);
		});

		test(`rejects version 0 (outside [1-8])`, () => {
			expect(UuidRegExp.exec("12345678-1234-0000-8000-123456789012")).toBeNull();
		});

		test(`rejects version 9`, () => {
			expect(UuidRegExp.exec("12345678-1234-9000-8000-123456789012")).toBeNull();
		});

		test(`rejects variant 0 (outside [89ab])`, () => {
			expect(UuidRegExp.exec("12345678-1234-4000-0000-123456789012")).toBeNull();
		});

		test(`"control" does not match`, () => {
			expect(UuidRegExp.exec("control")).toBeNull();
		});

	});
});
