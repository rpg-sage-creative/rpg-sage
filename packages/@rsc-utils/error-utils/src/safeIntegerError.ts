import { numericError, type NumericErrorArgs } from "./numericError.js";

type Args = Omit<NumericErrorArgs, "type">;

/**
 * Creates either a RangeError or TypeError based on the min, max, and value args given.
 * Passes itself as numericError's hiddenFn so one stack capture hides safeIntegerError, numericError, and the inner factory.
 */
export function safeIntegerError(args: Args): TypeError | RangeError {
	return numericError({ ...args, type:"safeInteger" }, safeIntegerError);
}