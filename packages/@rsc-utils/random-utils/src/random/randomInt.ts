import { randomInt as _randomInt } from "node:crypto";

/**
 * Returns a random integer between min and max (inclusive).
 * The caller must guarantee both arguments are safe integers with min < max; no validation happens here.
 * Use {@link safeRandomInt} when the inputs may be invalid.
 */
export function randomInt(min: number, max: number): number {
	return _randomInt(min, max + 1);
}
