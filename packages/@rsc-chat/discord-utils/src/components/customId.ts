import { isNotBlank } from "@rsc-utils/string-utils";
import { isDefined, isString, type Optional } from "@rsc-utils/type-utils";
import type { Component, Interaction } from "discord.js";

/**
 * Some MessageActionRowComponent member objects do not have `customId`.
 * This function ensures we have a defined object and that `customId` is a key before trying to get the value.
 * Convenience for: hasCustomId(object) ? object.customId as T : undefined;
 */
export function getCustomId(object: Optional<Component | Interaction>): string | undefined {
	return hasCustomId(object) ? object.customId : undefined;
}

type HasCustomId = { customId:string; };

/**
 * Some MessageActionRowComponent member objects do not have `customId`.
 * This function ensures we have a defined object and that `customId` is a key and that component.customId is a string.
 * Convenience for: isDefined(object) && "customId" in object && isString(object.customId) && isNotBlank(object.customId);
 */
export function hasCustomId<T extends Component | Interaction>(object: Optional<T>): object is T & HasCustomId {
	return isDefined(object) && "customId" in object && isString(object.customId) && isNotBlank(object.customId);
}

/**
 * Some MessageActionRowComponent member objects do not have `customId`.
 * This function ensures we have a defined object with a `customId` matching the given `idToMatch`.
 * Convenience for: isNotBlank(idToMatch) && idToMatch === getCustomId(object);
 */
export function hasMatchingCustomId<T extends Component | Interaction>(object: Optional<T>, idToMatch: Optional<string>): object is T & HasCustomId {
	return isNotBlank(idToMatch) && idToMatch === getCustomId(object);
}