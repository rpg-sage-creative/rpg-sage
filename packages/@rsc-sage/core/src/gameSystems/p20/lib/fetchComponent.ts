import { findComponent, getDefaultValue, isStringSelectMenuComponent } from "@rsc-chat/discord-utils";
import { ButtonComponent, ComponentType, type ActionRowComponent, type Message, type StringSelectMenuComponent } from "discord.js";
import type { SageCommand } from "../../../sage-lib/sage/model/SageCommand.js";

export type MessagesOrSageCommand = SageCommand | Message | (SageCommand | Message)[];

/** Fetches the message. */
export async function fetchMessage(arg: SageCommand | Message): Promise<Message | undefined> {
	if ("isSageMessage" in arg) {
		return arg.fetchMessage();
	}
	if (arg.partial) {
		return arg.fetch();
	}
	return arg;
}

/** Finds the component for the given customId. */
export async function fetchComponent(input: MessagesOrSageCommand, customId: string): Promise<ActionRowComponent | undefined> {
	// non array values can simply return the find results
	if (!Array.isArray(input)) {
		return findComponent(await fetchMessage(input), customId);
	}

	// iterate the array until a component is found
	for (const item of input) {
		const component = findComponent(await fetchMessage(item), customId);
		if (component) return component;
	}

	// nothing found
	return undefined;
}

/** Finds a ButtonComponent by using fetchComponent(input, customId) and then type guarding the found component. */
export async function fetchButtonComponent(input: MessagesOrSageCommand, customId: string): Promise<ButtonComponent | undefined> {
	const component = await fetchComponent(input, customId);
	return component?.type === ComponentType.Button ? component : undefined
}

/** Finds a StringSelectMenuComponent by using fetchComponent(input, customId) and then type guarding the found component. */
export async function fetchSelectComponent(input: MessagesOrSageCommand, customId: string): Promise<StringSelectMenuComponent | undefined> {
	const component = await fetchComponent(input, customId);
	return isStringSelectMenuComponent(component) ? component : undefined;
}

/** Convenience for: getDefaultValue(await fetchSelectComponent(input, customId)); */
export async function fetchDefaultValue(input: MessagesOrSageCommand, customId: string): Promise<string | undefined> {
	return getDefaultValue(await fetchSelectComponent(input, customId));
}
