import { describe, expect, test } from "vitest";
import { DieRollGrade, decreaseGrade, gradeRoll, gradeToEmoji, increaseGrade, isGradeCritical, isGradeFailure, isGradeSuccess } from "../../build/dice/grade.js";

const data = (type:number, value:number) => ({ hidden:false, type, value });
const GT = 2, GTEQ = 3; // DiceTestType.GreaterThan / GreaterThanOrEqual

describe("DieRollGrade", () => {

	test("the enum orders Unknown through CriticalSuccess", () => {
		expect([ DieRollGrade.Unknown, DieRollGrade.CriticalFailure, DieRollGrade.Failure, DieRollGrade.Success, DieRollGrade.CriticalSuccess ]).toEqual([ 0, 1, 2, 3, 4 ]);
	});

});

describe("grade predicates", () => {

	test("isGradeCritical is true only for the critical grades", () => {
		expect(isGradeCritical(DieRollGrade.CriticalFailure)).toBe(true);
		expect(isGradeCritical(DieRollGrade.CriticalSuccess)).toBe(true);
		expect(isGradeCritical(DieRollGrade.Success)).toBe(false);
	});

	test("isGradeSuccess covers success and critical success", () => {
		expect(isGradeSuccess(DieRollGrade.Success)).toBe(true);
		expect(isGradeSuccess(DieRollGrade.CriticalSuccess)).toBe(true);
		expect(isGradeSuccess(DieRollGrade.Failure)).toBe(false);
	});

	test("isGradeFailure covers failure and critical failure", () => {
		expect(isGradeFailure(DieRollGrade.Failure)).toBe(true);
		expect(isGradeFailure(DieRollGrade.CriticalFailure)).toBe(true);
		expect(isGradeFailure(DieRollGrade.Success)).toBe(false);
	});

});

describe("grade arithmetic", () => {

	test("increaseGrade steps up but caps at critical success", () => {
		expect(increaseGrade(DieRollGrade.Failure)).toBe(DieRollGrade.Success);
		expect(increaseGrade(DieRollGrade.CriticalSuccess)).toBe(DieRollGrade.CriticalSuccess);
	});

	test("increaseGrade on an invalid grade returns Unknown", () => {
		expect(increaseGrade(DieRollGrade.Unknown)).toBe(DieRollGrade.Unknown);
	});

	test("decreaseGrade steps down but floors at critical failure", () => {
		expect(decreaseGrade(DieRollGrade.Success)).toBe(DieRollGrade.Failure);
		expect(decreaseGrade(DieRollGrade.CriticalFailure)).toBe(DieRollGrade.CriticalFailure);
	});

	test("decreaseGrade on an invalid grade returns Unknown", () => {
		expect(decreaseGrade(DieRollGrade.Unknown)).toBe(DieRollGrade.Unknown);
	});

});

describe("gradeToEmoji", () => {

	test("maps valid grades to Sage bracket emoji names", () => {
		expect(gradeToEmoji(DieRollGrade.CriticalFailure)).toBe("[critical-failure]");
		expect(gradeToEmoji(DieRollGrade.Failure)).toBe("[failure]");
		expect(gradeToEmoji(DieRollGrade.Success)).toBe("[success]");
		expect(gradeToEmoji(DieRollGrade.CriticalSuccess)).toBe("[critical-success]");
	});

	test("an invalid grade yields undefined", () => {
		expect(gradeToEmoji(DieRollGrade.Unknown)).toBeUndefined();
	});

});

describe("gradeRoll", () => {

	test("a passing test grades as Success", () => {
		expect(gradeRoll({ test:data(GTEQ, 5), total:6 } as any)).toBe(DieRollGrade.Success);
	});

	test("a failing test grades as Failure", () => {
		expect(gradeRoll({ test:data(GTEQ, 5), total:2 } as any)).toBe(DieRollGrade.Failure);
	});

	test("no test grades as Unknown", () => {
		expect(gradeRoll({ total:1 } as any)).toBe(DieRollGrade.Unknown);
	});

	test("a GreaterThan test drives the boolean result", () => {
		expect(gradeRoll({ test:data(GT, 5), total:6 } as any)).toBe(DieRollGrade.Success);
		expect(gradeRoll({ test:data(GT, 5), total:5 } as any)).toBe(DieRollGrade.Failure);
	});

});
