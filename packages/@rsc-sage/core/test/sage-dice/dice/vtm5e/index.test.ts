import { describe, expect, test } from "vitest";

// vtm5e emoji output resolves through @rsc-sage/env's getCodeName(), which reads
// process.env.codeName (cached on first access) — pin it to dev before any toString
process.env.codeName = "dev";

import type { DiceCore, DiceGroupCore, DicePartCore, DicePartRollCore } from "../../../../build/sage-dice/dice/base/types.js";

const { Dice, DiceGroup, DicePart, DiceRoll } = await import("../../../../build/sage-dice/dice/vtm5e/index.js");
const { DiceOutputType } = await import("@rsc-sage/data");
const { TestType } = await import("../../../../build/sage-dice/common.js");

// dev-environment emoji ids (getEmoji() switches on getCodeName())
const HB = "<:vtm5_hunger_bestial:1283543338238349363>";
const HF = "<:vtm5_hunger_failure:1283543347725733991>";
const HS = "<:vtm5_hunger_success:1283543378306400356>";
const HM = "<:vtm5_hunger_messy:1283543361797755045>";
const F = "<:vtm5_failure:1283543328763150379>";
const S = "<:vtm5_success:1283543387001196618>";
const C = "<:vtm5_critical:1283543316184567840>";

// vtm5e grading output lives on DiceGroupRoll.toString — manual cores pin the boundaries
const mkVtmGroup = (rolls: number[], hunger?: number, vs?: number) => {
	const partCore = { objectType: "DicePart", gameType: 0, id: "p", count: rolls.length, sides: 10, description: "", modifier: 0, noSort: false, hunger, ...(vs ? { test: { type: TestType.GreaterThanOrEqual, value: vs, hidden: false, alias: "vs" } } : {}) } as DicePartCore;
	const diceCore = { objectType: "Dice", gameType: 0, id: "d", diceParts: [partCore] } as DiceCore;
	const groupCore = { objectType: "DiceGroup", gameType: 0, id: "g", dice: [diceCore], diceSecretMethodType: 0 } as DiceGroupCore;
	const rollCore = { objectType: "DicePartRoll", gameType: 0, id: "pr", dice: partCore, rolls } as DicePartRollCore;
	return DiceGroup.Roll.fromCore({ objectType: "DiceGroupRoll", gameType: 0, id: "gr", diceGroup: groupCore, rolls: [{ objectType: "DiceRoll", gameType: 0, id: "r", dice: diceCore, rolls: [rollCore] }] });
};

