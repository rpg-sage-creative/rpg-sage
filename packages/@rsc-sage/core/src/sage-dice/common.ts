import { DiceOutputType, type GameSystemType } from "@rsc-sage/data";
import { DiceDropKeepType, evalMath, type DiceDropKeepData } from "@rsc-sage/game";
import { unpipe } from "@rsc-utils/quoted-string-utils";
import { HasIdCore, type IdCore } from "@rsc-utils/class-utils";
import { sortPrimitive } from "@rsc-utils/collection-utils";
import { Logger } from "@rsc-utils/logger-utils";
import { sumInts } from "@rsc-utils/number-utils";
import type { TokenData } from "@rsc-utils/token-string-utils";
import type { TDiceRoll } from "./dice/base/types.js";

//#region rpg.dice.common.ts

//#region CONST

export const UNICODE_LEFT_ARROW = "\u27f5";

//#endregion

//#region rollDice, sum, toMod

/** @deprecated will be rolled into new DiceManipulation logic */
export function sumDropKeep(values: number[], dropKeep?: DiceDropKeepData): number {
	if (!dropKeep) {
		return sumInts(values);
	}
	const sorted = values.slice().sort(sortPrimitive);
	switch (dropKeep.type) {
		case DiceDropKeepType.DropHighest:
			return sumInts(sorted.slice(0, -dropKeep.value));
		case DiceDropKeepType.DropLowest:
			return sumInts(sorted.slice(dropKeep.value));
		case DiceDropKeepType.KeepHighest:
			return sumInts(sorted.slice(-dropKeep.value));
		case DiceDropKeepType.KeepLowest:
			return sumInts(sorted.slice(0, dropKeep.value));
		default:
			Logger.package("@rsc-sage/core").warn(`Invalid dropKeep.type = ${dropKeep.type} (${DiceDropKeepType[dropKeep.type]})`);
			return sumInts(values);
	}
}

type THasSignAndTotal = { sign?:TSign; total:number; };
/**
 * After the overhaul build is running, this needs to be replaced with new logic: see sumDiceParts from @rsc-sage/game.
 * @TODO replace the flat reduce below with run-grouped arithmetic
 */
export function sumDicePartRolls(dicePartRolls: THasSignAndTotal[]): number {
	return dicePartRolls.reduce((value, dicePartRoll) => {
		if (dicePartRoll.sign === "-") {
			return value + dicePartRoll.total;
		} else if (dicePartRoll.sign === "*") {
			return value * dicePartRoll.total;
		} else if (dicePartRoll.sign === "/") {
			return value / dicePartRoll.total;
		} else {
			return value + dicePartRoll.total;
		}
	}, 0);
}

//#endregion

//#region Tests

export enum TestType { None = 0, Equal = 1, GreaterThan = 2, GreaterThanOrEqual = 3, LessThan = 4, LessThanOrEqual = 5 }

export function parseTestType(testType: string): TestType {
	const cleanedTestTypeString = testType.replace(/=+/g, "=").toLowerCase();
	if (["eq", "="].includes(cleanedTestTypeString)) {
		return TestType.Equal;
	}
	if (["gt", ">"].includes(cleanedTestTypeString)) {
		return TestType.GreaterThan;
	}
	if (["lt", "<"].includes(cleanedTestTypeString)) {
		return TestType.LessThan;
	}
	if (["gteq", "gte", ">="].includes(cleanedTestTypeString)) {
		return TestType.GreaterThanOrEqual;
	}
	if (["lteq", "lte", "<="].includes(cleanedTestTypeString)) {
		return TestType.LessThanOrEqual;
	}
	return TestType.None;
}

const TestTypeAliases = [undefined, "=", ">", ">=", "<", "<=" ];

export type TTestData = { type:TestType; value:number; hidden:boolean; alias?:string; };

export function createValueTestData(type: TestType, value: number, hidden: boolean, alias = TestTypeAliases[type]): TTestData {
	return { type, value, hidden, alias };
}

/** Parses the value, allowing for ||pipes|| and (parens), and returns { value, hidden } (hidden:true if there were pipes). */
export function parseTestTargetValue(rawValue: string): { value:number; hidden:boolean; } {
	// unpipe
	const { hasPipes, unpiped } = unpipe(rawValue);

	// evalMath allows/handles parens
	const value = +evalMath(unpiped) || 0;

	return { hidden:hasPipes, value };
}
export function parseValueTestData(token: TokenData): TTestData | undefined {
	if (token.matches) {
		const type = parseTestType(token.matches[0]);
		const { value, hidden } = parseTestTargetValue(token.matches[1]);
		return createValueTestData(type, value, hidden);
	}
	return undefined;
}

