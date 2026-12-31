import { numberOrUndefined } from "@rsc-utils/number-utils";
import { isDefined, parseEnum, type EnumLike } from "@rsc-utils/type-utils";
import { fetchDefaultValue, type MessagesOrSageCommand } from "./fetchComponent.js";
import { getSelectedOrDefault } from "./getSelectedOrDefault.js";

/**
 * Gets the selected value (updated or default) for the given customId.
 * This function accepts multiple SageCommand or Message values to account for forms that span multiple messages (see EncounterBuilder).
 */
export async function fetchSelectedOrDefault(input: MessagesOrSageCommand, customId: string, argKey?: string): Promise<string | undefined> {
	// handle a single input object
	if (!Array.isArray(input)) {

		// handle a single SageCommand
		if ("isSageInteraction" in input) {
			// prefetch message to avoid scanning the message twice
			await input.fetchMessage();
			// create args array for getSelectedOrDefault
			const args = argKey ? [argKey] : [];
			return getSelectedOrDefault(input, customId, ...args);
		}

		// fallback to a Message
		return await fetchDefaultValue(input, customId);
	}

	// handle an array recursively (to avoid duplicating the "isSageInteraction" logic above)
	for (const item of input) {
		const value = await fetchSelectedOrDefault(item, customId, argKey);
		if (isDefined(value)) return value;
	}

	// nothing found
	return undefined;
}

/** Gets the selected value (updated or default) as a number for the given customId. */
export async function fetchSelectedOrDefaultNumber(input: MessagesOrSageCommand, customId: string, argKey?: string): Promise<number | undefined> {
	return numberOrUndefined(await fetchSelectedOrDefault(input, customId, argKey));
}

/** Gets the selected value (updated or default) as an enum for the given customId. */
export async function fetchSelectedOrDefaultEnum<K extends string, V extends number>(input: MessagesOrSageCommand, enumLike: EnumLike<K, V>, customId: string, argKey?: string): Promise<V | undefined> {
	return parseEnum(enumLike, await fetchSelectedOrDefault(input, customId, argKey));
}
