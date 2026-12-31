import { getCustomId } from "@rsc-chat/discord-utils";
import { isNonNilSnowflake, isNonNilUuid, isSnowflake, type Snowflake } from "@rsc-utils/id-utils";
import { isString, type Optional } from "@rsc-utils/type-utils";
import type { MessageActionRowComponent } from "discord.js";
import type { CharId, CharModalAction, CharModalIndicator, CustomIdParts } from "./types.js";

export function createCustomId(args: Omit<CustomIdParts, "indicator">): string;
export function createCustomId(userId: Snowflake, charId: CharId, compId: CharId, action: CharModalAction): string;
export function createCustomId(arg: Snowflake | Omit<CustomIdParts, "indicator">, charId?: CharId, compId?: CharId, action?: CharModalAction): string {
	let userId: string;
	if (typeof(arg) === "string") {
		userId = arg;
	}else {
		({ userId, charId, compId, action } = arg);
	}
	return `CharModal|${userId}|${charId}|${compId}|${action}`;
}

function isValidIndicator(indicator: string): indicator is CharModalIndicator {
	return indicator === "CharModal";
}

function isValidAction(action: string): action is CharModalAction {
	return /^(Show|Submit)(Names|Images|Stats)$/.test(action)
		|| /^(Save|Confirm|Cancel)$/.test(action)
		|| /^(Select)(Char|Comp)$/.test(action);
}

/** Parses the given customId into its parts. */
export function parseCustomId(customId: Optional<string>): CustomIdParts | undefined;
/** Ensures the given component has a customId before parsing it into its parts. */
export function parseCustomId(component: Optional<MessageActionRowComponent>): CustomIdParts | undefined;
export function parseCustomId(value: Optional<string | MessageActionRowComponent>): CustomIdParts | undefined {
	const customId = isString(value) ? value : getCustomId(value);
	if (customId) {
		const [indicator, userId, charId, compId, action] = customId.split("|");
		if (isValidIndicator(indicator)
			&& isNonNilSnowflake(userId)
			/** @TODO confirm if this allows nil snowflakes so i can use isValidId instead */
			&& (isSnowflake(charId) || isNonNilUuid(charId))
			&& (isSnowflake(compId) || isNonNilUuid(compId))
			&& isValidAction(action)) {
			return { indicator, userId, charId, compId, action };
		}
	}
	return undefined;
}
