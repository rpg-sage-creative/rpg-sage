import { v7, type Version7Options } from "uuid";
import type { STRICT_UUID } from "./types.js";
import { isNullOrUndefined } from "@rsc-utils/type-utils";

// UuidArgs are wider than v7() args to make them compatible with SnowflakeArgs.
type UuidArgs = {
	/** sequence number for generating mulitple UUID values for a specific timestamp */
	seq?: bigint | number;
	/** the timestamp to use as the date portion of the UUID */
	ts?: bigint | Date | number;
};

/**
 * Returns valid values or converts compatible values, returning undefined for invalid values.
 *
 * optimization note:
 * - v7 reads only the low 32 bits of seq;
 * - masking keeps bigint conversion exact and allocation-free;
 */
function guardSeq(seq?: bigint | number): number | undefined {
	if (isNullOrUndefined(seq)) return undefined;
	if (typeof(seq) === "bigint") return Number(seq & 0xFFFFFFFFn);
	return Number.isInteger(seq) ? seq : undefined;
}

/** Returns valid values or converts compatible values, returning undefined for invalid values. */
function guardTs(ts?: bigint | Date | number): number | undefined {
	if (isNullOrUndefined(ts)) return undefined;
	if (typeof(ts) === "bigint") return Number(ts);
	const num = +ts;
	return Number.isInteger(num) ? num : undefined;
}

/** Converts UuidArgs to Version7Options. */
function argsToOptions(args?: UuidArgs): Version7Options | undefined {
	if (!args) return undefined;
	const msecs = guardTs(args.ts);
	const seq = guardSeq(args.seq);
	return msecs !== undefined || seq !== undefined
		? { msecs, seq }
		: undefined;
}

/**
 * A convenience method for uuid.v7().
 * Why? ... Sometimes I am lazy and only want one import in my file.
 * This way I can import { isUuid, generateUuid } from "@rsc-utils/id-utils" instead of needing to also import from uuid.
*/
export function generateUuid(args?: UuidArgs): STRICT_UUID {
	return v7(argsToOptions(args)) as STRICT_UUID;
}
