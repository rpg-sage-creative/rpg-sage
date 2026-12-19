import { describe, expect, test } from "vitest";
import { DiceDropKeepType } from "@rsc-sage/game";
import type { DiceCore, DiceGroupCore, DicePartCore } from "../../../../build/sage-dice/dice/base/types.js";
import { DieRollGrade, TestType } from "../../../../build/sage-dice/common.js";
import { Dice, DiceGroup, DiceGroupRoll, DicePart, StrikingType, TargetType } from "../../../../build/sage-dice/dice/pf2e/index.js";

// pf2e grading reads the test alias and applies ±10 crits; fixedRolls + a modifier part
// separate the total from isMax/isMin
const mkPf2e = (roll: number, mod: number, target: number) => {
	const dice = Dice.create([
		DicePart.create({ count: 1, sides: 20, fixedRolls: [roll] }),
		DicePart.create({ count: 0, sides: 0, modifier: mod, testOrTarget: { type: TargetType.AC, value: target, hidden: false } }),
	]);
	return dice.roll();
};

// manual group core — the attack die carries target+test and any trait description;
// create() runs the striking/fatal/deadly/crit manipulation with fixedRolls pinning the attack
const mkCritGroup = (attackDesc: string, damageSides: number) => {
	const attackPart = { objectType: "DicePart", gameType: 0, id: "ap", count: 1, sides: 20, description: attackDesc, modifier: 0, noSort: false, fixedRolls: [20], target: { type: TargetType.AC, value: 15, hidden: false }, test: { type: TestType.GreaterThanOrEqual, value: 15, hidden: false, alias: "ac" } } as DicePartCore;
	const attackDice = { objectType: "Dice", gameType: 0, id: "ad", diceParts: [attackPart] } as DiceCore;
	const damagePart = { objectType: "DicePart", gameType: 0, id: "dp", count: 1, sides: damageSides, description: "", modifier: 0, noSort: false, fixedRolls: [4] } as DicePartCore;
	const damageDice = { objectType: "Dice", gameType: 0, id: "dd", diceParts: [damagePart] } as DiceCore;
	const groupCore = { objectType: "DiceGroup", gameType: 0, id: "g", dice: [attackDice, damageDice], critMethodType: 0, diceSecretMethodType: 0 } as DiceGroupCore;
	return DiceGroup.fromCore(groupCore);
};