describe("vtm5e dice", () => {

	describe("parse", () => {

		test("3d10h1 parses count, sides, and hunger", () => {
			const part = Dice.parse("3d10h1")?.diceParts[0];
			expect(part?.count).toBe(3);
			expect(part?.sides).toBe(10);
			expect(part?.hunger).toBe(1);
			expect(part?.hasHunger).toBe(true);
		});

		test("the spaced hunger form (3d10 1h) parses identically", () => {
			expect(Dice.parse("3d10 1h")?.diceParts[0].hunger).toBe(1);
		});

		test("QUIRK: a bare 'd10' parses count as NaN — the optional count group is added with unary plus", () => {
			expect(Number.isNaN(Dice.parse("d10")?.diceParts[0].count)).toBe(true);
		});

		test("a vs target parses with the vs alias", () => {
			expect(Dice.parse("3d10h1 vs 4")?.test).toEqual({ type: TestType.GreaterThanOrEqual, value: 4, hidden: false, alias: "vs" });
		});

		test("a part without hunger reports hasHunger false", () => {
			expect(Dice.parse("3d10")?.diceParts[0].hasHunger).toBe(false);
		});

		test("isD10 detects the vtm5e base die", () => {
			expect(Dice.parse("3d10")?.isD10).toBe(true);
		});

	});

	describe("grading (no vs)", () => {

		test("successes count 6-9s and tens; the leading emoji string is grade-sorted", () => {
			expect(mkVtmGroup([7, 8, 3]).toString()).toBe(`${F}${S}${S} (2) ⟵ [${S}${S}${F}]3d10`);
		});

		test("a pair of tens adds two bonus successes", () => {
			expect(mkVtmGroup([10, 10, 3]).toString()).toBe(`${F}${C}${C} (4) ⟵ [${C}${C}${F}]3d10`);
		});

		test("QUIRK: a single ten adds NO bonus — the critical bonus rounds odd crit counts down to zero", () => {
			expect(mkVtmGroup([10, 3]).toString()).toBe(`${F}${C} (1) ⟵ [${C}${F}]2d10`);
		});

		test("hunger dice grade separately and a hunger 1 is bestial", () => {
			expect(mkVtmGroup([1, 7, 8], 1).toString()).toBe(`${HB}${S}${S} (2) ⟵ [${S}${S}]2d10 + [${HB}]1d10h`);
		});

		test("a hunger 10 is a messy crit, not a plain one", () => {
			expect(mkVtmGroup([10], 1).toString()).toContain(HM);
		});

	});

	describe("grading (vs)", () => {

		test("meeting the target is a success", () => {
			expect(mkVtmGroup([7, 8, 3], 0, 2).toString()).toBe(`${S} (2) ⟵ [${S}${S}${F}]3d10 vs 2`);
		});

		test("falling short is a failure", () => {
			expect(mkVtmGroup([7, 8, 3], 0, 5).toString()).toBe(`${F} (2) ⟵ [${S}${S}${F}]3d10 vs 5`);
		});

		test("a crit pair against the target grades critical", () => {
			expect(mkVtmGroup([10, 10, 3], 0, 4).toString()).toBe(`${C} (4) ⟵ [${C}${C}${F}]3d10 vs 4`);
		});

		test("QUIRK: a messy failure grades 'B' but renders as the literal string — rollGradeToEmoji only finds the bestial emoji on hunger dice that actually rolled 1", () => {
			// two tens with one hunger die: C+M > 1 makes it critical, the M makes it messy,
			// and falling short of the vs grades "B" — but no hunger die rolled a 1, so toEmoji
			// falls through its switch and returns the raw grade string
			const output = mkVtmGroup([10, 10], 1, 9).toString();
			expect(output.startsWith("B (")).toBe(true);
			expect(output).not.toContain(HB);
		});

	});

	describe("output wiring", () => {

		test("QUIRK: vtm5e grading output lives on DiceGroupRoll.toString — a bare DiceRoll falls back to the base renderer", () => {
			const roll = DiceRoll.fromCore({
				objectType: "DiceRoll", gameType: 0, id: "r",
				dice: { objectType: "Dice", gameType: 0, id: "d", diceParts: [{ objectType: "DicePart", gameType: 0, id: "p", count: 3, sides: 10, description: "", modifier: 0, noSort: false }] },
				rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "pr", dice: { objectType: "DicePart", gameType: 0, id: "p", count: 3, sides: 10, description: "", modifier: 0, noSort: false }, rolls: [7, 8, 3] }],
			});
			const output = roll.toString();
			expect(output).not.toContain("vtm5_"); // no vtm5e emoji — base renderer
			expect(output).toContain("3d10");
		});

		test("the group roll honors a configured diceOutputType", () => {
			const partCore = { objectType: "DicePart", gameType: 0, id: "p", count: 2, sides: 10, description: "", modifier: 0, noSort: false } as DicePartCore;
			const diceCore = { objectType: "Dice", gameType: 0, id: "d", diceParts: [partCore] } as DiceCore;
			const groupCore = { objectType: "DiceGroup", gameType: 0, id: "g", dice: [diceCore], diceOutputType: DiceOutputType.XXS, diceSecretMethodType: 0 } as DiceGroupCore;
			const rollCore = { objectType: "DicePartRoll", gameType: 0, id: "pr", dice: partCore, rolls: [7, 8] } as DicePartRollCore;
			const groupRoll = DiceGroup.Roll.fromCore({ objectType: "DiceGroupRoll", gameType: 0, id: "gr", diceGroup: groupCore, rolls: [{ objectType: "DiceRoll", gameType: 0, id: "r", dice: diceCore, rolls: [rollCore] }] });
			// XXS without a vs target shows just the success count
			expect(groupRoll.toString()).toBe("2");
		});

		test("DicePart.create defaults to a single d10", () => {
			const part = DicePart.create({});
			expect(part.count).toBe(1);
			expect(part.sides).toBe(10);
		});

	});

});