import { MAX_ITEMS_COUNT } from "./const.js";
import { randomIndex } from "./randomIndex.js";

type Unique = boolean | "byIndex" | "byValue";

type Options = {
	/** true | "index" means unique indexes; "value" means unqiue values */
	unique?: Unique;
};

export function randomItems<T>(items: ArrayLike<T> | Set<T>, count: number, options?: Options): T[] {
	// to use filter/map we need a true array
	const array = items && !Array.isArray(items)
		? Array.from<T>(items)
		: items as T[];

	// early exit for empty/nil array
	if (!array?.length) {
		return [];
	}

	// early exit for invalid count
	if (!Number.isSafeInteger(count) || count < 1 || count > MAX_ITEMS_COUNT) {
		return [];
	}

	// parse options
	const unique = options?.unique;

	if (unique) {
		// if we are getting unique items by value, we need to filter down to unique values
		const uniqueArray = unique === "byValue"
			? array.filter((o, i, a) => a.indexOf(o) === i)
			: array;

		// now that the array is correct, we can get unique values by index (index space must match uniqueArray)
		return uniqueByIndex(uniqueArray.length, count).map(index => uniqueArray[index]) as T[];
	}

	// return non unique results
	return notUnique(array.length, count).map(index => array[index]) as T[];
}

/** Generates random indexes without worrying about uniqueness. */
function notUnique(arrayLength: number, count: number): number[] {
	// create return array
	const out = new Array<number>(count);

	// fill with random indexes
	for (let counter = 0; counter < count; counter++) {
		out[counter] = randomIndex(arrayLength);
	}

	// return indexes
	return out;
}

/** Generates random indexes while ensuring no index is used more than once. */
function uniqueByIndex(arrayLength: number, count: number): number[] {
	// create starting index array (this lets us splice to shrink the list while making randomization simple)
	const indexes = new Array(arrayLength).fill(undefined).map((_, i) => i);

	// figure total to return
	const total = Math.min(arrayLength, count);

	// create return array
	const out = new Array<number>(total);

	// iterate until we have our total
	for (let counter = 0; counter < total; counter++) {
		// randomly pick one of the remaining indexes
		const index = randomIndex(indexes.length);

		// get an unused index from that random index
		out[counter] = indexes[index]!;

		// remove the index just used
		indexes.splice(index, 1);
	}

	return out;
}
