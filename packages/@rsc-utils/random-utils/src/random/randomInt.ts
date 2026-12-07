import { safeIntegerError } from "@rsc-utils/error-utils";
import { randomInt as _randomInt } from "node:crypto";
import { getLogger } from "../internal/getLogger.js";
import { popTestInt, testing } from "../internal/TestInts.js";

export { testing };

/**
 * Returns a random integer between min and max (inclusive).
 * The caller must guarantee both arguments are safe integers with min < max; no validation happens here.
 * Use {@link safeRandomInt} when the inputs may be invalid.
 * Queued test values (see {@link testing.setRandomIntResults}) are popped before crypto is ever reached,
 * making this the single determinism seam for every roll in the package.
 */
export function randomInt(min: number, max: number): number {
	const testInt = popTestInt();

	if (testInt !== undefined) {
		getLogger().trace("Popping value %d for randomInt(%d, %d);", testInt, min, max);
		if (testInt < min || testInt > max) {
			throw safeIntegerError({ argKey:"testInt", min, max, value:testInt });
		}
		return testInt;
	}

	// randomly generate a value
	return _randomInt(min, max + 1);
}
