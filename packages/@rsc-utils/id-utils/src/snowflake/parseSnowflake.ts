import type { Optional } from "@rsc-utils/type-utils";
import type { TypedRegExp } from "@rsc-utils/regexp-utils";
import type { Snowflake } from "./types.js";

const SnowflakeRegExp = (/\b(?<id>\d{16,})\b/) as TypedRegExp<{ id:Snowflake; }>;

/**
 * A convenient method for grabbing the first Snowflake present in the string.
 * Uses RegExp `/\b(?<id>\d{16,})\b/` to ensure that the Snowflake has word boundaries to avoid grabbing a value from a larger alphanumeric string.
 */
export function parseSnowflake(value: Optional<string>): Snowflake | undefined {
	return typeof(value) === "string" ? SnowflakeRegExp.exec(value)?.groups?.id : undefined;
}