/** Minimal implementation of Map that allows check size, existence of keys, and iterate entries(). */
export type MapLike<K, V> = {
	[Symbol.iterator](): MapIterator<[K, V]>;
	has(value: K): boolean;
	size: number;
};

/** Minimal implementation of Set that allows check size, existence of values, and iterate values(). */
export type SetLike<T> = {
	[Symbol.iterator](): SetIterator<T>;
	has(value: T): boolean;
	size: number;
};