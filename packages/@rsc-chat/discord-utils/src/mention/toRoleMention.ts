import type { Optional } from "@rsc-utils/type-utils";
import { roleMention } from "discord.js";
import { resolveSnowflake, type CanBeSnowflakeResolvable } from "../resolve/resolveSnowflake.js";

export function toRoleMention(resolvable: Optional<CanBeSnowflakeResolvable>): string | undefined {
	const id = resolveSnowflake(resolvable);
	return id ? roleMention(id) : undefined;
}