describe("pf2e dice", () => {

	describe("fortune / misfortune", () => {

		test("+2d20 becomes a keep-highest-1 roll aliased Fortune", () => {
			const part = Dice.parse("+2d20")?.diceParts[0];
			// QUIRK: the dropKeep data leaks the parse-time predicate as an undeclared `test` function property
			expect(part?.dropKeep).toMatchObject({ sign: "+", type: DiceDropKeepType.KeepHighest, value: 1, alias: "Fortune" });
			expect(part?.hasFortune).toBe(true);
		});

		test("-2d20 becomes a keep-lowest-1 roll aliased Misfortune", () => {
			const part = Dice.parse("-2d20")?.diceParts[0];
			expect(part?.dropKeep).toMatchObject({ sign: "-", type: DiceDropKeepType.KeepLowest, value: 1, alias: "Misfortune" });
			expect(part?.hasMisfortune).toBe(true);
		});

		test("a plain 2d20 gets no dropKeep", () => {
			expect(Dice.parse("2d20")?.diceParts[0].dropKeep).toBeUndefined();
		});

		test("QUIRK: the conversion only fires for exactly 2d20 — +3d20 keeps its sign without dropKeep", () => {
			const part = Dice.parse("+3d20")?.diceParts[0];
			expect(part?.sign).toBe("+");
			expect(part?.dropKeep).toBeUndefined();
		});

	});

	describe("special tests", () => {

		test("concealed and deafened correct the value to 5", () => {
			expect(Dice.parse("d20 vs concealed")?.test).toEqual({ type: TestType.GreaterThanOrEqual, value: 5, hidden: false, alias: "concealed" });
			expect(Dice.parse("d20 vs deafened")?.test).toMatchObject({ value: 5, alias: "deafened" });
		});

		test("hidden and undetected correct the value to 11", () => {
			expect(Dice.parse("d20 vs hidden")?.test).toMatchObject({ value: 11, alias: "hidden" });
			expect(Dice.parse("d20 vs undetected")?.test).toMatchObject({ value: 11, alias: "undetected" });
		});

		test("stupefied adds 5 to the stated value", () => {
			expect(Dice.parse("d20 vs stupefied 2")?.test).toMatchObject({ value: 7, alias: "stupefied" });
		});

		test("ac/dc/vs targets keep their stated values", () => {
			expect(Dice.parse("d20 vs ac 15")?.test).toMatchObject({ value: 15, alias: "ac" });
			expect(Dice.parse("d20 vs dc 20")?.test).toMatchObject({ value: 20, alias: "dc" });
			expect(Dice.parse("d20 vs 12")?.test).toMatchObject({ value: 12, alias: "vs" });
		});

		test("special tests require the vs prefix", () => {
			expect(Dice.parse("d20 concealed")?.test).toBeUndefined();
		});

	});

	describe("grading (±10 crits)", () => {

		test("a total of target+5 grades Success", () => {
			expect(mkPf2e(15, 5, 15).grade).toBe(DieRollGrade.Success);
		});

		test("a natural 20 increases the grade (isMax)", () => {
			expect(mkPf2e(20, 0, 15).grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("a natural 1 decreases the grade (isMin)", () => {
			expect(mkPf2e(1, 0, 5).grade).toBe(DieRollGrade.CriticalFailure);
		});

		test("a total within ±9 of the target grades Failure", () => {
			expect(mkPf2e(8, 0, 15).grade).toBe(DieRollGrade.Failure);
		});

		test("a total of target+10 or more is a plain CriticalSuccess", () => {
			expect(mkPf2e(18, 10, 5).grade).toBe(DieRollGrade.CriticalSuccess);
		});

		test("a total of target-10 or less is a plain CriticalFailure", () => {
			expect(mkPf2e(3, 0, 15).grade).toBe(DieRollGrade.CriticalFailure);
		});

	});

	describe("crit damage manipulation", () => {

		test("a critical success appends a x2 crit modifier part", () => {
			const critRoll = DiceGroupRoll.create(mkCritGroup("", 6));
			expect(critRoll.hasAttackCriticalSuccess).toBe(true);
			expect(critRoll.dice.attackDamageDice?.damage.diceParts).toEqual([
				expect.objectContaining({ count: 1, sides: 6 }),
				expect.objectContaining({ modifier: 2, sign: "*", description: "<i>(crit)</i>" }),
			]);
		});

		test("striking doubles the base damage die count", () => {
			const strikingRoll = DiceGroupRoll.create(mkCritGroup("striking", 6));
			expect(strikingRoll.hasStriking).toBe(true);
			expect(strikingRoll.strikingType).toBe(StrikingType.Striking);
			expect(strikingRoll.dice.attackDamageDice?.damage.diceParts[0]).toMatchObject({ count: 2, sides: 6 });
		});

		test("greater striking triples the base damage die count", () => {
			const greaterRoll = DiceGroupRoll.create(mkCritGroup("greater striking", 6));
			expect(greaterRoll.strikingType).toBe(StrikingType.Greater);
			expect(greaterRoll.dice.attackDamageDice?.damage.diceParts[0]).toMatchObject({ count: 3, sides: 6 });
		});

		test("fatal replaces the base die with the stated fatal die", () => {
			const fatalRoll = DiceGroupRoll.create(mkCritGroup("fatal 1d6", 8));
			expect(fatalRoll.hasFatal).toBe(true);
			expect(fatalRoll.fatalDie).toBe(6);
			const parts = fatalRoll.dice.attackDamageDice?.damage.diceParts;
			expect(parts?.[0]).toMatchObject({ count: 1, sides: 6 });
			expect(parts?.[0].description).toContain("(fatal)");
		});

		test("QUIRK: the fatal bonus die exists only in the roll cores — damage parts and rolls diverge in length", () => {
			const fatalRoll = DiceGroupRoll.create(mkCritGroup("fatal 1d6", 8));
			const damage = fatalRoll.dice.attackDamageDice?.damage;
			expect(damage?.diceParts).toHaveLength(2); // replaced base + crit modifier
			expect(fatalRoll.attackDamageRoll?.damage.toJSON().rolls).toHaveLength(3); // + fatal bonus
		});

		test("QUIRK: the deadly die exists only in the roll cores — damage parts and rolls diverge in length", () => {
			const deadlyRoll = DiceGroupRoll.create(mkCritGroup("deadly 1d6", 8));
			expect(deadlyRoll.hasDeadly).toBe(true);
			expect(deadlyRoll.deadlyDie).toBe(6);
			const damage = deadlyRoll.dice.attackDamageDice?.damage;
			expect(damage?.diceParts).toHaveLength(2); // base + crit modifier (deadly NOT added to parts)
			const cores = deadlyRoll.attackDamageRoll?.damage.toJSON().rolls;
			expect(cores).toHaveLength(3); // + deadly die
			expect(cores?.[2].dice).toMatchObject({ count: 1, sides: 6 });
		});

		test("greater striking scales the deadly die count to 2", () => {
			const roll = DiceGroupRoll.create(mkCritGroup("greater striking deadly 1d6", 8));
			const cores = roll.attackDamageRoll?.damage.toJSON().rolls;
			expect(cores?.[0].dice).toMatchObject({ count: 3, sides: 8 }); // striking replaced base
			expect(cores?.[2].dice).toMatchObject({ count: 2, sides: 6 }); // deadly scaled by striking
		});

		test("a missed attack runs no manipulation", () => {
			const group = mkCritGroup("striking deadly 1d6", 8);
			// toJSON returns the live core — pin the attack to a miss
			group.toJSON().dice[0].diceParts[0].fixedRolls = [5];
			const missRoll = DiceGroupRoll.create(group);
			expect(missRoll.dice.attackDamageDice?.damage.diceParts).toHaveLength(1);
		});

	});

	describe("trait masking", () => {

		// a group core whose attack die carries target+test and the given description,
		// and whose damage die carries the other description; rolls are inert placeholders
		const mkMaskGroup = (attackDesc: string, damageDesc: string) => {
			const attackPart = { objectType: "DicePart", gameType: 0, id: "ap", count: 1, sides: 20, description: attackDesc, modifier: 0, noSort: false, target: { type: TargetType.AC, value: 15, hidden: false }, test: { type: TestType.GreaterThanOrEqual, value: 15, hidden: false, alias: "ac" } } as DicePartCore;
			const attackDice = { objectType: "Dice", gameType: 0, id: "ad", diceParts: [attackPart] } as DiceCore;
			const damagePart = { objectType: "DicePart", gameType: 0, id: "dp", count: 1, sides: 6, description: damageDesc, modifier: 0, noSort: false } as DicePartCore;
			const damageDice = { objectType: "Dice", gameType: 0, id: "dd", diceParts: [damagePart] } as DiceCore;
			const groupCore = { objectType: "DiceGroup", gameType: 0, id: "g", dice: [attackDice, damageDice], critMethodType: 0, diceSecretMethodType: 0 } as DiceGroupCore;
			const roll = DiceGroupRoll.fromCore({
				objectType: "DiceGroupRoll", gameType: 0, id: "gr", diceGroup: groupCore,
				rolls: [
					{ objectType: "DiceRoll", gameType: 0, id: "ar", dice: attackDice, rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "x", dice: attackPart, rolls: [10] }] },
					{ objectType: "DiceRoll", gameType: 0, id: "dr", dice: damageDice, rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "y", dice: damagePart, rolls: [3] }] },
				],
			});
			return { roll, damageDice };
		};

		test("QUIRK: a trait on the DAMAGE die is masked — hasStriking reads the attack first and ?? never skips false", () => {
			const { roll, damageDice } = mkMaskGroup("", "striking");
			expect(Dice.fromCore(damageDice).hasStriking).toBe(true); // the damage die HAS striking...
			expect(roll.hasStriking).toBe(false); // ...but the group getter masks it with the attack's false
			expect(roll.strikingType).toBe(StrikingType.None);
		});

		test("a trait on the ATTACK die is seen by the group getters", () => {
			const { roll } = mkMaskGroup("striking", "");
			expect(roll.hasStriking).toBe(true);
			expect(roll.strikingType).toBe(StrikingType.Striking);
		});

	});

});