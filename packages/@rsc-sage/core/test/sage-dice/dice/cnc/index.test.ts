import { beforeEach, describe, expect, test } from "vitest";
import { DiceOutputType } from "@rsc-sage/data";
import { testing } from "@rsc-utils/random-utils";

// random-utils exposes the sanctioned injection point: every roll flows through
// randomInt, which pops queued test values (range-checked against min..max on pop)
// before reaching node:crypto, and resumes real randomness when the queue is empty.
const { clearTestInts, remainingTestInts, setRandomIntResults } = testing;
const seeded = (...values: number[]) => { setRandomIntResults(...values); };

import { TestType } from "../../../../build/sage-dice/common.js";
import type { DiceRollCore } from "../../../../build/sage-dice/dice/base/types.js";
import { Dice, DiceGroup, DiceGroupRoll, DicePart, DiceRoll } from "../../../../build/sage-dice/dice/cnc/index.js";

// cnc grading lives in module-private functions; manual cores pin the boundaries
const mkCncRoll = (baseRolls: number[], critRolls?: number[]) => DiceRoll.fromCore({
	objectType: "DiceRoll", gameType: 0, id: "r",
	dice: { objectType: "Dice", gameType: 0, id: "d", diceParts: [{ objectType: "DicePart", gameType: 0, id: "p", count: baseRolls.length, sides: 12, description: "", modifier: 0, noSort: false }] },
	rolls: [
		{ objectType: "DicePartRoll", gameType: 0, id: "pr", dice: { objectType: "DicePart", gameType: 0, id: "p", count: baseRolls.length, sides: 12, description: "", modifier: 0, noSort: false }, rolls: baseRolls },
		...(critRolls ? [{ objectType: "DicePartRoll", gameType: 0, id: "cr", dice: { objectType: "DicePart", gameType: 0, id: "cp", count: critRolls.length, sides: 12, description: "Crit Dice", modifier: 0, noSort: false }, rolls: critRolls }] : []),
	],
} as DiceRollCore); // the conditional spread defeats contextual typing — cast restores the literal types

