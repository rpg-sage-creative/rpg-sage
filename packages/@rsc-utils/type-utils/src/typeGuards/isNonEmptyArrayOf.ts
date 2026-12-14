/** Convenience / TypeGuard method for a non-empty array whose every element passes the given validator. */
export function isNonEmptyArrayOf<T>(array: unknown, validator: (value: unknown) => value is T): array is T[] {
	return Array.isArray(array)
		&& array.length > 0
		&& array.every(validator);
}