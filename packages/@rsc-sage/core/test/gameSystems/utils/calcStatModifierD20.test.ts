import { describe, expect, test } from "vitest";
import { calcStatModifierD20 } from "../../../build/gameSystems/utils/calcStatModifierD20.js";

describe("calcStatModifierD20", () => {

	test("score 10 is modifier 0", () => {
		expect(calcStatModifierD20(10)).toBe(0);
	});

	test("score 18 is modifier +4", () => {
		expect(calcStatModifierD20(18)).toBe(4);
	});

	test("score 7 is modifier -2 (floors toward negative infinity)", () => {
		expect(calcStatModifierD20(7)).toBe(-2);
	});

	test("score 1 is modifier -5", () => {
		expect(calcStatModifierD20(1)).toBe(-5);
	});

	test("negative scores floor correctly", () => {
		expect(calcStatModifierD20(-5)).toBe(-8);
	});

	test("undefined is modifier 0", () => {
		expect(calcStatModifierD20(undefined)).toBe(0);
	});

	test("QUIRK: score 0 is modifier 0 — the falsy guard treats 0 as missing (the correct d20 value is -5)", () => {
		expect(calcStatModifierD20(0)).toBe(0);
	});

	test("QUIRK: NaN is modifier 0 — the falsy guard swallows it", () => {
		expect(calcStatModifierD20(NaN)).toBe(0);
	});

	test("is byte-identical to Ability.scoreToMod (in-repo duplicate)", async () => {
		const { Ability } = await import("../../../build/gameSystems/d20/lib/Ability.js");
		for (const score of [1, 7, 9, 10, 12, 18, -5]) {
			expect(calcStatModifierD20(score)).toBe(Ability.scoreToMod(score));
		}
	});

});