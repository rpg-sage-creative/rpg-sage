import { describe, expect, test } from "vitest";
import { DieRollGrade, TestType } from "../../../../build/sage-dice/common.js";
import { Dice, DiceGroup, DiceGroupRoll, DicePart, DiceRoll, TargetType } from "../../../../build/sage-dice/dice/d20/index.js";

// d20 grading reads the test alias and the d20 part's first roll; fixedRolls pin both
const mkD20 = (roll: number, target?: number) => {
	const dice = Dice.create([DicePart.create({ count: 1, sides: 20, fixedRolls: [roll], testOrTarget: target ? { type: TargetType.AC, value: target, hidden: false, raw: `AC ${target}` } : undefined })]);
	return dice.roll();
};

describe("d20 dice", () => {

	describe("parse", () => {

		test("an AC target parses as GreaterThanOrEqual with the ac alias", () => {
			expect(Dice.parse("1d20 vs AC 15")?.test).toEqual({ type: TestType.GreaterThanOrEqual, value: 15, hidden: false, alias: "ac" });
		});

		test("a DC target parses with the dc alias", () => {
			expect(Dice.parse("1d20 vs DC 20")?.test).toMatchObject({ value: 20, alias: "dc" });
		});

		test("hasAcTarget detects an AC-targeted die", () => {
			expect(Dice.parse("1d20 vs AC 15")?.hasAcTarget).toBe(true);
			expect(Dice.parse("1d20 vs DC 15")?.hasAcTarget).toBe(false);
		});

		test("critData parses min, multiplier, and confirmation modifier", () => {
			expect(Dice.parse("1d20 vs AC 15 crit 20 x2")?.critData).toEqual({ min: 20, multi: 2, confMod: 0 });
			expect(Dice.parse("1d20 crit 18+ x3 conf +2")?.critData).toEqual({ min: 18, multi: 3, confMod: 2 });
		});

		test("critData defaults min to 20 and multi to 2", () => {
			expect(Dice.parse("1d20 crit")?.critData).toEqual({ min: 20, multi: 2, confMod: 0 });
		});

		test("critData is null without a crit description", () => {
			expect(Dice.parse("1d20")?.critData).toBeNull();
		});

	});

	describe("grading", () => {

		test("a natural 1 is a critical failure regardless of target", () => {
			expect(mkD20(1, 15).grade).toBe(DieRollGrade.CriticalFailure);
		});

		test("a natural 20 that hits is a critical success", () => {
			expect(mkD20(20, 15).grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("QUIRK: a natural 20 that MISSES still grades CriticalSuccess — the d20 branch never consults the total", () => {
			expect(mkD20(20, 25).grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("a hit on the total grades Success", () => {
			expect(mkD20(16, 15).grade).toBe(DieRollGrade.Success);
		});

		test("a miss on the total grades Failure", () => {
			expect(mkD20(14, 15).grade).toBe(DieRollGrade.Failure);
		});

		test("without a test the grade falls back to Unknown", () => {
			expect(mkD20(20).grade).toBe(DieRollGrade.Unknown);
		});

	});

	describe("attack/damage splitting", () => {

		test("QUIRK: a signed damage part ('+ 2d6') merges into the attack die — only unsignaled dice split", () => {
			expect(DiceGroup.parse("1d20 vs AC 15 + 2d6")?.dice).toHaveLength(1);
		});

		test("an unsignaled damage part (' 2d6') splits into a separate die", () => {
			const group = DiceGroup.parse("1d20 vs AC 15 2d6");
			expect(group?.dice).toHaveLength(2);
			expect(group?.hasAttackAndDamage).toBe(true);
		});

		test("a critical success appends a x2 crit modifier part to the damage", () => {
			const group = DiceGroup.parse("1d20 vs AC 15 2d6");
			// toJSON returns the live core, so this pins the attack roll to a natural 20
			group.toJSON().dice[0].diceParts[0].fixedRolls = [20];
			const critRoll = DiceGroupRoll.create(group);
			expect(critRoll.hasAttackCriticalSuccess).toBe(true);
			expect(critRoll.dice.attackDamageDice?.damage.diceParts).toEqual([
				expect.objectContaining({ count: 2, sides: 6 }),
				expect.objectContaining({ modifier: 2, sign: "*", description: "<i>(crit x2)</i>" }),
			]);
		});

		test("a missed attack adds no crit part and its toString skips the damage", () => {
			const group = DiceGroup.parse("1d20 vs AC 15 2d6");
			group.toJSON().dice[0].diceParts[0].fixedRolls = [5];
			const missRoll = DiceGroupRoll.create(group);
			expect(missRoll.dice.attackDamageDice?.damage.diceParts).toHaveLength(1);
			const output = missRoll.toString();
			expect(output).toContain("[failure]");
			expect(output).toContain("`vs`");
			expect(output).toContain("⟵ [5f]1d20 ac 15");
			expect(output).not.toContain("2d6"); // the damage roll is suppressed after a failed attack
		});

	});

	describe("DiceRoll", () => {

		test("grade is overridden by the d20 grading — nat 1 beats the base test grade", () => {
			const roll = mkD20(1, 5); // the base test grade would be Failure (1 < 5)
			expect(roll.grade).toBe(DieRollGrade.CriticalFailure); // CriticalFailure via the isMin branch
		});

		test("a d20 roll with a passing non-crit total grades Success", () => {
			expect(mkD20(18, 15).grade).toBe(DieRollGrade.Success);
		});

	});

});