import { beforeEach, describe, expect, test } from "vitest";
import { testing } from "@rsc-utils/random-utils";

// random-utils exposes the sanctioned injection point: every roll flows through
// randomInt, which pops queued test values (range-checked against min..max on pop)
// before reaching node:crypto, and resumes real randomness when the queue is empty.
const { clearTestInts, remainingTestInts, setRandomIntResults } = testing;
const seeded = (...values: number[]) => { setRandomIntResults(...values); };

import { DiceDropKeepType } from "@rsc-sage/game";
import { DiceOutputType } from "@rsc-sage/data";
import { ZERO_WIDTH_SPACE } from "@rsc-utils/string-utils";
import { DieRollGrade, TestType } from "../../../../build/sage-dice/common.js";
import { Dice, DiceGroup, DiceGroupRoll, DicePart, DicePartRoll, DiceRoll, getParsers } from "../../../../build/sage-dice/dice/base/index.js";

describe("base dice engine", () => {

	beforeEach(() => {
		clearTestInts();
	});

	describe("getParsers", () => {

		test("QUIRK: returns the SAME shared object every call although the doc says 'Returns a new object'", () => {
			expect(getParsers()).toBe(getParsers());
		});

		test("exposes the base token parsers", () => {
			expect(Object.keys(getParsers())).toEqual(["dice", "dropKeep", "noSort", "mod", "quotes", "test"]);
		});

	});

	describe("DicePart", () => {

		test("create defaults and flags", () => {
			const part = DicePart.create({ count: 2, sides: 6, modifier: 3 });
			expect(part.hasDie).toBe(true);
			expect(part.isEmpty).toBe(false);
			expect(part.count).toBe(2);
			expect(part.sides).toBe(6);
			expect(part.modifier).toBe(3);
		});

		test("an empty part has no die and quickRolls to null", () => {
			const part = DicePart.create({});
			expect(part.isEmpty).toBe(true);
			expect(part.hasDie).toBe(false);
			expect(part.quickRoll()).toBeNull();
		});

		test("max/min for a plain part", () => {
			const part = DicePart.create({ count: 2, sides: 6, modifier: 3 });
			expect(part.max).toBe(15);
			expect(part.min).toBe(5);
		});

		test("dropKeep adjusts the counted dice for max/min", () => {
			const part = DicePart.create({ count: 4, sides: 6, dropKeep: { type: DiceDropKeepType.KeepHighest, value: 3 } });
			expect(part.adjustedCount).toBe(3);
			expect(part.max).toBe(18);
			expect(part.min).toBe(3);
		});

		test("a negative part flips and orders max/min", () => {
			const part = DicePart.create({ count: 1, sides: 6, sign: "-", modifier: 2 });
			expect(part.max).toBe(-3);
			expect(part.min).toBe(-8);
		});

		test("QUIRK: a multiply part reports max/min of 0", () => {
			const part = DicePart.create({ count: 1, sides: 6, sign: "*" });
			expect(part.max).toBe(0);
			expect(part.min).toBe(0);
		});

		test("fixedRolls are used instead of rolling", () => {
			const part = DicePart.create({ count: 3, sides: 6, fixedRolls: [4, 5, 6] });
			expect(part.roll().total).toBe(15);
		});

		test("hasSecret is driven by the description", () => {
			expect(DicePart.create({ count: 1, sides: 6, description: "secret roll" }).hasSecret).toBe(true);
			expect(DicePart.create({ count: 1, sides: 6 }).hasSecret).toBe(false);
		});

		test("toString renders the die and modifier", () => {
			const part = DicePart.create({ count: 2, sides: 6, modifier: 3 });
			expect(part.toString()).toBe("2d6 3");
		});

		test("QUIRK: toString(0) treats index 0 as 'no sign' — identical to no index", () => {
			const part = DicePart.create({ count: 2, sides: 6, modifier: 3 });
			expect(part.toString(0)).toBe("2d6 3");
			expect(part.toString(1)).toBe("+ 2d6 3");
		});

		test("rolls flow through the testing seam", () => {
			seeded(3, 4);
			const part = DicePart.create({ count: 2, sides: 6 });
			expect(part.roll().rolls).toEqual([3, 4]);
			expect(remainingTestInts()).toEqual([]); // drained — no positional drift
		});

	});

	describe("DicePartRoll", () => {

		test("rollTotal and total include the modifier", () => {
			const part = DicePart.create({ count: 2, sides: 6, modifier: 3, fixedRolls: [4, 5] });
			const roll = part.roll();
			expect(roll.rollTotal).toBe(9);
			expect(roll.total).toBe(12);
		});

		test("minCount/maxCount count dice at the extremes", () => {
			const part = DicePart.create({ count: 3, sides: 6, fixedRolls: [4, 5, 6] });
			const roll = part.roll();
			expect(roll.minCount).toBe(0);
			expect(roll.maxCount).toBe(1);
		});

		test("isInvalid is false for a normal roll", () => {
			const part = DicePart.create({ count: 3, sides: 6, fixedRolls: [4, 5, 6] });
			expect(part.roll().isInvalid).toBe(false);
		});

		test("QUIRK: isInvalid misfires when dropKeep legitimately removes all dice — rollTotal 0 with nonzero count/sides reads as invalid", () => {
			const roll = DicePartRoll.fromCore({
				objectType: "DicePartRoll", gameType: 0, id: "x",
				dice: { objectType: "DicePart", gameType: 0, id: "y", count: 2, sides: 6, description: "", modifier: 0, noSort: false, dropKeep: { type: DiceDropKeepType.KeepLowest, value: 0 } },
				rolls: [3, 4],
			});
			expect(roll.isInvalid).toBe(true);
		});

	});

	describe("Dice", () => {

		test("parse splits dice and modifier parts", () => {
			const dice = Dice.parse("2d6+3");
			expect(dice?.diceParts).toHaveLength(2);
			expect(dice?.diceParts[0]).toMatchObject({ count: 2, sides: 6 });
			expect(dice?.diceParts[1]).toMatchObject({ modifier: 3, sign: "+" });
		});

		test("isD20 detects a d20-based die", () => {
			expect(Dice.parse("1d20")?.isD20).toBe(true);
			expect(Dice.parse("2d6")?.isD20).toBe(false);
		});

		test("QUIRK: parse('bogus') yields an isEmpty description-only Dice, not null — only empty input parses to null", () => {
			expect(Dice.parse("bogus")?.isEmpty).toBe(true);
			expect(Dice.parse("")).toBeNull();
		});

		test("roll of unparseable input is null", () => {
			expect(Dice.roll("bogus")).toBeNull();
		});

		test("quickRoll sums fixed parts", () => {
			const dice = Dice.create([DicePart.create({ count: 2, sides: 6, fixedRolls: [4, 5] })]);
			expect(dice.quickRoll()).toBe(9);
		});

		test("QUIRK: includes() compares dice parts by reference — a structurally identical part does not match", () => {
			const part = DicePart.create({ count: 1, sides: 6 });
			const dice = Dice.create([part]);
			expect(dice.includes(part)).toBe(true);
			expect(dice.includes(DicePart.create({ count: 1, sides: 6 }))).toBe(false);
		});

		test("max/min aggregate the parts", () => {
			const dice = Dice.create([DicePart.create({ count: 1, sides: 6 }), DicePart.create({ count: 0, sides: 0, modifier: 2 })]);
			expect(dice.max).toBe(8);
			expect(dice.min).toBe(3);
		});

		test("rolls flow through the testing seam", () => {
			seeded(3, 4);
			expect(Dice.roll("2d6")).toBe(7);
			expect(remainingTestInts()).toEqual([]); // drained — no positional drift
		});

	});

	describe("DiceRoll", () => {

		test("total sums the parts and grade reads the test", () => {
			const dice = Dice.create([DicePart.create({ count: 1, sides: 20, fixedRolls: [15], test: { type: TestType.GreaterThanOrEqual, value: 12, hidden: false, alias: ">=" } })]);
			const roll = dice.roll();
			expect(roll.total).toBe(15);
			expect(roll.grade).toBe(DieRollGrade.Success); // Success — 15 >= 12
		});

		test("a failing test grades Failure", () => {
			const dice = Dice.create([DicePart.create({ count: 1, sides: 20, fixedRolls: [5], test: { type: TestType.GreaterThanOrEqual, value: 12, hidden: false, alias: ">=" } })]);
			expect(dice.roll().grade).toBe(DieRollGrade.Failure);
		});

		test("toString XXS renders the fixed total", () => {
			const dice = Dice.create([DicePart.create({ count: 2, sides: 6, fixedRolls: [4, 5] })]);
			expect(dice.roll().toString(DiceOutputType.XXS)).toBe("<i><b>9f</b></i>");
		});

		test("toString M renders total, arrow, and the die description", () => {
			const dice = Dice.create([DicePart.create({ count: 2, sides: 6, fixedRolls: [4, 5] })]);
			expect(dice.roll().toString(DiceOutputType.M)).toBe(`<i><b>9f</b></i> ${ZERO_WIDTH_SPACE} ⟵ [4f, 5f]2d6`);
		});

		test("hideRolls masks the total and rolls", () => {
			const dice = Dice.create([DicePart.create({ count: 2, sides: 6, fixedRolls: [4, 5] })]);
			expect(dice.roll().toString(DiceOutputType.M, true)).toBe(`:question: ||<i><b>9f</b></i>|| ${ZERO_WIDTH_SPACE} ⟵ ??2d6`);
		});

		test("a passing test prefixes the success emoji", () => {
			const dice = Dice.create([DicePart.create({ count: 1, sides: 20, fixedRolls: [15], test: { type: TestType.GreaterThanOrEqual, value: 12, hidden: false, alias: ">=" } })]);
			expect(dice.roll().toString(DiceOutputType.XXS)).toBe("[success] <i><b>15f</b></i>");
		});

	});

	describe("DiceGroup", () => {

		test("parse splits into separate dice on unsignaled dice tokens", () => {
			const group = DiceGroup.parse("2d6+3 1d8");
			expect(group?.dice).toHaveLength(2);
			expect(group?.dice[0].diceParts).toHaveLength(2);
			expect(group?.dice[1].diceParts).toHaveLength(1);
		});

		test("dropKeep notation parses with its alias", () => {
			const group = DiceGroup.parse("4d6kh3");
			expect(group?.dice[0].diceParts[0].dropKeep).toEqual({ alias: "kh", type: DiceDropKeepType.KeepHighest, value: 3 });
		});

		test("toString wraps the dice in brackets", () => {
			expect(DiceGroup.parse("1d20")?.toString()).toBe("[1d20]");
			expect(DiceGroup.parse("1d20 1d8")?.toString()).toBe("[1d20; 1d8]");
		});

	});

	describe("DiceGroupRoll", () => {

		test("create rolls every die and toString joins with '; ' at M", () => {
			const group = DiceGroup.parse("1d20 1d8+2");
			seeded(4, 3);
			// the base create signature requires the uuid flag (system overrides drop it) — false skips id generation
			const groupRoll = DiceGroup.Roll.create(group, true);
			expect(groupRoll.rolls).toHaveLength(2);
			expect(groupRoll.toString(DiceOutputType.M)).toBe(`<i><b>4</b></i> ${ZERO_WIDTH_SPACE} ⟵ [4]1d20; <i><b>5</b></i> ${ZERO_WIDTH_SPACE} ⟵ [3]1d8 + 2`);
		});

		test("a failed test roll breaks out and suppresses later rolls", () => {
			const group = DiceGroup.parse("1d20>=5 1d8");
			const core = group.toJSON();
			// toJSON returns the live core, so this pins the d20 roll to a failing 3
			core.dice[0].diceParts[0].fixedRolls = [3];
			seeded(6); // the 1d8 would roll 6 if it were rendered
			const groupRoll = DiceGroup.Roll.fromCore({
				objectType: "DiceGroupRoll", gameType: 0, id: "gr",
				diceGroup: core,
				rolls: group.dice.map(die => die.roll().toJSON()),
			});
			expect(groupRoll.toString(DiceOutputType.M)).toBe(`[failure] <i><b>3f</b></i> ${ZERO_WIDTH_SPACE} ⟵ [3f]1d20 >= 5`);
		});

		test("hasInvalid aggregates the part rolls", () => {
			const group = DiceGroup.parse("2d6");
			seeded(3, 4);
			expect(DiceGroup.Roll.create(group, true).hasInvalid).toBe(false);
		});

	});

});