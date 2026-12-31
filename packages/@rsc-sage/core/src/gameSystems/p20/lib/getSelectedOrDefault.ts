import { findSelectComponent, getDefaultValue, type SupportedInteraction } from "@rsc-chat/discord-utils";
import { numberOrUndefined } from "@rsc-utils/number-utils";
import { isDefined, parseEnum, type EnumLike } from "@rsc-utils/type-utils";
import type { StringSelectMenuComponent } from "discord.js";
import type { SageCommand } from "../../../sage-lib/sage/model/SageCommand.js";

/**
 * Gets the selected value (updated or default) for the given customId.
 * @TODO this logic should be moved into SageCommand (and merged with fetchSelectedOrDefault).
 * @TODO We should expand this logic to extract values from slash commands and modal forms.
 */
export function getSelectedOrDefault(sageCommand: SageCommand, customId: string, ...argKeys: string[]): string | undefined {
	let selectComponent: StringSelectMenuComponent | undefined;

	// handle select item changes or button clicks
	if (sageCommand.isSageInteraction<SupportedInteraction>()) {
		// get interaction once (this allows easier type guarding)
		const { interaction } = sageCommand;

		// handle component interaction: compare customId AND type guard for .values
		if (sageCommand.customIdMatches(customId) && "values" in interaction) {
			return interaction.values[0];
		}

		// get selectComponent for later
		if ("message" in interaction) {
			selectComponent = findSelectComponent(interaction.message, customId);
		}

	}else if (sageCommand.isSageMessage()) {
		// get selectComponent for later
		selectComponent = findSelectComponent(sageCommand.message, customId);

	}else if (sageCommand.isSageReaction()) {
		// get selectComponent for later
		selectComponent = findSelectComponent(sageCommand.message, customId);
	}

	// get the default value from selectComponent and return it if defined
	const defaultValue = getDefaultValue(selectComponent);
	if (isDefined(defaultValue)) return defaultValue;

	// find the first argKey that has a defined value in the args
	for (const argKey of argKeys) {
		const value = sageCommand.args.getString(argKey);
		if (isDefined(value)) return value;
	}

	// fallback to undefined
	return undefined;
}

/** Gets the selected value (updated or default) as a number for the given customId. */
export function getSelectedOrDefaultNumber(sageCommand: SageCommand, customId: string, ...argKeys: string[]): number | undefined {
	return numberOrUndefined(getSelectedOrDefault(sageCommand, customId, ...argKeys));
}

/** Gets the selected value (updated or default) as an enum for the given customId. */
export function getSelectedOrDefaultEnum<K extends string, V extends number>(sageCommand: SageCommand, enumLike: EnumLike<K, V>, customId: string, ...argKeys: string[]): V | undefined {
	return parseEnum(enumLike, getSelectedOrDefault(sageCommand, customId, ...argKeys));
}
