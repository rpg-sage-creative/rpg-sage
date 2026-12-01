import { describe, expect, test } from "vitest";
import { generateUuid, MAX_UUID, NIL_UUID, orNilUuid } from "../../build/index.js";

const uuid = "e86b3bb5-43b2-4a13-af43-62ae79c5b081";

describe("uuid", () => {
	describe("orNilUuid", () => {

		test(`a valid lowercase uuid passes through`, () => {
			expect(orNilUuid(uuid)).toBe(uuid);
		});

		test(`a freshly generated uuid passes through`, () => {
			const value = generateUuid();
			expect(orNilUuid(value)).toBe(value);
		});

		test(`uppercase input is lowercased (strict result)`, () => {
			expect(orNilUuid(uuid.toUpperCase())).toBe(uuid);
		});

		test(`NIL_UUID passes through as NIL`, () => {
			expect(orNilUuid(NIL_UUID)).toBe(NIL_UUID);
		});

		test(`MAX_UUID passes through (it is a valid uuid)`, () => {
			expect(orNilUuid(MAX_UUID)).toBe(MAX_UUID);
		});

		test(`invalid strings return NIL`, () => {
			expect(orNilUuid("control")).toBe(NIL_UUID);
			expect(orNilUuid("644942473315090434")).toBe(NIL_UUID);
		});

		test(`nil input returns NIL`, () => {
			expect(orNilUuid(undefined)).toBe(NIL_UUID);
			expect(orNilUuid(null)).toBe(NIL_UUID);
		});

	});
});
