import { randomInt } from "../random/randomInt.js";
import { MAX_DICE_COUNT, MAX_DIE_SIDES } from "./const.js";

/**
 * Returns the results of multiple die rolls.
 * Convenience for `randomInt(1, sides)` `count` times with some bounds checking.
 * If count < 1 || count > MAX_DICE_COUNT (100) then [] is returned.
 * If sides === 1 then an array of 1s is returned.
 * If sides < 1 || sides > MAX_DIE_SIDES (1000) then [] is returned.
 * Returns [] for invalid `sides`.
 */
export function rollDice(count: number, sides: number): number[] {
	// check count bounds
	if (!Number.isSafeInteger(count) || count < 1 || count > MAX_DICE_COUNT) {
		return [];
	}

	// check sides bounds
	if (!Number.isSafeInteger(sides) || sides < 1 || sides > MAX_DIE_SIDES) {
		return [];
	}

	// create array
	const rolls = new Array<number>(count);

	// let's simplify the output
	if (sides === 1) {
		rolls.fill(1);

	}else {
		// roll for each index
		for (let i = 0; i < count; i++) {
			// a die is 1 to sides (inclusive)
			rolls[i] = randomInt(1, sides);
		}
	}

	// return array
	return rolls;
}
