import { safeIntegerError } from "@rsc-utils/error-utils";

const TestInts: number[] = [];

function validateTestInts(...values: number[]): void {
	// validate before mutating — a rejected call leaves the queue untouched; range is checked on pop, where min/max are known
	for (const value of values) {
		if (!Number.isSafeInteger(value)) {
			throw safeIntegerError({ argKey:"testInt", value });
		}
	}
}

/** Replaces the queue with the given values. */
export function setRandomIntResults(...values: number[]): void {
	validateTestInts(...values);

	TestInts.length = 0;
	TestInts.push(...values);
}

/** Appends the given values to the end of the queue. */
export function addRandomIntResults(...values: number[]): void {
	validateTestInts(...values);

	TestInts.push(...values);
}

/** Snapshots the unconsumed queue. */
export function remainingTestInts(): number[] {
	return [ ...TestInts ];
}

/** Empties the queue; real randomness resumes. */
export function clearTestInts(): void {
	TestInts.length = 0;
}

/** Pops the next queued value, or returns undefined when the queue is empty. */
export function popTestInt(): number | undefined {
	return TestInts.shift();
}

/**
 * Test-only seam for randomInt; mutates module-global state. Never call in production code.
 * Queued values must be safe integers (TypeError at call time); each is range-checked against min..max on pop.
 * remainingTestInts() snapshots the unconsumed queue — assert it's drained to catch positional drift from degenerate calls.
 */
export const testing = { addRandomIntResults, clearTestInts, remainingTestInts, setRandomIntResults };
