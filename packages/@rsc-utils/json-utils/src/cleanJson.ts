import { isPrimitive } from "@rsc-utils/type-utils";

//#region types

/** Determines how the JSON is cleaned. */
export type CleanJsonRules = {
	deleteBlankString?: boolean;
	deleteEmptyArray?: boolean;
	deleteEmptyMap?: boolean;
	deleteEmptyObject?: boolean;
	deleteEmptySet?: boolean;
	deleteEmptyString?: boolean;
	deleteFalse?: boolean;
	deleteNaN?: boolean;
	deleteNull?: boolean;
	deleteUndefined?: boolean;
	deleteZero?: boolean;
	recursive?: boolean | CleanJsonRecursive;
};

/** Which container types recursive cleaning descends into — `recursive: true` enables all four. */
export type CleanJsonRecursive = {
	object?: boolean;
	array?: boolean;
	map?: boolean;
	set?: boolean;
};

/** Used to simplify casting objects to let us get key/values from them. */
type TObject = Record<string, any>;

//#endregion

//#region helpers

/**
 * Checks the rules to see if the value given can have its key deleted.
 * If rules === true then "scrub" was passed as the cleaning rules, which means perform all the cleaning.
 */
function canDeleteValueKey(value: unknown, rules: CleanJsonRules | true): boolean {
	const testKey = (key: keyof CleanJsonRules) => rules === true || rules[key] === true;
	if (value === undefined) {
		return testKey("deleteUndefined");

	}else if (value === null) {
		return testKey("deleteNull");

	}else if (value === false) {
		return testKey("deleteFalse");

	}else if (value === 0 || value === 0n) {
		return testKey("deleteZero");

	}else if (typeof(value) === "number" && isNaN(value as number)) {
		return testKey("deleteNaN");

	}else if (typeof(value) === "string") {
		if (value === "" && testKey("deleteEmptyString")) return true;
		if (value.trim() === "" && testKey("deleteBlankString")) return true;

	}
	return false;
}

/** Normalized rules plus their pre-resolved recursive descent flags — computed once so no recursion node re-resolves. */
type ResolvedCleanRules = {
	rules: CleanJsonRules | true;
	recursive: RecursiveFlags;
};

/**
 * Normalizes the rules argument and resolves its recursive flags once:
 * - "scrub" enables all cleaning
 * - a non-null object is used as-is
 * - anything else (a forEach index number, boolean, stray string) falls back to the default rules.
 *
 * Default rules:
 * - { deleteUndefined: true }
 */
function ensureJsonCleanRules(rulesOrScrub?: CleanJsonRules | "scrub"): ResolvedCleanRules {
	let rules: CleanJsonRules | true;
	if (rulesOrScrub === "scrub") {
		rules = true;

	}else if (typeof(rulesOrScrub) === "object" && rulesOrScrub !== null) {
		rules = rulesOrScrub;

	}else {
		rules = { deleteUndefined: true };
	}
	return { rules, recursive: resolveRecursive(rules) };
}

/** The four container-type recursion flags, resolved from a rules object. */
type RecursiveFlags = {
	object: boolean;
	array: boolean;
	map: boolean;
	set: boolean;
};

/** Resolves which container types cleaning descends into — rules === true (scrub) or recursive === true enables all four; an object form selects per type. */
function resolveRecursive(rules: CleanJsonRules | true): RecursiveFlags {
	if (rules === true || rules.recursive === true) {
		return { object:true, array:true, map:true, set:true };

	}else if (typeof(rules.recursive) === "object" && rules.recursive !== null) {
		const recursive = rules.recursive;
		return { object:recursive.object === true, array:recursive.array === true, map:recursive.map === true, set:recursive.set === true };

	}
	return { object:false, array:false, map:false, set:false };
}

//#endregion

/** Cleans the JSON using the minimum rules (delete keys that have "undefined" values). */
export function cleanJson<T>(value: T): T;
/**
 * Cleans the JSON using the given rules.
 * Passing "scrub" uses the maximum rules (every CleanJsonRules entry set to true).
 */
export function cleanJson<T>(value: T, rules: CleanJsonRules | "scrub"): T;
export function cleanJson<T>(value: T, rulesOrScrub?: CleanJsonRules | "scrub"): T {
	return cleanValue(value, ensureJsonCleanRules(rulesOrScrub));
}

/** Internal recursion worker — accepts the resolved rules (normalized + pre-resolved recursive flags) so no node re-resolves. */
function cleanValue<T>(value: T, resolved: ResolvedCleanRules): T {
	// We don't clean primitive values
	if (isPrimitive(value)) {
		return value;
	}

	const { recursive } = resolved;

	// If it is an array, we only clean it if the rules include recursion
	if (Array.isArray(value)) {
		if (recursive.array) {
			cleanArray(value, resolved);
		}
		return value;
	}

	if (value instanceof Map) {
		if (recursive.map) {
			cleanMap(value, resolved);
		}
		return value;
	}

	if (value instanceof Set) {
		if (recursive.set) {
			cleanSet(value, resolved);
		}
		return value;
	}

	cleanObject(value as TObject, resolved);
	return value;
}

/** This is where the magic happens. */
function cleanObject(object: TObject, resolved: ResolvedCleanRules): void {
	const { rules, recursive } = resolved;
	const keys = Object.keys(object);
	for (const key of keys) {
		const value = object[key];
		if (canDeleteValueKey(value, rules)) {
			delete object[key];

		}else if (Array.isArray(value)) {
			if (value.length) {
				if (recursive.array) {
					cleanArray(value, resolved);
				}
			}else if (rules === true || rules.deleteEmptyArray) {
				delete object[key];
			}

		}else if (value instanceof Map) {
			if (recursive.map) {
				cleanMap(value, resolved);
			}
			if ((rules === true || rules.deleteEmptyMap) && value.size === 0) {
				delete object[key];
			}

		}else if (value instanceof Set) {
			if (value.size) {
				if (recursive.set) {
					cleanSet(value, resolved);
				}
			}else if (rules === true || rules.deleteEmptySet) {
				delete object[key];
			}

		}else if (String(value) === "[object Object]") {
			if (recursive.object) {
				cleanValue(value, resolved);
			}

			// We have cleaned the object, check to see if it is now empty
			if ((rules === true || rules.deleteEmptyObject) && Object.keys(value).length === 0) {
				delete object[key];
			}
		}
	}
}

/** Cleans the structures inside array elements — members are never removed, mirroring how Sets keep their values. */
function cleanArray(array: any[], resolved: ResolvedCleanRules): void {
	array.forEach(value => cleanValue(value, resolved));
}

/** Cleans Map entry values and deletes entries whose value the rules delete. */
function cleanMap(map: Map<any, any>, resolved: ResolvedCleanRules): void {
	const { rules } = resolved;
	for (const [entryKey, entryValue] of Array.from(map.entries())) {
		cleanValue(entryValue, resolved);
		if (canDeleteValueKey(entryValue, rules)) {
			map.delete(entryKey);
		}
	}
}

/** Cleans the structures inside Set values — members are never removed, mirroring how arrays keep their elements. */
function cleanSet(set: Set<any>, resolved: ResolvedCleanRules): void {
	set.forEach(entryValue => cleanValue(entryValue, resolved));
}