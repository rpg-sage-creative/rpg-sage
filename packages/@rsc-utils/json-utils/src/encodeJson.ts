import { Buffer } from "node:buffer";
import { isDate } from "node:util/types";
import { isNonNullEncodableObject } from "./internal/isNonNullEncodableObject.js";

// @todo look into this: https://github.com/moll/json-stringify-safe/blob/master/stringify.js

/** Per-type preservation flags — each controls whether that value type is wrapped losslessly or falls back to raw JSON.stringify behavior. Unspecified flags default to preserved (true), except preserveUndefined, which defaults to "default" mode: drops undefined object keys but preserves them inside arrays/Map/Set entries. */
export type EncodeJsonRules = {
	/** true / "all" wraps every undefined as { $undefined }; false / "none" drops it (JSON.stringify: object keys omitted, array slots nulled); "default" or unspecified preserves only inside positional collections — drops undefined object keys but keeps them in arrays/Map/Set entries to maintain length/size/order. */
	preserveUndefined?: boolean | "all" | "none" | "default";
	/** false lets JSON.stringify throw on bigint (it cannot represent it). */
	preserveBigInt?: boolean;
	/** false serializes Date as its ISO string (loses the Date type on decode). */
	preserveDate?: boolean;
	/** false lets NaN/±Infinity become null and -0 become 0. */
	preserveNumber?: boolean;
	/** false serializes Buffer as an index object {"0":...}. */
	preserveBuffer?: boolean;
	/** false serializes Uint8Array as an index object. */
	preserveUint8Array?: boolean;
	/** false serializes Map as {} (loses all entries). */
	preserveMap?: boolean;
	/** false serializes Set as {} (loses all members). */
	preserveSet?: boolean;
	/** false treats shared/circular references the way JSON.stringify does — shared objects duplicate at every occurrence and circular references throw a TypeError; default true encodes each repeat as { $ref } pointing at its first occurrence. */
	preserveRefs?: boolean;
};

/** Options for encodeJson. */
export type EncodeJsonOptions = {
	/** The replacer forms JSON.stringify accepts — a filter array or a function. */
	replacer?: Function | (string | number)[] | null;
	/** The space form JSON.stringify accepts. */
	space?: string | number;
	/** Per-type preservation flags — see EncodeJsonRules. Unspecified means lossless (everything wrapped), except preserveUndefined which defaults to dropping undefined object keys while preserving them in arrays/Map/Set. */
	preserve?: EncodeJsonRules;
};

/** Options for choosing how a value is encoded — which serializer runs and the options it receives. Omitted means encodeJson with default EncodeJsonOptions. */
export type EncodeOptions = {
	/** The serializer: "encodeJson" (default) wraps special values losslessly so decodeJson can restore them; "stringify" uses raw JSON.stringify, which drops Date/bigint/Map/Set/undefined/$ref. */
	encoder?: "encodeJson" | "stringify";
	/** Forwarded to the encoder — encodeJson receives replacer, space, and preserve; JSON.stringify receives replacer and space. */
	encodeOptions?: EncodeJsonOptions;
};

/** EncodeOptions plus an optional maxLineLength — for callers that may prettify (see prettifyJson); maxLineLength collapses short lines when greater than 0. */
export type PrettifyEncodeOptions = EncodeOptions & {
	/** Collapses short lines when greater than 0; only meaningful when the caller prettifies. */
	maxLineLength?: number;
};

/** Resolved preservation behavior — undefinedMode carries the three-state undefined handling; the rest are booleans (true = wrap losslessly). */
type ResolvedPreserve = {
	undefinedMode: "all" | "none" | "default";
	bigint: boolean;
	date: boolean;
	number: boolean;
	buffer: boolean;
	uint8array: boolean;
	map: boolean;
	set: boolean;
	refs: boolean;
};

