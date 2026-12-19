import { describe, expect, test } from "vitest";
import { TestType } from "../../../../build/sage-dice/common.js";
import { Dice, DicePart, DiceRoll } from "../../../../build/sage-dice/dice/quest/index.js";

// quest grading lives in a module-private gradeResults; manual cores pin its boundaries
const mkQuestRoll = (total: number, test?: { type: TestType; value: number }) => DiceRoll.fromCore({
	objectType: "DiceRoll", gameType: 0, id: "r",
	dice: {
		objectType: "Dice", gameType: 0, id: "d",
		diceParts: [{ objectType: "DicePart", gameType: 0, id: "p", count: 1, sides: 20, description: "", modifier: 0, noSort: false, ...(test ? { test: { ...test, hidden: false, alias: "vs" } } : {}) }],
	},
	rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "pr", dice: { objectType: "DicePart", gameType: 0, id: "p", count: 1, sides: 20, description: "", modifier: 0, noSort: false }, rolls: [total] }],
});

describe("quest dice", () => {

	describe("parse", () => {

		test("a bare d20 parses with count forced to 1", () => {
			const dice = Dice.parse("d20");
			expect(dice?.diceParts[0].count).toBe(1);
			expect(dice?.diceParts[0].sides).toBe(20);
		});

		test("an explicit count is overridden to 1 — the quest parser only ever rolls one d20", () => {
			expect(Dice.parse("3d20")?.diceParts[0].count).toBe(1);
		});

		test("a vs target parses as GreaterThan", () => {
			expect(Dice.parse("d20 vs 15")?.test).toEqual({ type: TestType.GreaterThan, value: 15, hidden: false, alias: "vs" });
		});

		test("a hidden vs target keeps its pipes", () => {
			expect(Dice.parse("d20 vs ||15||")?.test).toMatchObject({ value: 15, hidden: true });
		});

		test("trailing text becomes the description", () => {
			expect(Dice.parse("d20 sneak attack")?.diceParts[0].description).toContain("sneak");
		});

	});

	describe("DicePart.create", () => {

		test("defaults to a single d20", () => {
			const part = DicePart.create({});
			expect(part.count).toBe(1);
			expect(part.sides).toBe(20);
		});

		test("a target becomes a GreaterThan test", () => {
			// quest's TargetType enum is module-private; 1 = VS
			const part = DicePart.create({ testOrTarget: { type: 1, value: 15, hidden: false } });
			expect(part.test).toMatchObject({ type: TestType.GreaterThan, value: 15, alias: "vs" });
		});

	});

	describe("grading (no test)", () => {

		test("20 is a critical success", () => {
			expect(mkQuestRoll(20).toString()).toBe("20 [critical-success]");
		});

		test("11-19 are successes", () => {
			expect(mkQuestRoll(15).toString()).toBe("15 [success]");
			expect(mkQuestRoll(11).toString()).toBe("11 [success]");
		});

		test("6-10 are failures", () => {
			expect(mkQuestRoll(10).toString()).toBe("10 [failure]");
			expect(mkQuestRoll(6).toString()).toBe("6 [failure]");
		});

		test("2-5 are critical failures", () => {
			expect(mkQuestRoll(5).toString()).toBe("5 [critical-failure]");
			expect(mkQuestRoll(2).toString()).toBe("2 [critical-failure]");
		});

		test("QUIRK: total 1 grades Unknown (:bangbang:) — the > 1 boundary leaves a hole below CriticalFailure", () => {
			expect(mkQuestRoll(1).toString()).toBe("1 :bangbang:");
		});

	});

	describe("grading (vs test)", () => {

		test("beating the target is a success", () => {
			expect(mkQuestRoll(16, { type: TestType.GreaterThan, value: 15 }).toString()).toBe("16 [success]");
		});

		test("QUIRK: tying the target FAILS — the vs comparison is strict greater-than", () => {
			expect(mkQuestRoll(15, { type: TestType.GreaterThan, value: 15 }).toString()).toBe("15 [failure]");
		});

		test("a 20 against a vs test is still graded by the test, not as a critical", () => {
			expect(mkQuestRoll(20, { type: TestType.GreaterThan, value: 15 }).toString()).toBe("20 [success]");
		});

	});

});