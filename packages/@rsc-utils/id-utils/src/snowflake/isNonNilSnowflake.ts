import type { Snowflake } from "./types.js";

const NonNilSnowflake = /^(?!0{16,})\d{16,}$/;

/** Returns true if the value is a valid non-nil Snowflake. */
export function isNonNilSnowflake(value: unknown): value is Snowflake {
	return typeof(value) === "string" && NonNilSnowflake.test(value);
}
