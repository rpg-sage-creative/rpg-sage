import { parseBoolean, type Optional, type ParsableAsBoolean } from "@rsc-utils/type-utils";
import type { EnvValidatorArg } from "./types.js";
import { getFromProcess, getFromProcessSafely } from "./getFromProcess.js";

/**
 * Uses getFromProcessSafely (ignoreMissing) or getFromProcess (!ignoreMissing) to get the boolean for the given key.
 * Uses parseBoolean to allow for boolean values as string from cli.
 */
export function getBoolean(key: string): boolean;
export function getBoolean(key: string, ignoreMissing: boolean): boolean | undefined;
export function getBoolean(key: string, ignoreMissing?: boolean): boolean | undefined {
	const booleanValidator = (value: Optional<EnvValidatorArg>): value is ParsableAsBoolean => {
		return parseBoolean(value) !== undefined;
	};

	const getter = ignoreMissing ? getFromProcessSafely : getFromProcess;

	return parseBoolean(getter(booleanValidator, key));

}