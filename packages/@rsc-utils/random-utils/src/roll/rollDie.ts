import { MAX_DIE_SIDES } from "./const.js";
import { randomInt } from "../random/randomInt.js";

/**
 * Returns the results of rolling a single die.
 * Convenience for `randomInt(1, sides)` with some bounds checking.
 * If sides === 1 then 1 is returned.
 * If sides < 1 || sides > MAX_DIE_SIDES (1000) then 0 is returned.
 * Returns 0 for invalid `sides`.
 */
export function rollDie(sides: number): number {

	// check sides bounds
	if (!Number.isSafeInteger(sides) || sides < 1 || sides > MAX_DIE_SIDES) {
		return 0;
	}

	return sides === 1
		// let's not bother with "rolling" a d1.
		? 1
		// a die is 1 to sides (inclusive)
		: randomInt(1, sides);
}
