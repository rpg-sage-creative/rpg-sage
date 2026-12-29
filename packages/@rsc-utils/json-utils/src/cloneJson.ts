import { encodeJson } from "./encodeJson.js";
import { decodeJson } from "./decodeJson.js";
import { cleanJson, type CleanJsonRules } from "./cleanJson.js";

/**
 * BigInt, Date, and non-finite-number safe variant of JSON.parse(JSON.stringify(object)) using decodeJson(encodeJson(object)).
 * The clone is lossless for values plain JSON would lose: bigint, Date, NaN, -0, ±Infinity, undefined-valued keys, Map, and Set at any depth.
 * Shared and circular object references are preserved as real references via encodeJson's { $ref } tracking.
 * If cleanRules are given, then the resulting clone will be cleaned via cleanJson(clone, rules).
 */
export function cloneJson<T>(object: unknown): T;
export function cloneJson<T>(object: unknown, cleanRules: CleanJsonRules | "scrub"): T;
export function cloneJson<T>(object: unknown, cleanRules?: CleanJsonRules | "scrub"): T {
	switch(typeof(object)) {
		case "undefined":
			throw new SyntaxError(`JSON Parse error: Unexpected identifier "undefined"`);

		// immutable primitives ARE their own clone; identity equals the round-trip for every value of these types (probed, incl. control chars and lone surrogates)
		case "bigint":
		case "boolean":
		case "number":
		case "string":
			return object as T;

		// objects/arrays need the deep copy and Dates a new instance; null round-trips to null, and symbol/function still throw here via stringify->undefined->parse like before
		// the "lossless" preset keeps the lossless guarantee for undefined-valued keys (and every other type), which encodeJson's default mode drops
		default:
			const clone = decodeJson(encodeJson(object, "lossless"));
			return cleanRules === "scrub" || typeof(cleanRules) === "object"
				? cleanJson(clone, cleanRules)
				: clone;
	}
}