import { rangeError } from "./rangeError.js";
import { typeError } from "./typeError.js";

export type NumericType = "bigint" | "integer" | "number" | "numeric" | "safeInteger";

export type NumericErrorArgs = {
	argKey: string;
	max?: number;
	min?: number;
	type?: NumericType;
	value: unknown;
};

type NumericTest = { kind:string; test:(value: unknown) => boolean; };

/** table-driven dispatch — adding numberError/bigintError means adding an entry, not a case */
const numericTypes: Record<NumericType, NumericTest> = {
	bigint: { kind:"a bigint", test:value => typeof(value) === "bigint" },
	integer: { kind:"an integer", test:value => Number.isInteger(value) },
	number: { kind:"a number", test:value => typeof(value) === "number" },
	numeric: { kind:"a numeric", test:value => typeof(value) === "number" || typeof(value) === "bigint" },
	safeInteger: { kind:"a safe integer", test:value => Number.isSafeInteger(value) },
};

/**
 * Creates either a RangeError or TypeError based on the min, max, type, and value args given.
 * Values that fail the type check become TypeErrors; values outside the bounds become RangeErrors.
 * The "type" arg drives the description and type checks, and defaults to "numeric".
 * The hiddenFn arg selects the outermost frame to hide from the stack; it defaults to numericError itself.
 */
export function numericError(args: NumericErrorArgs, hiddenFn: Function = numericError): TypeError | RangeError {
	const { argKey, max, min, type, value } = args;

	// the second fallback keeps unknown runtime strings behaving like "numeric", as the old switch default did
	const { kind, test } = numericTypes[type ?? "numeric"] ?? numericTypes.numeric;
	const isValidType = test(value);

	let mustBe: string;

	const hasMax = typeof(max) === "number";
	const hasMin = typeof(min) === "number";

	if (hasMax && hasMin) {
		mustBe = `${kind} between ${min} and ${max} (inclusive)`;

	}else if (hasMax) {
		mustBe = `${kind} less than or equal to ${max}`;

	}else if (hasMin) {
		mustBe = `${kind} greater than or equal to ${min}`;

	}else {
		mustBe = kind;

	}

	// the innermost factory captures once, hiding every frame up to and including hiddenFn
	const error = isValidType
		? rangeError({ argKey, mustBe, value }, hiddenFn)
		: typeError({ argKey, mustBe, value }, hiddenFn);

	return error;
}
