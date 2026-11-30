import { randomIndex } from "./randomIndex.js";

/**
 * Returns a random value from the array.
 * Returns undefined if the array is empty.
 * @param array array of values to select from
 */
export function randomItem<T>(items: ArrayLike<T> | Set<T>): T | undefined {
	if (items) {
		// set needs to be converted to an array (empty sets resolve to undefined without touching randomIndex)
		if (items instanceof Set) {
			return items.size ? [...items][randomIndex(items.size)] : undefined;
		}
		// ArrayLike can use the index
		if (items.length) {
			return items[randomIndex(items.length)];
		}
	}
	return undefined;
}