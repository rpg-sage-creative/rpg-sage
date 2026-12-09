
/** any object with and id of the expected type */
type HasId<T> = { id: T; };

/** reusable hoist to optimize mapping an object to its id */
export function resolveId<T>(hasId: HasId<T>): T {
	return hasId.id;
}
