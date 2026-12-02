import type { Snowflake } from "@rsc-utils/id-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { getId } from "./getId.js";

/**
 * Retrieves the id from env for "tupperBoxId".
 * Convenience for getId("tupperBox").
 * Cached on first access and immutable until application restart.
 */
export function getTupperBoxId(): Snowflake {
	return getId("tupperBox");
}

/**
 * Convenient test and type guard for: getTupperBoxId() === id.
 * Comparison is only made if getTupperBoxId() returns a value and id is non-nil.
 */
export function isTupperBoxId(id: Optional<string>): id is Snowflake {
	const tupperId = getTupperBoxId();
	return tupperId && id ? tupperId === id : false;
}