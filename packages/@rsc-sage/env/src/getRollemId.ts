import type { Snowflake } from "@rsc-utils/id-utils";
import { getId } from "./getId.js";

/**
 * Convenience for getId("rollem").
 * Cached on first access and immutable until application restart.
 */
export function getRollemId(): Snowflake {
	return getId("rollem");
}