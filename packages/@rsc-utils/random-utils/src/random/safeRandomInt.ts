import { randomInt } from "./randomInt.js";

/**
 * Returns a random integer between min and max (inclusive).
 * If either argument is not a safe integer, 0 is returned instead of throwing.
 * Swapped bounds are normalized, and equal bounds return that value without rolling.
 */
export function safeRandomInt(min: number, max: number): number {
	// invalid types/values never reach crypto — they resolve to 0
	if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
		return 0;
	}

	// make sure we have the correct min value and max value
	const minInt = Math.min(min, max);
	const maxInt = Math.max(min, max);

	// crypto's exclusive upper bound cannot represent MAX_SAFE_INTEGER + 1, so this range is not honor-able
	if (maxInt === Number.MAX_SAFE_INTEGER) {
		return 0;
	}

	// if they are the same, return it — without consuming a queued test value
	if (minInt === maxInt) {
		return minInt;
	}

	// the determinism seam lives in randomInt, so validation-only callers share one queue
	return randomInt(minInt, maxInt);
}
