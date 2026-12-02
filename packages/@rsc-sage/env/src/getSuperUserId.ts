import type { Snowflake } from "@rsc-utils/id-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { getId } from "./getId.js";

/**
 * Retrieves the id from env for "superUserId".
 * Convenience for getId("superUser").
 * Cached on first access and immutable until application restart.
 */
export function getSuperUserId(): Snowflake {
	return getId("superUser");
}

/** Convenience for: getSuperUserId() === id */
export function isSuperUserId(id: Optional<string>): id is Snowflake {
	return getSuperUserId() === id;
}