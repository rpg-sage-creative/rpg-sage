import type { Optional } from "@rsc-utils/type-utils";

/**
 * Filter that reduces an array to unique/defined values.
 * Keeps only values that are !null && !undefined.
 * Keeps only the first instance of a given value.
 * Known flaw: 0 === -0, NaN is dropped every time, and Dates are all unique
 */
export function toUniqueDefined<T>(value: Optional<T> | void, index: number, array: (Optional<T> | void)[]): value is T {
	return value !== null && value !== undefined && array.indexOf(value) === index;
}