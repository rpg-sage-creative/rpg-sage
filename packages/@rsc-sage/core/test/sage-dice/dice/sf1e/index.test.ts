import { describe, expect, test } from "vitest";
import { DieRollGrade, TestType } from "../../../../build/sage-dice/common.js";
import { Dice, DicePart, TargetType } from "../../../../build/sage-dice/dice/sf1e/index.js";

// sf1e grading reads the test alias (ac vs dc branches) and isMax/isMin; fixedRolls pin both
const mkSf = (roll: number, target: number, type: TargetType = TargetType.AC, description?: string) => {
	const dice = Dice.create([DicePart.create({ count: 1, sides: 20, fixedRolls: [roll], description, testOrTarget: { type, value: target, hidden: false, raw: `${TargetType[type]} ${target}` } })]);
	return dice.roll();
};

describe("sf1e dice", () => {

	describe("targets", () => {

		test("EAC and KAC parse with their own aliases", () => {
			expect(Dice.parse("1d20 vs EAC 15")?.test).toEqual({ type: TestType.GreaterThanOrEqual, value: 15, hidden: false, alias: "eac" });
			expect(Dice.parse("1d20 vs KAC 15")?.test).toMatchObject({ value: 15, alias: "kac" });
		});

		test("hasAcTarget covers EAC and KAC as well as AC", () => {
			expect(Dice.parse("1d20 vs EAC 15")?.hasAcTarget).toBe(true);
			expect(Dice.parse("1d20 vs KAC 15")?.hasAcTarget).toBe(true);
			expect(Dice.parse("1d20 vs AC 15")?.hasAcTarget).toBe(true);
			expect(Dice.parse("1d20 vs DC 15")?.hasAcTarget).toBe(false);
		});

		test("QUIRK: sf1e has no bare 'vs' target — 'd20 vs 15' produces no test at all", () => {
			expect(Dice.parse("d20 vs 15")?.test).toBeUndefined();
		});

		test("dc targets parse with and without the vs prefix", () => {
			expect(Dice.parse("d20 vs dc 15")?.test).toMatchObject({ value: 15, alias: "dc" });
			expect(Dice.parse("d20 dc 15")?.test).toMatchObject({ value: 15, alias: "dc" });
		});

	});

	describe("saves", () => {

		test("a save description marks the die as a save roll", () => {
			expect(Dice.parse("1d20 vs DC 15 fort save")?.hasSave).toBe(true);
			expect(Dice.parse("1d20 vs DC 15 attack")?.hasSave).toBe(false);
		});

		test("save synonyms are recognized as whole words", () => {
			expect(Dice.parse("1d20 fortitude")?.hasSave).toBe(true);
			expect(Dice.parse("1d20 willpower")?.hasSave).toBe(true);
			expect(Dice.parse("1d20 ref")?.hasSave).toBe(true);
		});

		test("QUIRK: 'reflex' does NOT match — after 'ref' the optional '(flex)?' group can't reach 'lex', and the word boundary fails between f|l", () => {
			expect(Dice.parse("1d20 reflex")?.hasSave).toBe(false);
		});

	});

	describe("grading (AC branch)", () => {

		test("a natural 1 is a critical failure", () => {
			expect(mkSf(1, 15).grade).toBe(DieRollGrade.CriticalFailure);
		});

		test("a natural 20 that hits is a critical success", () => {
			expect(mkSf(20, 15).grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("QUIRK: a natural 20 that MISSES grades Success — unlike d20, sf1e downgrades the crit when the total fails", () => {
			expect(mkSf(20, 25).grade).toBe(DieRollGrade.Success);
		});

		test("a hit on the total grades Success", () => {
			expect(mkSf(16, 15).grade).toBe(DieRollGrade.Success);
		});

		test("a miss on the total grades Failure", () => {
			expect(mkSf(14, 15).grade).toBe(DieRollGrade.Failure);
		});

	});

	describe("grading (DC + save branch)", () => {

		test("a natural 20 on a save is a critical success", () => {
			expect(mkSf(20, 15, TargetType.DC, "fort save").grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("a natural 1 on a save is a critical failure", () => {
			expect(mkSf(1, 15, TargetType.DC, "fort save").grade).toBe(DieRollGrade.CriticalFailure);
		});

		test("an ordinary save hit grades by the total", () => {
			expect(mkSf(16, 15, TargetType.DC, "fort save").grade).toBe(DieRollGrade.Success);
		});

		test("QUIRK: without a save description the DC branch is skipped — nat 20 grades by the total only", () => {
			expect(mkSf(20, 15, TargetType.DC).grade).toBe(DieRollGrade.Success);
		});

	});

	describe("critData", () => {

		test("parses min and multiplier without a confirmation modifier", () => {
			expect(Dice.parse("1d20 vs AC 15 crit 20 x2")?.critData).toEqual({ min: 20, multi: 2 });
		});

		test("QUIRK: 'conf +2' text is inert — sf1e's crits parser has no confirmation group", () => {
			expect(Dice.parse("1d20 vs AC 15 crit 20 x2 conf +2")?.critData).toEqual({ min: 20, multi: 2 });
		});

		test("critData is null without a crit description", () => {
			expect(Dice.parse("1d20")?.critData).toBeNull();
		});

	});

});