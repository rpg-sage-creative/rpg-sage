import { getFromProcess } from "./getFromProcess.js";

/**
 * Uses getFromProcess to get the application's "botToken".
 * Should only ever be called once, on application start, so not cached.
 * Throws if not found.
 */
export function getToken(): string {
	const tokenValidator = (value: unknown): value is string => typeof(value) === "string" && value.length > 0;

	// We only get this once, we don't need to store it in a variable.
	return getFromProcess(tokenValidator, "botToken");
}