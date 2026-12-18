import { doComplex } from "./internal/doComplex.js";
import { doSimple } from "./internal/doSimple.js";

/**
 * Processes the value through the "doMath" functions in a fixed order: complex first, then simple.
 * Each function internally iterates until no more matches are found.
 * @param value unwrapped math (NO BRACES)
 */
export function processMath(value: string): string {
	value = doComplex(value);
	value = doSimple(value);
	return value;
}