/** Maps the preserveUndefined flag (boolean or explicit string mode) to the resolved undefined-handling mode. */
function normalizeUndefinedMode(value: boolean | "all" | "none" | "default" | undefined): ResolvedPreserve["undefinedMode"] {
	if (value === true || value === "all") return "all";
	if (value === false || value === "none") return "none";
	return "default";
}

/** Resolves EncodeJsonRules into effective flags — preserveUndefined maps true/"all"→"all", false/"none"→"none", "default"/unspecified→"default"; every other flag defaults to true (preserve) and is false only when explicitly set. */
function resolvePreserve(rules?: EncodeJsonRules | "lossless"): ResolvedPreserve {
	// "lossless" is the do-everything preset (mirrors cleanJson's "scrub") — every type wrapped, undefined object keys included
	if (rules === "lossless") {
		return { undefinedMode:"all", bigint:true, date:true, number:true, buffer:true, uint8array:true, map:true, set:true, refs:true };
	}
	return {
		undefinedMode: normalizeUndefinedMode(rules?.preserveUndefined),
		bigint: rules?.preserveBigInt !== false,
		date: rules?.preserveDate !== false,
		number: rules?.preserveNumber !== false,
		buffer: rules?.preserveBuffer !== false,
		uint8array: rules?.preserveUint8Array !== false,
		map: rules?.preserveMap !== false,
		set: rules?.preserveSet !== false,
		refs: rules?.preserveRefs !== false,
	};
}

/**
 * BigInt, Date, and non-finite-number friendly replacement for JSON.stringify().
 * Values JSON cannot represent are wrapped so decodeJson can restore them:
 * - undefined to { $undefined } (governed by preserve.preserveUndefined)
 * - bigint to { $bigint }
 * - Date to { $date }
 * - NaN/-0/±Infinity to { $number }
 * - Buffer to { $buffer } of base64
 * - Uint8Array to { $uint8array } of base64
 * - Map to { $map } of encoded key/value pairs
 * - Set to { $set } of encoded values.
 * Object references are tracked with their JSON key path (dot notation, ex: "key.path"), so every repeat of the same reference — circular or not — encodes as { $ref:"key.path" } pointing at its first occurrence instead of duplicating or throwing; the root value's path is "". preserveRefs false disables this tracking, so shared references duplicate and circular ones throw like JSON.stringify.
 * Dates and boxed primitives serialize by value each time.
 * The preserve option (EncodeJsonRules) controls which types are wrapped losslessly vs left to raw JSON.stringify behavior — see EncodeJsonOptions.preserve.
 * Unspecified means lossless for every type except undefined object keys, which the default drops while preserving them in arrays/Map/Set.
 * Passing "lossless" as the second argument is the do-everything preset (every type wrapped, undefined object keys included), mirroring cleanJson's "scrub".
 */
export function encodeJson(value: any, replacer?: (this: any, key: string, value: any) => any, space?: string | number): string;

export function encodeJson(value: any, replacer?: (string | number)[] | null, space?: string | number): string;

export function encodeJson(value: any, options?: EncodeJsonOptions | "lossless"): string;

export function encodeJson(value: any, replacerOrOptions?: Function | (string | number)[] | null | EncodeJsonOptions | "lossless", space?: string | number): string {
	// JSON.stringify(undefined) === undefined; respect that at the root
	if (value === undefined) {
		return undefined as unknown as string;
	}

	let replacer: Function | (string | number)[] | null | undefined;
	let spaceOption = space;
	let preserve: EncodeJsonRules | "lossless" | undefined;

	if (typeof(replacerOrOptions) === "object" && replacerOrOptions !== null && !Array.isArray(replacerOrOptions)) {
		replacer = replacerOrOptions.replacer;
		spaceOption = replacerOrOptions.space;
		preserve = replacerOrOptions.preserve;

	}else if (replacerOrOptions === "lossless") {
		preserve = "lossless";

	}else {
		replacer = replacerOrOptions as Function | (string | number)[] | null;
	}

	return encodeValue(value, replacer, spaceOption, new Map(), "", resolvePreserve(preserve));
}

