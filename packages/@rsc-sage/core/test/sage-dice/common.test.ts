import { describe, expect, test } from "vitest";
import { DiceDropKeepType } from "@rsc-sage/game";
import type { TokenData } from "@rsc-utils/token-string-utils";
import type { TDiceRoll } from "../../build/sage-dice/dice/base/types.js";
import {
	createValueTestData,
	decreaseGrade,
	DieRollGrade,
	gradeRoll,
	gradeToEmoji,
	increaseGrade,
	isGradeFailure,
	isGradeSuccess,
	mapRollToJson,
	parseTestTargetValue,
	parseTestType,
	parseValueTestData,
	sumDicePartRolls,
	sumDropKeep,
	testRoll,
	UNICODE_LEFT_ARROW,
	TestType,
	type TTestData,
} from "../../build/sage-dice/common.js";

describe("common", () => {

	describe("sumDropKeep", () => {

		const rolls = [4, 2, 6];

		test("without dropKeep it sums everything", () => {
			expect(sumDropKeep(rolls)).toBe(12);
		});

		test("DropHighest removes the highest value", () => {
			expect(sumDropKeep(rolls, { type: DiceDropKeepType.DropHighest, value: 1 })).toBe(6);
		});

		test("DropLowest removes the lowest value", () => {
			expect(sumDropKeep(rolls, { type: DiceDropKeepType.DropLowest, value: 1 })).toBe(10);
		});

		test("KeepHighest keeps the top values", () => {
			expect(sumDropKeep(rolls, { type: DiceDropKeepType.KeepHighest, value: 2 })).toBe(10);
		});

		test("KeepLowest keeps the bottom values", () => {
			expect(sumDropKeep(rolls, { type: DiceDropKeepType.KeepLowest, value: 1 })).toBe(2);
		});

		test("an invalid dropKeep type warns and sums everything", () => {
			expect(sumDropKeep(rolls, { type: 99 as DiceDropKeepType, value: 1 })).toBe(12);
		});

		test("DESIGN: the input array is never mutated", () => {
			const values = [4, 2, 6];
			sumDropKeep(values, { type: DiceDropKeepType.DropHighest, value: 1 });
			expect(values).toEqual([4, 2, 6]);
		});

	});

	describe("sumDicePartRolls", () => {

		test("plain totals sum", () => {
			expect(sumDicePartRolls([{ total: 3 }, { total: 4 }])).toBe(7);
		});

		test("QUIRK: the '-' branch adds total verbatim — it is identical to the default branch, so correctness depends on callers passing pre-negated totals", () => {
			// a raw {sign:"-", total:5} ADDS 5; real DicePartRoll totals are already negated for minus parts
			expect(sumDicePartRolls([{ sign: "-", total: 5 }, { total: 2 }])).toBe(7);
			expect(sumDicePartRolls([{ sign: "-", total: -5 }, { total: 2 }])).toBe(-3);
		});

		test("QUIRK: a leading '*' part folds the running total to zero (the reduce seeds at 0)", () => {
			expect(sumDicePartRolls([{ sign: "*", total: 3 }, { total: 2 }])).toBe(2);
		});

		test("a trailing '*' part multiplies the accumulated total", () => {
			expect(sumDicePartRolls([{ total: 2 }, { sign: "*", total: 3 }])).toBe(6);
		});

		test("QUIRK: dividing by zero yields Infinity silently", () => {
			expect(sumDicePartRolls([{ total: 4 }, { sign: "/", total: 0 }])).toBe(Infinity);
		});

		test("an empty list sums to 0", () => {
			expect(sumDicePartRolls([])).toBe(0);
		});

	});

	describe("parseTestType", () => {

		test("resolves word aliases and symbols for every comparison type", () => {
			expect(parseTestType("eq")).toBe(TestType.Equal);
			expect(parseTestType("=")).toBe(TestType.Equal);
			expect(parseTestType("==")).toBe(TestType.Equal);
			expect(parseTestType("gt")).toBe(TestType.GreaterThan);
			expect(parseTestType(">")).toBe(TestType.GreaterThan);
			expect(parseTestType("gteq")).toBe(TestType.GreaterThanOrEqual);
			expect(parseTestType("gte")).toBe(TestType.GreaterThanOrEqual);
			expect(parseTestType(">=")).toBe(TestType.GreaterThanOrEqual);
			expect(parseTestType("lt")).toBe(TestType.LessThan);
			expect(parseTestType("<")).toBe(TestType.LessThan);
			expect(parseTestType("lteq")).toBe(TestType.LessThanOrEqual);
			expect(parseTestType("<=")).toBe(TestType.LessThanOrEqual);
		});

		test("unknown and empty input resolve to None", () => {
			expect(parseTestType("bogus")).toBe(TestType.None);
			expect(parseTestType("")).toBe(TestType.None);
		});

		test('QUIRK: "==>" is not an alias — it resolves to None', () => {
			expect(parseTestType("==>")).toBe(TestType.None);
		});

	});

	describe("createValueTestData", () => {

		test("defaults the alias from the test type", () => {
			expect(createValueTestData(TestType.Equal, 15, false)).toEqual({ type: TestType.Equal, value: 15, hidden: false, alias: "=" });
			expect(createValueTestData(TestType.GreaterThanOrEqual, 15, true)).toEqual({ type: TestType.GreaterThanOrEqual, value: 15, hidden: true, alias: ">=" });
		});

		test("accepts an explicit alias", () => {
			expect(createValueTestData(TestType.GreaterThanOrEqual, 15, false, "ac").alias).toBe("ac");
		});

	});

	describe("parseTestTargetValue", () => {

		test("a plain number parses with hidden false", () => {
			expect(parseTestTargetValue("15")).toEqual({ value: 15, hidden: false });
		});

		test("pipe-wrapped values are hidden", () => {
			expect(parseTestTargetValue("||15||")).toEqual({ value: 15, hidden: true });
		});

		test("math expressions are evaluated", () => {
			expect(parseTestTargetValue("(3+2)*2")).toEqual({ value: 10, hidden: false });
		});

		test("QUIRK: unparseable and empty input silently yield 0 (evalMath throws internally and is caught)", () => {
			expect(parseTestTargetValue("abc")).toEqual({ value: 0, hidden: false });
			expect(parseTestTargetValue("")).toEqual({ value: 0, hidden: false });
		});

	});

	describe("parseValueTestData", () => {

		test("a token without matches yields undefined", () => {
			expect(parseValueTestData({ token: "x" } as unknown as TokenData)).toBeUndefined();
		});

		test("a token with matches builds a value test", () => {
			const token = { key: "test", matches: [">=", "15"], groups: undefined, token: ">= 15" } as unknown as TokenData;
			expect(parseValueTestData(token)).toMatchObject({ type: TestType.GreaterThanOrEqual, value: 15 });
		});

	});

	describe("testRoll", () => {

		// testRoll/gradeRoll are typed against the full TDiceRoll class; they only read total + dice.test
		const roll = (test?: TTestData): TDiceRoll => ({ total: 15, dice: test ? { test } : {} }) as unknown as TDiceRoll;

		test("Equal compares equality", () => {
			expect(testRoll(roll({ type: TestType.Equal, value: 15, hidden: false }))).toBe(true);
			expect(testRoll(roll({ type: TestType.Equal, value: 14, hidden: false }))).toBe(false);
		});

		test("GreaterThan is strict", () => {
			expect(testRoll(roll({ type: TestType.GreaterThan, value: 14, hidden: false }))).toBe(true);
			expect(testRoll(roll({ type: TestType.GreaterThan, value: 15, hidden: false }))).toBe(false);
		});

		test("GreaterThanOrEqual includes equality", () => {
			expect(testRoll(roll({ type: TestType.GreaterThanOrEqual, value: 15, hidden: false }))).toBe(true);
		});

		test("LessThan and LessThanOrEqual compare downward", () => {
			expect(testRoll(roll({ type: TestType.LessThan, value: 16, hidden: false }))).toBe(true);
			expect(testRoll(roll({ type: TestType.LessThanOrEqual, value: 15, hidden: false }))).toBe(true);
		});

		test("QUIRK: a None test type warns and yields undefined instead of throwing", () => {
			expect(testRoll(roll({ type: TestType.None, value: 15, hidden: false }))).toBeUndefined();
		});

		test("a roll without a test yields undefined", () => {
			expect(testRoll(roll(undefined))).toBeUndefined();
		});

	});

	describe("grade helpers", () => {

		test("isGradeSuccess covers Success and CriticalSuccess only", () => {
			expect(isGradeSuccess(DieRollGrade.Success)).toBe(true);
			expect(isGradeSuccess(DieRollGrade.CriticalSuccess)).toBe(true);
			expect(isGradeSuccess(DieRollGrade.Failure)).toBe(false);
			expect(isGradeSuccess(DieRollGrade.Unknown)).toBe(false);
		});

		test("isGradeFailure covers Failure and CriticalFailure only", () => {
			expect(isGradeFailure(DieRollGrade.Failure)).toBe(true);
			expect(isGradeFailure(DieRollGrade.CriticalFailure)).toBe(true);
			expect(isGradeFailure(DieRollGrade.Success)).toBe(false);
		});

		test("increaseGrade steps up and caps at CriticalSuccess", () => {
			expect(increaseGrade(DieRollGrade.CriticalFailure)).toBe(DieRollGrade.Failure);
			expect(increaseGrade(DieRollGrade.Failure)).toBe(DieRollGrade.Success);
			expect(increaseGrade(DieRollGrade.Success)).toBe(DieRollGrade.CriticalSuccess);
			expect(increaseGrade(DieRollGrade.CriticalSuccess)).toBe(DieRollGrade.CriticalSuccess);
		});

		test("decreaseGrade steps down and caps at CriticalFailure", () => {
			expect(decreaseGrade(DieRollGrade.Success)).toBe(DieRollGrade.Failure);
			expect(decreaseGrade(DieRollGrade.Failure)).toBe(DieRollGrade.CriticalFailure);
			expect(decreaseGrade(DieRollGrade.CriticalFailure)).toBe(DieRollGrade.CriticalFailure);
		});

		test("QUIRK: the Unknown rung is asymmetric — increaseGrade(Unknown) yields CriticalFailure but decreaseGrade(Unknown) stays Unknown", () => {
			expect(increaseGrade(DieRollGrade.Unknown)).toBe(DieRollGrade.CriticalFailure);
			expect(decreaseGrade(DieRollGrade.Unknown)).toBe(DieRollGrade.Unknown);
		});

		test("gradeToEmoji maps every grade", () => {
			expect(gradeToEmoji(DieRollGrade.Unknown)).toBeUndefined();
			expect(gradeToEmoji(DieRollGrade.CriticalFailure)).toBe("[critical-failure]");
			expect(gradeToEmoji(DieRollGrade.Failure)).toBe("[failure]");
			expect(gradeToEmoji(DieRollGrade.Success)).toBe("[success]");
			expect(gradeToEmoji(DieRollGrade.CriticalSuccess)).toBe("[critical-success]");
		});

		test("gradeRoll grades against a test", () => {
			const passing = { total: 15, dice: { test: { type: TestType.GreaterThanOrEqual, value: 15, hidden: false } } } as unknown as TDiceRoll;
			const failing = { total: 14, dice: { test: { type: TestType.GreaterThanOrEqual, value: 15, hidden: false } } } as unknown as TDiceRoll;
			expect(gradeRoll(passing)).toBe(DieRollGrade.Success);
			expect(gradeRoll(failing)).toBe(DieRollGrade.Failure);
		});

		test("gradeRoll without a test is Unknown", () => {
			expect(gradeRoll({ total: 15, dice: {} } as unknown as TDiceRoll)).toBe(DieRollGrade.Unknown);
		});

		test("UNICODE_LEFT_ARROW is the shared roll-output arrow", () => {
			expect(UNICODE_LEFT_ARROW).toBe("⟵");
		});

	});

	describe("mapRollToJson", () => {

		test("QUIRK: mapRollToJson actually ROLLS the die before serializing — the name promises a pure mapping", () => {
			let rollCount = 0;
			const fakeDie = {
				roll: () => {
					rollCount++;
					return { toJSON: () => ({ rolled: true }) };
				},
			};
			const result = mapRollToJson(fakeDie as never);
			expect(rollCount).toBe(1);
			expect(result).toEqual({ rolled: true });
		});

	});

});