export function testRoll(roll: TDiceRoll): boolean | undefined {
	const test = roll.dice.test;
	if (test) {
		switch (test.type) {
			case TestType.Equal:
				return roll.total === test.value;
			case TestType.GreaterThan:
				return roll.total > test.value;
			case TestType.GreaterThanOrEqual:
				return roll.total >= test.value;
			case TestType.LessThan:
				return roll.total < test.value;
			case TestType.LessThanOrEqual:
				return roll.total <= test.value;
			default:
				Logger.package("@rsc-sage/core").warn(`testRoll(): invalid roll.dice.test.type = ${test.type} (${test.alias})`);
		}
	}
	return undefined;
}

//#endregion

//#region Grades

export enum DieRollGrade { Unknown = 0, CriticalFailure = 1, Failure = 2, Success = 3, CriticalSuccess = 4 }

type TDieRollGradeEmoji = undefined | "[critical-success]" | "[success]" | "[failure]" | "[critical-failure]";

const DieRollGradeEmojis: TDieRollGradeEmoji[] = [undefined, "[critical-failure]", "[failure]", "[success]", "[critical-success]"];

export function isGradeSuccess(grade: DieRollGrade): boolean {
	return grade === DieRollGrade.Success || grade === DieRollGrade.CriticalSuccess;
}

export function isGradeFailure(grade: DieRollGrade): boolean {
	return grade === DieRollGrade.Failure || grade === DieRollGrade.CriticalFailure;
}

export function increaseGrade(grade: DieRollGrade): DieRollGrade {
	return ensureGrade(grade + 1, grade);
}

export function decreaseGrade(grade: DieRollGrade): DieRollGrade {
	return ensureGrade(grade - 1, grade);
}

function ensureGrade(grade: DieRollGrade, defaultGrade: DieRollGrade): DieRollGrade {
	return grade && DieRollGrade[grade] ? grade : defaultGrade;
}

export function gradeToEmoji(grade: DieRollGrade): TDieRollGradeEmoji {
	return grade ? DieRollGradeEmojis[grade] : undefined;
}

function booleanToGrade(value: boolean | undefined): DieRollGrade {
	switch(value) {
		case true: return DieRollGrade.Success;
		case false: return DieRollGrade.Failure;
		default: return DieRollGrade.Unknown;
	}
}

export function gradeRoll(roll: TDiceRoll): DieRollGrade {
	return booleanToGrade(testRoll(roll));
}

//#endregion

//#region Interfaces/Types

export type TDiceLiteral = `${number}d${number}` | `${number}d${number}+${number}` | `${number}d${number}-${number}`;

export type TDiceOutput = {
	/** was there something wrong/invalid with the input or result? */
	hasInvalid: boolean;
	/** did the roll have the marker for a "secret roll", usually "secret" for dice and "gm" for random selection */
	hasSecret: boolean;
	/** the output for an inline result, usually posted as part of dialog when matching double "[[]]" */
	inlineOutput: string;
	/** the raw regexp match */
	input: string,
	/** the output for a normal result, usually a reply when matching single "[]" */
	output: string;
};

export type TSign = "+" | "-" | "*" | "/";

export interface DieCore<T extends string = string> extends IdCore<T> {
	gameType: GameSystemType;
}
export abstract class HasDieCore<T extends DieCore<U>, U extends string = string> extends HasIdCore<T, U> {
	public get gameType(): GameSystemType { return this.core.gameType; }
}

export interface IDiceBase<T extends IRollBase = IRollBase<any>> extends HasDieCore<DieCore> {
	hasSecret: boolean;
	roll(): T;
}

export interface IRollBase<T extends IDiceBase = IDiceBase<any>, U = any> extends HasDieCore<DieCore> {
	hasSecret: boolean;
	dice: T;
	rolls: U[];
	toString(outputType?: DiceOutputType): string;
}

export function mapRollToJson<T extends IDiceBase, U extends DieCore>(die: T): U {
	return die.roll().toJSON() as U;
}

//#endregion

//#endregion
