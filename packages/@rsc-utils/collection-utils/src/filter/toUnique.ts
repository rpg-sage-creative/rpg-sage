/**
 * Filter that reduces an array to unique values.
 * Keeps only the first instance of a given value.
 * Known flaw: 0 === -0, NaN is dropped every time, and Dates are all unique
 */
export function toUnique<T>(value: T, index: number, array: T[]): boolean {
	return array.indexOf(value) === index;
}