import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import { isDate } from "util/types";
import type { BatchRequestKey, RepoItem } from "../types.js";

/** Tracks the first-occurrence key path of every referenceable object, mirroring encodeJson's ref map */
type SerializeState = {
	/** <object, keyPath> of first occurrences */
	refs: Map<object, string>;
};

/**
 * Mirrors json-utils's isNonNullEncodableObject: reference identity survives encoding.
 * Dates and boxed primitives serialize by value, so they are excluded; null's type is "object", so it is excluded too.
 */
function isRefTrackable(value: unknown): value is object {
	return value !== null
		&& typeof(value) === "object"
		&& !isDate(value)
		&& !(
			value instanceof String
			|| value instanceof Number
			|| value instanceof Boolean
		);
}

/** Mirrors encodeJson's key-path join: the root path is "" and its children are bare keys */
function joinPath(parent: string, key: string | number): string {
	return parent === "" ? String(key) : `${parent}.${key}`;
}

/** The four payloads the { $number } wrapper carries — the numbers an N member cannot represent */
function numberPayload(value: number): string {
	if (Number.isNaN(value)) return "NaN";
	else if (Object.is(value, -0)) return "-0";
	else if (value === Infinity) return "Infinity";
	else return "-Infinity";
}

/**
 * Serializes a value into DynamoDB's AttributeValue tree, sharing encodeJson's wrapper conventions:
 * - null to { NULL }, booleans/strings to BOOL/S, finite non-(-0) numbers to N
 * - Uint8Array (Buffer included) to the native B type — no wrapper, DDB has a binary type
 * - Date to { $date }, bigint to { $bigint }, undefined to { $undefined }
 * - NaN/-0/±Infinity to { $number } — they are not valid N members
 * - Map to { $map } of native key/value pair members, Set to SS/NS when homogeneous or { $set } otherwise
 * - repeated references — circular or not — encode as { $ref:"key.path" } pointing at their first occurrence
 * Functions and symbols throw: silent data loss is worse for a database write than a loud failure.
 */
export function serialize(value: unknown): AttributeValue {
	return serializeWithState(value, { refs:new Map() }, "");
}

function serializeWithState(value: unknown, state: SerializeState, keyPath: string): AttributeValue {
	// a reference we have already encoded somewhere else
	// — encode it as { $ref } pointing at its first occurrence instead of duplicating it (or overflowing the stack when circular)
	if (isRefTrackable(value)) {
		const refPath = state.refs.get(value);

		// the first occurrence wins — later ones encode as { $ref } and must not redirect the pointer to themselves
		if (refPath !== undefined) {
			return { M:{ $ref:{ S:refPath } } };
		}

		state.refs.set(value, keyPath);
	}

	if (value === null) return { NULL:true };

	// boxed primitives serialize by value, like JSON does
	if (value instanceof String) return { S:value.valueOf() };
	if (value instanceof Number) return serializeWithState(value.valueOf(), state, keyPath);
	if (value instanceof Boolean) return { BOOL:value.valueOf() };

	// Uint8Array covers Buffer — DDB's native binary type beats any wrapper; the copy detaches from views
	if (value instanceof Uint8Array) return { B:new Uint8Array(value) };

	if (typeof(value) === "boolean") return { BOOL:value };
	if (typeof(value) === "string") return { S:value };

	if (typeof(value) === "number") {
		// NaN, ±Infinity, and -0 are not valid N members — wrap them per the encodeJson convention
		if (!Number.isFinite(value) || Object.is(value, -0)) {
			return { M:{ $number:{ S:numberPayload(value) } } };
		}
		return { N:String(value) };
	}

	if (typeof(value) === "bigint") return { M:{ $bigint:{ S:value.toString() } } };

	if (value === undefined) return { M:{ $undefined:{ S:"undefined" } } };

	if (isDate(value)) return { M:{ $date:{ S:value.toISOString() } } };

	if (Array.isArray(value)) {
		return { L:value.map((member, index) => serializeWithState(member, state, joinPath(keyPath, index))) };
	}

	if (value instanceof Map) {
		// native key/value pair members — AttributeValue space holds pairs directly, so no stunned strings are needed
		const entries = [...value.entries()].map(([entryKey, entryValue], index) => ({
			L:[
				serializeWithState(entryKey, state, `${keyPath}.$map.${index}.0`),
				serializeWithState(entryValue, state, `${keyPath}.$map.${index}.1`)
			]
		}));
		return { M:{ $map:{ L:entries } } };
	}

	if (value instanceof Set) {
		const values = [...value];

		// track string, number, other types
		const types = { s:false, n:false, o:false };

		// find the types
		for (const val of values) {
			const type = typeof(val);
			if (type === "string") {
				types.s = true;
			}else if (type === "number") {
				types.n = true;
			}else {
				types.o = true;
			}
			// once we know we have mixed data, stop looking
			if (types.o || (types.n && types.s)) {
				break;
			}
		}

		// string only
		if (types.s && !types.n && !types.o) {
			return { SS:values };
		}

		// number only — every member must survive as a valid N, so non-finite and -0 members fall through to the $set wrapper
		if (types.n && !types.s && !types.o && values.every(val => Number.isFinite(val as number) && !Object.is(val, -0))) {
			return { NS:values.map(String) };
		}

		const members = values.map((member, index) => serializeWithState(member, state, `${keyPath}.$set.${index}`));
		return { M:{ $set:{ L:members } } };
	}

	if (typeof(value) === "object") {
		const out: Record<string, AttributeValue> = {};
		for (const key of Object.keys(value)) {
			out[key] = serializeWithState((value as Record<string, unknown>)[key], state, joinPath(keyPath, key));
		}
		return { M:out };
	}

	throw new Error(`Cannot serialize: ${typeof(value)}`); // function, symbol
}

export function serializeKey(key: RepoItem): BatchRequestKey {
	return {
		id: serialize(key.id),
		objectType: serialize(key.objectType),
	};
}