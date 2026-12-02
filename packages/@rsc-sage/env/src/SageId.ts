import type { Snowflake } from "@rsc-utils/id-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { getId } from "./getId.js";

/**
 * Retrieves the id from env for "botId".
 * Convenience for getId("bot").
 * Cached on first access and immutable until application restart.
 */
export function getSageId(): Snowflake {
	return getId("bot");
}

/** Convenience for: getSageId() === id */
export function isSageId(id: Optional<string>): id is Snowflake {
	return getSageId() === id;
}