import { Logger } from "@rsc-utils/logger-utils";
import type { EnvValidatorArg } from "../types.js";

/**
 * @internal
 * Convenience to consistently log a key/value pair before returning the value.
 * @param key
 * @param value
 * @returns
 */
export function logAndReturn<T>(from: "argv" | "env" | "json", key: string, value: EnvValidatorArg): T {
	let outValue = value;

	// we should mask strings and numbers for certain keys
	const shouldMask = key.endsWith("Token") || key.includes("AccessKey");
	if (shouldMask) {
		if (typeof(value) === "string" || typeof(value) === "number") {
			outValue = Array.from(String(value)).fill("*").join("");
		}
	}

	// log the value so we can see it as the app loads
	if (outValue === undefined) {
		Logger.package("@rsc-sage/env").trace("Environment Variable (%s): %s=undefined", from, key);
	}else {
		Logger.package("@rsc-sage/env").trace("Environment Variable (%s): %s=%j", from, key, outValue);
	}

	return value as T;
}
