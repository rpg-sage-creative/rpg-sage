import type { Message, Snowflake } from "discord.js";

/** A reference to a mock user: user id, username, or @username. */
export type MockUserRef = string;

/** A reference to a mock channel: channel id, name, or #name. */
export type MockChannelRef = string;

/** A reference to a mock message: a Message instance, a message id, or exact content. */
export type MockMessageRef = Message<true> | Snowflake | string;

/** Options for invoking `messageCreate`. */
export interface InvokeMessageOptions {
	/** message content; defaults to "" */
	content?: string;
	/** author reference; defaults to @MockSpacebarUser */
	author?: MockUserRef;
	/** channel reference; defaults to #MockSpacebarChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageUpdate`. */
export interface InvokeMessageUpdateOptions extends InvokeMessageOptions {
	/** message to update; defaults to the last message in the target channel */
	message?: MockMessageRef;
}

/** Options for invoking `messageDelete`. */
export interface InvokeMessageDeleteOptions {
	/** message to delete; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** channel used to find the default message; defaults to #MockSpacebarChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageDeleteBulk`. Requires `messages` or `count`. */
export interface InvokeMessageDeleteBulkOptions {
	/** messages to delete (ids, instances, or content); takes precedence over `count` */
	messages?: MockMessageRef[];
	/** number of most recent messages in the target channel to delete */
	count?: number;
	/** channel used to find default messages; defaults to #MockSpacebarChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageReactionAdd` / `messageReactionRemove`. */
export interface InvokeReactionOptions {
	/** emoji to react with, e.g. "🎲" or "<:name:id>" */
	emoji: string;
	/** message to react to; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** user reacting; defaults to @MockSpacebarUser */
	user?: MockUserRef;
	/** channel used to find the default message; defaults to #MockSpacebarChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `interactionCreate`. */
export interface InvokeInteractionOptions {
	/** slash command name — produces a ChatInputCommandInteraction */
	commandName?: string;
	/** custom id of the component or modal — produces a ButtonInteraction (default), StringSelectMenuInteraction (with `values`), or ModalSubmitInteraction (with `modalValues`) */
	customId?: string;
	/** selected values — produces a StringSelectMenuInteraction */
	values?: string[];
	/** text input values (field custom id → value) — produces a ModalSubmitInteraction */
	modalValues?: Record<string, string>;
	/** slash command options in API format ({ name, value }); `type` defaults to String. Marking one option with `focused: true` produces an AutocompleteInteraction instead of a ChatInputCommandInteraction. */
	options?: { name: string; value?: unknown; type?: number; focused?: boolean }[];
	/** user invoking; defaults to @MockSpacebarUser */
	user?: MockUserRef;
	/** channel the interaction occurs in; defaults to #MockSpacebarChannel */
	channel?: MockChannelRef;
	/** message the component is attached to (component interactions); defaults to the last message in the channel */
	message?: MockMessageRef;
}

/** The client events that `MockSpacebarClient.invoke` can simulate. */
export type MockInvokeEvent = "messageCreate" | "messageUpdate" | "messageDelete" | "messageDeleteBulk" | "messageReactionAdd" | "messageReactionRemove" | "interactionCreate";