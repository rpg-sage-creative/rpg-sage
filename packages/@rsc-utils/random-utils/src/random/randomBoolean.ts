import { randomInt } from "./randomInt.js";

/**
 * Returns a random boolean.
 * Convenience for `randomInt(0, 1) === 1`.
 */
export function randomBoolean(): boolean {
	return randomInt(0, 1) === 1;
}