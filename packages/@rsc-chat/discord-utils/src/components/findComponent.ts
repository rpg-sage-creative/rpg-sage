import { isDefined, type Optional } from "@rsc-utils/type-utils";
import type { ActionRowComponent, ComponentInContainer, StringSelectMenuComponent, TopLevelComponent } from "discord.js";
import { hasMatchingCustomId } from "./customId.js";

type MessageComponent = ActionRowComponent | ComponentInContainer | TopLevelComponent;
type Owner = { components:MessageComponent[]; };

/**
 * Iterates the components of the given owner recursively until one is found that has a customId matching the given customId.
 * For a match to be made, both customId values must not be nil/blank.
 */
export function findComponent<T extends ActionRowComponent>(owner: Optional<Owner>, customId: string): T | undefined {
	// early return for nil owners / components
	if (!owner?.components) return undefined;

	// recursively find the matching component
	for (const component of owner.components) {
		if (hasMatchingCustomId(component, customId)) {
			return component as T;
		}
		if ("components" in component) {
			const found = findComponent<T>(component, customId);
			if (found) {
				return found;
			}
		}
	}

	// nothing found
	return undefined;
}

/** Reusable type guard for ActionRowComponent -> StringSelectMenuComponent. */
export function isStringSelectMenuComponent(component: Optional<ActionRowComponent>): component is StringSelectMenuComponent {
	// currently, only StringSelectMenuComponent has .options
	return isDefined(component) && "options" in component;
}

/** Finds a StringSelectMenuComponent by using findComponent(owner, customId) and then type guarding the found component. */
export function findSelectComponent(owner: Optional<Owner>, customId: string): StringSelectMenuComponent | undefined {
	const component = findComponent(owner, customId);
	return isStringSelectMenuComponent(component) ? component : undefined;
}

/**
 * Returns the value of the option flagged as default.
 * If no default value is found, undefined is returned.
 */
export function getDefaultValue(component: Optional<StringSelectMenuComponent>): string | undefined {
	// get the default value (if the component exists and has one)
	if (component) {
		for (const option of component.options) {
			if (option.default) {
				return option.value;
			}
		}
	}
	return undefined;
}