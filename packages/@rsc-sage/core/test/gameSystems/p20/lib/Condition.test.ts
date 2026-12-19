import { describe, expect, test } from "vitest";
import { Condition } from "../../../../build/gameSystems/p20/lib/Condition.js";

describe("Condition", () => {

	describe("condition lists", () => {

		test("ValuedConditions are the valued (numeric) conditions", () => {
			expect(Condition.ValuedConditions).toContain("frightened");
			expect(Condition.ValuedConditions).toContain("dying");
			expect(Condition.ValuedConditions).toContain("wounded");
		});

		test("ToggledConditions are the on/off conditions", () => {
			expect(Condition.ToggledConditions).toContain("blinded");
			expect(Condition.ToggledConditions).toContain("off-guard");
			expect(Condition.ToggledConditions).toContain("unconscious");
		});

		test("QUIRK: the valued list misspells 'stupefied' as 'stupified'", () => {
			expect(Condition.ValuedConditions).toContain("stupified");
			expect(Condition.ValuedConditions).not.toContain("stupefied");
		});

		test("the two lists do not overlap", () => {
			for (const condition of Condition.ValuedConditions) {
				expect(Condition.ToggledConditions).not.toContain(condition);
			}
		});

	});

	describe("isConditionKey", () => {

		test("without a 'which' argument it returns the condition kind", () => {
			expect(Condition.isConditionKey("frightened")).toBe("valued");
			expect(Condition.isConditionKey("blinded")).toBe("toggled");
		});

		test("input is lowercased before matching", () => {
			expect(Condition.isConditionKey("FRIGHTENED")).toBe("valued");
			expect(Condition.isConditionKey("Off-Guard")).toBe("toggled");
		});

		test("with a 'which' argument it returns a boolean for that kind only", () => {
			expect(Condition.isConditionKey("frightened", "valued")).toBe(true);
			expect(Condition.isConditionKey("frightened", "toggled")).toBe(false);
			expect(Condition.isConditionKey("blinded", "toggled")).toBe(true);
			expect(Condition.isConditionKey("blinded", "valued")).toBe(false);
		});

		test("unknown conditions are false in every form", () => {
			expect(Condition.isConditionKey("bogus")).toBe(false);
			expect(Condition.isConditionKey("bogus", "valued")).toBe(false);
		});

		test("QUIRK: the misspelling 'stupified' is a valid key while the correct 'stupefied' is not", () => {
			expect(Condition.isConditionKey("stupified")).toBe("valued");
			expect(Condition.isConditionKey("stupefied")).toBe(false);
		});

	});

	describe("isValuedCondition / isToggledCondition", () => {

		test("match lowercase condition names", () => {
			expect(Condition.isValuedCondition("frightened")).toBe(true);
			expect(Condition.isToggledCondition("off-guard")).toBe(true);
		});

		test("QUIRK: the parameter is named 'lower' but nothing lowercases it — 'Frightened' does not match", () => {
			type Lower = Parameters<typeof Condition.isValuedCondition>[0];
			// the type demands lowercase, but an untyped caller passing mixed case silently gets false
			expect(Condition.isValuedCondition("Frightened" as unknown as Lower)).toBe(false);
			expect(Condition.isToggledCondition("Blinded" as unknown as Lower)).toBe(false);
		});

		test("unknown conditions are false", () => {
			expect(Condition.isValuedCondition("bogus")).toBe(false);
			expect(Condition.isToggledCondition("bogus")).toBe(false);
		});

	});

	describe("getConditionRiders", () => {

		test("confused and paralyzed carry off-guard", () => {
			expect(Condition.getConditionRiders("confused")).toEqual(["off-guard"]);
			expect(Condition.getConditionRiders("paralyzed")).toEqual(["off-guard"]);
		});

		test("grabbed and restrained carry off-guard plus immobilized", () => {
			expect(Condition.getConditionRiders("grabbed")).toEqual(["off-guard", "immobilized"]);
			expect(Condition.getConditionRiders("restrained")).toEqual(["off-guard", "immobilized"]);
		});

		test("unconscious carries blinded, off-guard, and prone", () => {
			expect(Condition.getConditionRiders("unconscious")).toEqual(["blinded", "off-guard", "prone"]);
		});

		test("invisible and unnoticed reduce to undetected", () => {
			expect(Condition.getConditionRiders("invisible")).toEqual(["undetected"]);
			expect(Condition.getConditionRiders("unnoticed")).toEqual(["undetected"]);
		});

		test("encumbered and untethered carry clumsy riders", () => {
			expect(Condition.getConditionRiders("encumbered")).toEqual(["clumsy 1", "-10ft speed"]);
			expect(Condition.getConditionRiders("untethered")).toEqual(["clumsy", "off-guard"]);
		});

		test("QUIRK: suppressed's rider is '-5ft speed' although its source comment says '-5 status to speeds'", () => {
			expect(Condition.getConditionRiders("suppressed")).toEqual(["-5ft speed"]);
		});

		test("prone carries off-guard", () => {
			expect(Condition.getConditionRiders("prone")).toEqual(["off-guard"]);
		});

		test("conditions without riders return an empty array", () => {
			expect(Condition.getConditionRiders("frightened")).toEqual([]);
			expect(Condition.getConditionRiders("dying")).toEqual([]);
		});

		test("input is lowercased before matching", () => {
			type RiderParam = Parameters<typeof Condition.getConditionRiders>[0];
			expect(Condition.getConditionRiders("Confused" as unknown as RiderParam)).toEqual(["off-guard"]);
		});

	});

});