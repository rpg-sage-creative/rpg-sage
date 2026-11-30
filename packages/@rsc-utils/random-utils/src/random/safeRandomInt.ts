import { randomInt as _randomInt } from "node:crypto";

let hasTestInt = false;
const TestInts: number[] = [];

/** @internal Used for testing purposes only! */
export function setRandomIntResults(...values: number[]): void {
	TestInts.length = 0;
	TestInts.push(...values);
	hasTestInt = TestInts.length > 0;
}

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

	// if they are the same, return it
	if (minInt === maxInt) {
		return minInt;
	}

	if (hasTestInt) {
		const testInt = TestInts.shift()!;
		/** @todo proper logging */
		console.info(`Popping value ${testInt} for safeRandomInt(${min}, ${max});`);
		hasTestInt = TestInts.length > 0;
		if (testInt < minInt || testInt > maxInt) {
			throw new RangeError("Invalid Test Int: " + testInt);
		}
		return testInt;
	}

	// randomly generate a value
	return _randomInt(minInt, maxInt + 1);
}
