import { randomInt } from "./randomInt.js";

/**
 * Returns a random integer between 0 and itemCount - 1 (inclusive).
 * The caller must guarantee itemCount is a safe integer >= 1; no validation happens here.
 * It is assumed that this will be called with `array.length` or `set.size` or the like.
 */
export function randomIndex(itemCount: number): number {
	return randomInt(0, itemCount - 1);
}
