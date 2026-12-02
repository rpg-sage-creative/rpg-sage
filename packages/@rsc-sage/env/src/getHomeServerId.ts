import type { Snowflake } from "@rsc-utils/id-utils";
import { getId } from "./getId.js";

/**
 * Convenience for getId("homeServer").
 * Cached on first access and immutable until application restart.
 */
export function getHomeServerId(): Snowflake {
	return getId("homeServer");
}