describe("cnc dice", () => {

	beforeEach(() => {
		clearTestInts();
	});

	describe("parse", () => {

		test("a d12 pool parses count and sides", () => {
			const dice = Dice.parse("3d12");
			expect(dice?.diceParts[0].count).toBe(3);
			expect(dice?.diceParts[0].sides).toBe(12);
		});

		test("QUIRK: a bare 'd12' parses count as NaN — the optional count group is added with unary plus", () => {
			const dice = Dice.parse("d12");
			expect(Number.isNaN(dice?.diceParts[0].count)).toBe(true);
		});

		test("a vs target parses as GreaterThanOrEqual with the vs alias", () => {
			expect(Dice.parse("3d12 vs 10")?.test).toEqual({ type: TestType.GreaterThanOrEqual, value: 10, hidden: false, alias: "vs" });
		});

		test("a hidden vs target keeps its pipes", () => {
			expect(Dice.parse("3d12 vs ||10||")?.test).toMatchObject({ value: 10, hidden: true });
		});

	});

	describe("DicePart.create", () => {

		test("defaults to a single d12 — sides are fixed at 12", () => {
			const part = DicePart.create({});
			expect(part.count).toBe(1);
			expect(part.sides).toBe(12);
		});

		test("sides cannot be overridden — create hardcodes 12", () => {
			expect(DicePart.create({ sides: 20 }).sides).toBe(12);
		});

	});

	describe("grading (default vs 8)", () => {

		test("a 12 plus a success beats the default target", () => {
			expect(mkCncRoll([12, 8, 3]).toString()).toBe("[success] ⟵ [12,8,3]3d12 (**2**)");
		});

		test("all sub-target dice fail", () => {
			expect(mkCncRoll([5, 4, 3]).toString()).toBe("[failure] ⟵ [5,4,3]3d12 (**0**)");
		});

		test("all 1s are a critical failure with negative successes", () => {
			expect(mkCncRoll([1, 1, 1]).toString()).toBe("[critical-failure] ⟵ [1,1,1]3d12 (**-3**)");
		});

		test("a crit die adds two successes and a total arrow", () => {
			expect(mkCncRoll([12], [12]).toString()).toBe("[success] ⟵ [12]1d12 (**1**) + [12]1d12 (**2**) -> **3**");
		});

		test("a non-crit exploded die adds one success", () => {
			expect(mkCncRoll([8], [9]).toString()).toBe("[success] ⟵ [8]1d12 (**1**) + [9]1d12 (**1**) -> **2**");
		});

	});

	describe("grading (custom vs)", () => {

		test("the vs value comes from the test, not the default 8", () => {
			const roll = DiceRoll.fromCore({
				objectType: "DiceRoll", gameType: 0, id: "r",
				dice: { objectType: "Dice", gameType: 0, id: "d", diceParts: [{ objectType: "DicePart", gameType: 0, id: "p", count: 2, sides: 12, description: "", modifier: 0, noSort: false, test: { type: TestType.GreaterThanOrEqual, value: 9, hidden: false, alias: "vs" } }] },
				rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "pr", dice: { objectType: "DicePart", gameType: 0, id: "p", count: 2, sides: 12, description: "", modifier: 0, noSort: false }, rolls: [8, 8] }],
			});
			expect(roll.toString()).toBe("[failure] ⟵ [8,8]2d12 vs 9 (**0**)");
		});

		test("QUIRK: an explicit vs 8 renders identically to the default — the 'vs N' annotation is suppressed for 8", () => {
			const roll = DiceRoll.fromCore({
				objectType: "DiceRoll", gameType: 0, id: "r",
				dice: { objectType: "Dice", gameType: 0, id: "d", diceParts: [{ objectType: "DicePart", gameType: 0, id: "p", count: 2, sides: 12, description: "", modifier: 0, noSort: false, test: { type: TestType.GreaterThanOrEqual, value: 8, hidden: false, alias: "vs" } }] },
				rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "pr", dice: { objectType: "DicePart", gameType: 0, id: "p", count: 2, sides: 12, description: "", modifier: 0, noSort: false }, rolls: [8, 3] }],
			});
			expect(roll.toString()).toBe("[success] ⟵ [8,3]2d12 (**1**)");
		});

	});

	describe("end-to-end roll", () => {

		test("12s explode into a crit dice part through the testing seam — the crit die is RE-ROLLED, not reused", () => {
			// base rollDice(2,12) pops [12,5]; DiceExplode re-rolls the 12 via rollDie -> pops 9
			seeded(12, 5, 9);
			const group = DiceGroup.parse("2d12");
			const groupRoll = DiceGroupRoll.create(group);
			expect(groupRoll.rolls[0].rolls).toHaveLength(2); // base + crit part
			expect(remainingTestInts()).toEqual([]); // drained — the re-roll consumed the third value
			// QUIRK: the toString overload demands an outputType but the implementation ignores it
			expect(groupRoll.toString(DiceOutputType.M)).toBe("[success] ⟵ [12,5]2d12 (**1**) + [9]1d12 (**1**) -> **2**");
		});

		test("a re-rolled 12 chain-explodes — the second explosion adds two more successes", () => {
			// base [12,5]; the 12 re-rolls a 12 (chain), which re-rolls a 9 to terminate
			seeded(12, 5, 12, 9);
			const group = DiceGroup.parse("2d12");
			const groupRoll = DiceGroupRoll.create(group);
			expect(remainingTestInts()).toEqual([]); // drained through the whole chain
			expect(groupRoll.toString(DiceOutputType.M)).toBe("[success] ⟵ [12,5]2d12 (**1**) + [12,9]2d12 (**3**) -> **4**");
		});

		test("no 12s means no crit part", () => {
			seeded(5, 4);
			const group = DiceGroup.parse("2d12");
			const groupRoll = DiceGroupRoll.create(group);
			expect(groupRoll.rolls[0].rolls).toHaveLength(1);
			expect(remainingTestInts()).toEqual([]); // drained — no explosion re-rolls happened
		});

		test("Dice.roll quickRolls the parsed pool", () => {
			seeded(7, 9);
			expect(Dice.roll("2d12")).toBe(16);
			expect(remainingTestInts()).toEqual([]);
		});

	});

});