/** Represents the data needed to track object references in a stack */
type StackItem = {
	/** the object after special encoding */
	encodedValue: object;
	/** json key path of the object */
	keyPath: string;
};

/**
 * Registers rawValue at its first key path so every later occurrence of the same reference encodes as { $ref }, circular or not.
 * Map/Set containers register themselves before their entries encode.
 * The encoded object is also pushed as a stack holder matched against the replacer's `this`, keeping descendant key paths accurate.
 */
function trackValue(
	keyPath: string,
	rawValue: any,
	encodedValue: any,
	stack: StackItem[],
	refPaths: Map<object, string>
): any {

	// we only want references to objects that keep their identity through a decode
	if (isNonNullEncodableObject(rawValue)) {

		// the first occurrence wins — later ones encode as { $ref } and must not redirect the pointer to themselves
		if (!refPaths.has(rawValue)) {
			refPaths.set(rawValue, keyPath);
		}
	}

	// add this keyPath to the stack for any object JSON.stringify will traverse
	if (isNonNullEncodableObject(encodedValue)) {
		stack.push({ encodedValue, keyPath });
	}

	return encodedValue;
}

/**
 * This does the actual encoding work via JSON.stringify().
 * This function operates recursively.
 * Separate from encodeJson because at the root level an undefined value returns undefined.
 */
