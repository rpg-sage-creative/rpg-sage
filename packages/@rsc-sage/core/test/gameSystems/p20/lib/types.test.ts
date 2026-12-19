import { describe, expect, test } from "vitest";
import { ProficiencyType, SizeType } from "../../../../build/gameSystems/p20/lib/types.js";

describe("types (p20 lib)", () => {

	describe("ProficiencyType", () => {

		test("pins the proficiency ladder values", () => {
			expect(ProficiencyType.PenalizedUntrained).toBe(-2);
			expect(ProficiencyType.Untrained).toBe(0);
			expect(ProficiencyType.Trained).toBe(2);
			expect(ProficiencyType.Expert).toBe(4);
			expect(ProficiencyType.Master).toBe(6);
			expect(ProficiencyType.Legendary).toBe(8);
		});

		test("QUIRK: PenalizedUntrained (-2) and Untrained (0) are distinct members — Proficiency.findByModifier(-2) returns the Untrained proficiency whose own modifier is 0", () => {
			expect(ProficiencyType.PenalizedUntrained).not.toBe(ProficiencyType.Untrained);
		});

		test("the ladder steps by 2 from Untrained", () => {
			expect(ProficiencyType.Trained - ProficiencyType.Untrained).toBe(2);
			expect(ProficiencyType.Expert - ProficiencyType.Trained).toBe(2);
			expect(ProficiencyType.Master - ProficiencyType.Expert).toBe(2);
			expect(ProficiencyType.Legendary - ProficiencyType.Master).toBe(2);
		});

	});

	describe("SizeType", () => {

		test("pins the size enum values", () => {
			expect(SizeType.Tiny).toBe(0);
			expect(SizeType.Small).toBe(1);
			expect(SizeType.Medium).toBe(2);
			expect(SizeType.Large).toBe(3);
			expect(SizeType.Huge).toBe(4);
		});

		test("DESIGN: Medium is the numeric default (2)", () => {
			expect(SizeType.Medium).toBe(2);
		});

		test("Tiny is 0 — a falsy enum value that parseSize's guard mishandles", () => {
			expect(SizeType.Tiny).toBe(0);
		});

	});

});