import { describe, expect, test } from "vitest";
import { DiceDropKeepType } from "@rsc-sage/game";
import { DieRollGrade } from "../../../../build/sage-dice/common.js";
import { Dice, DiceGroup, DiceGroupRoll, DicePart, TargetType } from "../../../../build/sage-dice/dice/dnd5e/index.js";

// dnd5e grading reads isMax/isMin against the test; fixedRolls pin both
const mkDnd5e = (roll: number, target: number) => {
	const dice = Dice.create([DicePart.create({ count: 1, sides: 20, fixedRolls: [roll], testOrTarget: { type: TargetType.AC, value: target, hidden: false, raw: `AC ${target}` } })]);
	return dice.roll();
};

// parsed attack/damage group; toJSON returns the live core, so surgery pins the attack roll
const mkCritGroup = (attackRoll: number) => {
	const group = DiceGroup.parse("1d20 vs AC 15 2d6");
	group.toJSON().dice[0].diceParts[0].fixedRolls = [attackRoll];
	return group;
};

describe("dnd5e dice", () => {

	describe("advantage / disadvantage", () => {

		test("+2d20 becomes a keep-highest-1 roll aliased Advantage", () => {
			const part = Dice.parse("+2d20")?.diceParts[0];
			// QUIRK: the dropKeep data leaks the parse-time predicate as an undeclared `test` function property
			expect(part?.dropKeep).toMatchObject({ sign: "+", type: DiceDropKeepType.KeepHighest, value: 1, alias: "Advantage" });
			expect(part?.hasAdvantage).toBe(true);
			expect(part?.hasDisadvantage).toBe(false);
		});

		test("-2d20 becomes a keep-lowest-1 roll aliased Disadvantage", () => {
			const part = Dice.parse("-2d20")?.diceParts[0];
			expect(part?.dropKeep).toMatchObject({ sign: "-", type: DiceDropKeepType.KeepLowest, value: 1, alias: "Disadvantage" });
			expect(part?.hasDisadvantage).toBe(true);
		});

		test("a plain 2d20 gets no dropKeep", () => {
			expect(Dice.parse("2d20")?.diceParts[0].dropKeep).toBeUndefined();
		});

		test("QUIRK: the sign-to-dropKeep conversion only fires for exactly 2d20 — +3d20 keeps its sign without dropKeep", () => {
			const part = Dice.parse("+3d20")?.diceParts[0];
			expect(part?.sign).toBe("+");
			expect(part?.dropKeep).toBeUndefined();
		});

	});

	describe("grading", () => {

		test("a natural 20 is a critical success", () => {
			expect(mkDnd5e(20, 15).grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("a natural 1 is a critical failure", () => {
			expect(mkDnd5e(1, 15).grade).toBe(DieRollGrade.CriticalFailure);
		});

		test("a hit on the total grades Success", () => {
			expect(mkDnd5e(16, 15).grade).toBe(DieRollGrade.Success);
		});

		test("a miss on the total grades Failure", () => {
			expect(mkDnd5e(14, 15).grade).toBe(DieRollGrade.Failure);
		});

		test("QUIRK: a natural 20 that misses still grades CriticalSuccess — isMax wins over the total", () => {
			expect(mkDnd5e(20, 25).grade).toBe(DieRollGrade.CriticalSuccess);
		});

	});

	describe("crit handling", () => {

		test("QUIRK: dnd5e has no critData getter — multiplier text is never parsed", () => {
			expect((Dice.parse("1d20") as unknown as Record<string, unknown>).critData).toBeUndefined();
		});

		test("QUIRK: critical damage is hardcoded to x2 — dnd5e has no crit multiplier parser", () => {
			const critRoll = DiceGroupRoll.create(mkCritGroup(20));
			expect(critRoll.hasAttackCriticalSuccess).toBe(true);
			expect(critRoll.dice.attackDamageDice?.damage.diceParts).toEqual([
				expect.objectContaining({ count: 2, sides: 6 }),
				expect.objectContaining({ modifier: 2, sign: "*", description: "<i>(crit)</i>" }),
			]);
		});

		test("a missed attack adds no crit part", () => {
			const missRoll = DiceGroupRoll.create(mkCritGroup(5));
			expect(missRoll.dice.attackDamageDice?.damage.diceParts).toHaveLength(1);
		});

	});

});