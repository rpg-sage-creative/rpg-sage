import { describe, expect, test } from "vitest";
import { DiceDropKeepType } from "@rsc-sage/game";
import type { DiceCore, DiceGroupCore, DicePartCore, DiceRollCore } from "../../../../build/sage-dice/dice/base/types.js";
import { TestType } from "../../../../build/sage-dice/common.js";
import { shiftDie, DiceGroup, DicePart } from "../../../../build/sage-dice/dice/e20/index.js";

// e20 group-roll grading reads rolls[0] as the d20 and rolls[1+] as skill dice;
// manual cores pin the DIF boundaries without touching the roll seam
const mkE20Group = (d20Roll: number, skillRolls: number[], opts: { skillDie?: string; sides?: number; test?: { type: number; value: number; hidden: boolean; alias: string } } = {}) => {
	const { skillDie = "d6", sides = 6, test: difTest } = opts;
	const d20Part = { objectType: "DicePart", gameType: 0, id: "p1", count: 1, sides: 20, description: "", modifier: 0, noSort: false, skillDie: "d20" } as DicePartCore;
	const d20Dice = { objectType: "Dice", gameType: 0, id: "d1", diceParts: [d20Part] } as DiceCore;
	const d20RollCore = { objectType: "DiceRoll", gameType: 0, id: "r1", dice: d20Dice, rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "pr1", dice: d20Part, rolls: [d20Roll] }] } as DiceRollCore;
	const skillPart = { objectType: "DicePart", gameType: 0, id: "p2", count: skillRolls.length, sides, description: "", modifier: 0, noSort: false, skillDie, ...(difTest ? { test: difTest } : {}) } as DicePartCore;
	const skillDice = { objectType: "Dice", gameType: 0, id: "d2", diceParts: [skillPart] } as DiceCore;
	const skillRollCore = { objectType: "DiceRoll", gameType: 0, id: "r2", dice: skillDice, rolls: [{ objectType: "DicePartRoll", gameType: 0, id: "pr2", dice: skillPart, rolls: skillRolls }] } as DiceRollCore;
	const groupCore = { objectType: "DiceGroup", gameType: 0, id: "g", dice: [d20Dice, skillDice], diceSecretMethodType: 0 } as DiceGroupCore;
	return DiceGroup.Roll.fromCore({ objectType: "DiceGroupRoll", gameType: 0, id: "gr", diceGroup: groupCore, rolls: [d20RollCore, skillRollCore] });
};

const dif15 = { type: TestType.GreaterThanOrEqual, value: 15, hidden: false, alias: "dif" };

