import { DiscordSnowflake, type SnowflakeGenerateOptions } from "@sapphire/snowflake";
import type { Snowflake } from "./types.js";
import { isNullOrUndefined } from "@rsc-utils/type-utils";

// SnowflakeArgs are wider than DiscordSnowflake.generate() args to make them compatible with UuidArgs.
type SnowflakeArgs = {
	/** sequence number for generating mulitple Snowflake values for a specific timestamp */
	seq?: bigint | number;
	/** the timestamp to use as the date portion of the Snowflake */
	ts?: bigint | Date | number;
};

/** Returns valid values or converts compatible values, returning undefined for invalid values. */
function guardSeq(seq?: bigint | number): bigint | undefined {
	if (isNullOrUndefined(seq)) return undefined;
	if (typeof(seq) === "bigint") return seq;
	return Number.isInteger(seq) ? BigInt(seq) : undefined;
}

/** Returns valid values or converts compatible values, returning undefined for invalid values. */
function guardTs(ts?: bigint | Date | number): bigint | Date | number | undefined {
	if (isNullOrUndefined(ts)) return undefined;
	if (typeof(ts) === "bigint") return ts;
	const num = +ts;
	return Number.isInteger(num) ? num : undefined;
}

/** Converts SnowflakeArgs to SnowflakeGenerateOptions. */
function argsToOptions(args?: SnowflakeArgs): SnowflakeGenerateOptions | undefined {
	if (!args) return undefined;
	const increment = guardSeq(args.seq);
	const timestamp = guardTs(args.ts);
	return increment !== undefined || timestamp !== undefined
		? { increment, timestamp }
		: undefined;
}

/** A convenience method for generating Discord snowflakes and returning them as a string. */
export function generateSnowflake(args?: SnowflakeArgs): Snowflake {
	return DiscordSnowflake.generate(argsToOptions(args)).toString() as Snowflake;
}
