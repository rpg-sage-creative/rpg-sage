import { sumInts } from "@rsc-utils/number-utils";
import { isNumber } from "@rsc-utils/type-utils";
import type { DiceOperator } from "./types/DiceOperator.js";
import { Logger } from "@rsc-utils/logger-utils";

/*
This logic grew out of thrown together bits working directly from the dice part results objects.
This might be better served being rewritten and grouped with sumInts in a new math-utils type package.
*/

/**
 * The bare minimum type needed for sumDiceParts.
 * The total is already negative if the sign was "-".
 */
type DicePartSumArg = { sign?:DiceOperator; total:number; };

/** Represents a single DicePart or a grouping of DicePart[] values (treated as if math in "()"). */
type DicePartSumArgs = DicePartSumArg | DicePartSumArg[];

/**
 * This is where we combine dice parts into a math-like statement that we then do arithmetic on.
 * @param diceParts array containing the results of dice rolls and modifiers to be *mathed*
 * @returns total value from performing simple arithmetic
 */
export function sumDiceParts(diceParts: DicePartSumArgs[]): number {
	// we need to reduce the DiceParts down to a simple array of numbers with math directives
	const mathComponents = dicePartsToMathComponents(diceParts);
	// at this point, mathComponents is either a number or operator, but never consecutive operator ("*" or "/")

	// now we need to reduce the math down to simple numbers we can add/subtract
	const numbersOnly = mathComponentsToNumbers(mathComponents);

	Logger.package("@rsc-sage/game").trace("sumDiceParts %j", {
		diceParts: diceParts.map(arg =>
			Array.isArray(arg)
				? arg.map(({ sign, total }) => ({ sign, total }))
				: ({ sign:arg.sign, total:arg.total })
		),
		mathComponents: mathComponents.slice(),
		numbersOnly: numbersOnly.slice(),
		sumInts: sumInts(numbersOnly),
	});

	// now that the parts have all been simplified, get a sum
	return sumInts(numbersOnly);
}

/** Extra check to ensure we handle all expected logic cases. */
type ActiveOperator = DiceOperator & ("*" | "/");

/** Represents a simplified view of DicePartOrGrouping that we can simplify further into number[] */
type MathComponents = number | ActiveOperator;

/**
 * Simplifies the given DiceParts and DicePart groupings into an array of numbers and DiceOperators.
 * A DicePart grouping is recursively given to sumDiceParts to generate a single number.
 * DicePart.total is already positive or negative based on a "+" or "-" sign.
 * Multiplication and Division are inherently positive.
 * This ends up with an array like: [1, -2, "*", 5, 1, "/", 2]
 * @param diceParts if a value is an array, it represents dice parts in parentheses
 * @returns an array safe to pass to mathComponentsToNumbers
 */
function dicePartsToMathComponents(diceParts: DicePartSumArgs[]): MathComponents[] {
	// we need to reduce the DiceParts down to a simple array of numbers and DiceOperators
	const allMath: MathComponents[] = [];

	// keep multiply/divide operators; +/- are already factored into total
	diceParts.forEach(partOrGrouping => {
		// pass a grouping into sumDiceParts to get a number
		if (Array.isArray(partOrGrouping)) {
			allMath.push(sumDiceParts(partOrGrouping));

		// process the single DicePart
		}else {
			// "+" and "-" have already been factored into total
			const { sign, total } = partOrGrouping;

			// multiply / divide need the sign
			if (sign === "*" || sign === "/") {
				allMath.push(sign, total);
			}else {
				allMath.push(total);
			}
		}
	});

	return allMath;
}

/**
 * Simplifies the given math components array into a simple number array.
 * Iterates the given components and performs multiplication/division as necessary.
 * Because these values come from dicePartsToMathComponents we know that we have only numbers and "*" or "/".
 * We also know we never have adjacent "*" or "/" characters, making it easy to iterate and perform math.
 */
function mathComponentsToNumbers(mathComponents: MathComponents[]): number[] {

	// catch all the raw numbers here
	// start with a 0 in case we somehow have a leading "*" or "/"
	const numbersOnly = [0];

	// track the last number to avoid accessing the array via .length - 1
	let last = 0;

	// track the sign so i can avoid seeking the array via .length - 1/2
	let sign: "*" | "/" | undefined;

	// iterate every value
	mathComponents.forEach(value => {
		if (isNumber(value)) {

			// numbers either get mathed or go in as is
			if (sign) {
				// do math
				last = doMath(last, sign, value);
				// update in place due to math
				numbersOnly[numbersOnly.length - 1] = last;

			}else {
				// go as is
				last = value;
				// push to array due to lack of math
				numbersOnly.push(last);
			}

			// clear the sign either way
			sign = undefined;

		}else {
			// we have a sign so update it
			sign = value;
		}
	});

	return numbersOnly;
}

/**
 * Helper function to perform the given operator on the two numbers.
 * Separated out for readability.
 * We hope to expand this in the future, possibly modulo/modulus "%"
 */
function doMath(left: number, sign: ActiveOperator, right: number): number {
	switch(sign) {
		case "*": return left * right;
		// case "+": return left + right;
		// case "-": return left - right;
		case "/": return left / right;
	}
}