function encodeValue(
	value: any,
	replacer?: Function | (string | number)[] | null,
	space?: string | number,
	refs = new Map<object, string>(), // <object, keyPath>
	pathPrefix = "",
	preserve: ResolvedPreserve = resolvePreserve()
): string {

	// objects currently being serialized by this JSON.stringify pass, innermost last
	const stack: StackItem[] = [];

	return JSON.stringify(value, function(this: any, key: string, value: any) {
		//#region stack work

		// pop finished nodes — the next call's holder is no longer nested under them; references stay registered so repeats anywhere encode as { $ref }
		while (stack.length) {
			const top = stack[stack.length - 1];

			// we are still top of the stack, leave it alone
			if (top.encodedValue === this) break;

			stack.pop();
		}

		const parentKeyPath = stack[stack.length - 1]?.keyPath ?? pathPrefix;

		const keyPath = key === ""
			? parentKeyPath
			: parentKeyPath === ""
				? key
				: `${parentKeyPath}.${key}`;

		const rawValue = this[key];

		//#endregion

		//#region encodeSpecialValue()

		// a reference we have already encoded somewhere else
		// — encode it as { $ref } pointing at its first occurrence instead of duplicating it (or throwing TypeError when circular);
		// preserveRefs false skips this so shared references duplicate and circular ones throw, exactly like JSON.stringify
		if (preserve.refs && isNonNullEncodableObject(rawValue)) {
			const refPath = refs.get(rawValue);
			if (refPath !== undefined) {
				return trackValue(keyPath, rawValue, { $ref:refPath }, stack, refs);
			}
		}

		// undefined handling per preserve.undefinedMode — "all" wraps every undefined; "none" drops it (JSON.stringify semantics: object keys omitted, array slots nulled);
		// "default" wraps only positional-collection values — array elements (holder is an array) and Map/Set entries (the root of a nested encode, key "") — to keep length/size/order, and drops object keys
		if (rawValue === undefined) {
			if (preserve.undefinedMode === "all") {
				return trackValue(keyPath, rawValue, { $undefined:"undefined" }, stack, refs);

			}else if (preserve.undefinedMode === "none") {
				return undefined;

			}else if (key === "" || Array.isArray(this)) {
				return trackValue(keyPath, rawValue, { $undefined:"undefined" }, stack, refs);

			}
			return undefined; // "default" — an object key, dropped like JSON.stringify
		}

		// JSON.stringify(Date) returns number — preserve.date false falls through to that ISO-string behavior
		if (preserve.date && isDate(rawValue)) {
			return trackValue(keyPath, rawValue, { $date:rawValue.toISOString() }, stack, refs);
		}

		// JSON.stringify(bigint) throws Error — preserve.bigint false falls through to that throw
		if (preserve.bigint && typeof(rawValue) === "bigint") {
			return trackValue(keyPath, rawValue, { $bigint:rawValue.toString() }, stack, refs);
		}

		// NaN, ±Infinity, and -0 are lost — preserve.number false falls through to JSON.stringify's null/0
		if (preserve.number && typeof(rawValue) === "number") {
			if (!Number.isFinite(rawValue)) {
				return trackValue(keyPath, rawValue, { $number:String(rawValue) }, stack, refs);
			}
			if (Object.is(rawValue, -0)) {
				return trackValue(keyPath, rawValue, { $number:"-0" }, stack, refs);
			}
		}

		// JSON.stringify(Buffer/Uint8Array) returns { "0":104, ... } — encode as base64 so decodeJson restores the exact bytes.
		// Buffer is a Uint8Array subtype, so it is checked first: preserveBuffer false falls through to the raw index-object form
		// instead of being caught by the Uint8Array branch. A Uint8Array view encodes only its own window, not the whole backing ArrayBuffer.
		if (Buffer.isBuffer(rawValue)) {
			if (preserve.buffer) {
				return trackValue(keyPath, rawValue, { $buffer:rawValue.toString("base64") }, stack, refs);
			}

		}else if (preserve.uint8array && rawValue instanceof Uint8Array) {
			return trackValue(keyPath, rawValue, { $uint8array:Buffer.from(rawValue.buffer, rawValue.byteOffset, rawValue.byteLength).toString("base64") }, stack, refs);
		}

		// Maps are stringified as {} — keys and values both pre-encode so decodeJson receives JSON strings on both sides (raw "stunned" is not valid JSON, and wrapper-object keys would be revived twice); preserve.map false falls through to that {} form
		if (preserve.map && rawValue instanceof Map) {
			// @TODO consider including $constructor as a way of finding a specific Map child class?
			// register before the entries encode so references inside them can point at this container; trackValue skips the redundant re-registration after
			refs.set(rawValue, keyPath);

			// forEach + counter instead of Array.from(entries()).map — one pass straight into the result array, no snapshot array and no intermediate [key, value] tuples to garbage collect
			const encodedEntries:[string, string][] = [];
			let index = 0;
			rawValue.forEach((entryValue:any, entryKey:any) => {
				encodedEntries.push([
					encodeValue(entryKey, replacer as never, space, refs, `${keyPath}.$map.${index}.0`, preserve),
					encodeValue(entryValue, replacer as never, space, refs, `${keyPath}.$map.${index}.1`, preserve)
				]);
				index++;
			});

			return trackValue(keyPath, rawValue, { $map:encodedEntries }, stack, refs);
		}

		// Sets are stringified as {} — preserve.set false falls through to that {} form
		if (preserve.set && rawValue instanceof Set) {
			// @TODO consider including $constructor as a way of finding a specific Set child class?
			refs.set(rawValue, keyPath);
			const encodedValues:string[] = [];
			let index = 0;
			rawValue.forEach((entryValue:any) => {
				encodedValues.push(encodeValue(entryValue, replacer as never, space, refs, `${keyPath}.$set.${index++}`, preserve));
			});
			return trackValue(keyPath, rawValue, { $set:encodedValues }, stack, refs);
		}

		//#endregion

		// if they passed in a replacer, then let's use it
		if (replacer) {
			// call a function
			if (typeof(replacer) === "function") {
				return trackValue(keyPath, rawValue, replacer.call(this, key, value), stack, refs);

			// check an array to ensure the key was given
			// key "" is JSON.stringify's sentinel for the root value, which must never be filtered out
			}else if (Array.isArray(replacer) && key !== "" && !replacer.some(_key => String(_key) === key)) {
				return undefined;
			}
		}

		return trackValue(keyPath, rawValue, value, stack, refs);
	}, space);
}