describe("e20 dice", () => {

	describe("shiftDie", () => {

		test("walks the skill-die ladder up and down", () => {
			const up = shiftDie("d4", ["+1"]);
			expect(up.shiftedDie).toBe("d6");
			expect(up.label).toBe("+d6↑");
			const down = shiftDie("d4", ["-1"]);
			expect(down.shiftedDie).toBe("d2");
			expect(down.label).toBe("+d2↓");
		});

		test("shifts from fumble can become rollable", () => {
			const shifted = shiftDie("fumble", ["+2"]);
			expect(shifted.shiftedDie).toBe("d20");
			expect(shifted.rollable).toBe(true);
		});

		test("the ladder caps at critical and floors at fumble", () => {
			expect(shiftDie("critical", ["+1"]).shiftedDie).toBe("critical");
			expect(shiftDie("fumble", ["-1"]).shiftedDie).toBe("fumble");
		});

		test("success shifts up into critical", () => {
			const shifted = shiftDie("success", ["+1"]);
			expect(shifted.shiftedDie).toBe("critical");
			expect(shifted.successOrCritical).toBe(true);
		});

		test("QUIRK: d20 sits mid-ladder — +1 from d20 lands on d2, not above it", () => {
			const shifted = shiftDie("d20", ["+1"]);
			expect(shifted.shiftedDie).toBe("d2");
			expect(shifted.d20).toBe(false);
		});

		test("3d6 shifts up into auto-success", () => {
			expect(shiftDie("3d6", ["+1"]).shiftedDie).toBe("success");
		});

		test("no shifts leaves the die unchanged with an empty arrow", () => {
			const shifted = shiftDie("d8", []);
			expect(shifted.shiftedDie).toBe("d8");
			expect(shifted.shiftArrow).toBe("");
			expect(shifted.shiftNumber).toBe(0);
		});

		test("QUIRK: opposing shifts cancel to a net-zero shift — the die is still 'shifted' but lands on itself", () => {
			const shifted = shiftDie("d6", ["+1", "-1"]);
			expect(shifted.shiftedDie).toBe("d6");
			expect(shifted.shiftArrow).toBe("");
			expect(shifted.shiftNumber).toBe(0);
		});

		test("multi-die rungs parse into count/sides", () => {
			const single = shiftDie("d4", ["+1"]); // d6 — a single-die rung has no count
			expect(single.count).toBeUndefined();
			expect(single.sides).toBe(6);
			const multi = shiftDie("2d8", ["+1"]); // 3d6
			expect(multi.shiftedDie).toBe("3d6");
			expect(multi.count).toBe(3);
			expect(multi.sides).toBe(6);
		});

		test("non-rollable labels are spelled out", () => {
			expect(shiftDie("fumble", []).label).toBe("Fumble");
			expect(shiftDie("fail", []).label).toBe("Auto Fail");
			expect(shiftDie("success", []).label).toBe("Auto Success");
			expect(shiftDie("critical", []).label).toBe("Critical Success");
		});

	});

	describe("parse suffixes", () => {

		test("d6e parses edge into keep-highest-1", () => {
			const part = DiceGroup.parse("d6e")?.dice[0].diceParts[0];
			expect(part?.dropKeep).toEqual({ type: DiceDropKeepType.KeepHighest, value: 1 });
		});

		test("d6s parses snag into keep-lowest-1", () => {
			const part = DiceGroup.parse("d6s")?.dice[0].diceParts[0];
			expect(part?.dropKeep).toEqual({ type: DiceDropKeepType.KeepLowest, value: 1 });
		});

		test("QUIRK: edge+snag together cancel — no dropKeep at all", () => {
			expect(DiceGroup.parse("d6es")?.dice[0].diceParts[0].dropKeep).toBeUndefined();
		});

		test("up-shifts are applied at parse time — d4up2 becomes a shifted d8", () => {
			const part = DiceGroup.parse("d4up2")?.dice[0].diceParts[0];
			expect(part?.skillDie).toBe("d8");
			expect(part?.shiftedDesc).toBe("d4↑2");
			expect(part?.wasShifted).toBe(true);
		});

		test("down-shifts are applied at parse time — d8dn1 becomes a shifted d6", () => {
			const part = DiceGroup.parse("d8dn1")?.dice[0].diceParts[0];
			expect(part?.skillDie).toBe("d6");
			expect(part?.shiftedDesc).toBe("d8↓1");
		});

		test("arrow notation shifts too — d4↑1 becomes a shifted d6", () => {
			const part = DiceGroup.parse("d4↑1")?.dice[0].diceParts[0];
			expect(part?.skillDie).toBe("d6");
			expect(part?.shiftedDesc).toBe("d4↑1");
		});

		test("specialization (*) adds the d20 and steps the ladder down", () => {
			const group = DiceGroup.parse("d8*");
			expect(group?.dice.map(die => die.diceParts[0].skillDie)).toEqual(["d20", "d8", "d6", "d4", "d2"]);
			expect(group?.dice[1].diceParts[0].sign).toBe("+");
			expect(group?.dice[1].diceParts[0].hasSpecialization).toBe(true);
		});

		test("a DIF target parses with the dif alias", () => {
			expect(DiceGroup.parse("d6 vs dif 15")?.dice[0].test).toEqual({ type: TestType.GreaterThanOrEqual, value: 15, hidden: false, alias: "dif" });
		});

	});

	describe("DicePart.create skillDie defaults", () => {

		test("1d20 becomes 'd20' — the leading 1 is stripped", () => {
			expect(DicePart.create({ count: 1, sides: 20 }).skillDie).toBe("d20");
		});

		test("multi-die rungs keep their count", () => {
			expect(DicePart.create({ count: 2, sides: 6 }).skillDie).toBe("2d6");
		});

		test("a sides-only part defaults to a single die", () => {
			expect(DicePart.create({ sides: 4 }).skillDie).toBe("d4");
		});

		test("QUIRK: hasShift sums up and down shifts — up1+dn1 is still 'shifted' even though the net shift is zero", () => {
			const part = DicePart.create({ count: 1, sides: 6, upShift: 1, downShift: 1 });
			expect(part.hasShift).toBe(true);
		});

	});

	describe("group-roll grading", () => {

		test("beating the DIF is a success showing d20 + skill total", () => {
			expect(mkE20Group(15, [4], { test: dif15 }).toString()).toBe("[success] <b>19</b> DIF 15 ⟵ [15]1d20; [4]1d6");
		});

		test("a natural 1 on the d20 is a critical failure", () => {
			expect(mkE20Group(1, [3], { test: dif15 }).toString()).toBe("[critical-failure] <b>4</b> DIF 15 ⟵ [<i>1</i>]1d20; [3]1d6");
		});

		test("a maxed skill die is a critical success", () => {
			expect(mkE20Group(15, [6], { test: dif15 }).toString()).toBe("[critical-success] <b>21</b> DIF 15 ⟵ [15]1d20; [<b>6</b>]1d6");
		});

		test("without a DIF there is no emoji for an ordinary total", () => {
			expect(mkE20Group(15, [4]).toString()).toBe("<b>19</b> ⟵ [15]1d20; [4]1d6");
		});

		test("without a DIF a maxed skill die is still a critical success", () => {
			expect(mkE20Group(15, [6]).toString()).toBe("[critical-success] <b>21</b> ⟵ [15]1d20; [<b>6</b>]1d6");
		});

		test("without a DIF a natural 1 is still a critical failure", () => {
			expect(mkE20Group(1, [4]).toString()).toBe("[critical-failure] <b>5</b> ⟵ [<i>1</i>]1d20; [4]1d6");
		});

		test("non-rollable success shows its label instead of a total", () => {
			expect(mkE20Group(15, [], { skillDie: "success", sides: 0 }).toString()).toBe("[success] <b>Auto Success</b>");
		});

		test("non-rollable fumble shows its label", () => {
			expect(mkE20Group(15, [], { skillDie: "fumble", sides: 0 }).toString()).toBe("[critical-failure] <b>Fumble</b>");
		});

		test("a multi-die skill part totals into the DIF check", () => {
			expect(mkE20Group(15, [4, 6], { test: dif15 }).toString()).toBe("[critical-success] <b>25</b> DIF 15 ⟵ [15]1d20; [4, <b>6</b>]2d6");
		});

	});

});