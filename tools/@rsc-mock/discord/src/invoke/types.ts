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
	/** author reference; defaults to @MockDiscordUser */
	author?: MockUserRef;
	/** channel reference; defaults to #MockDiscordChannel */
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
	/** channel used to find the default message; defaults to #MockDiscordChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageReactionAdd` / `messageReactionRemove`. */
export interface InvokeReactionOptions {
	/** emoji to react with, e.g. "🎲" or "<:name:id>" */
	emoji: string;
	/** message to react to; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** user reacting; defaults to @MockDiscordUser */
	user?: MockUserRef;
	/** channel used to find the default message; defaults to #MockDiscordChannel */
	channel?: MockChannelRef;
}

/** The client events that `MockDiscordClient.invoke` can simulate. */
export type MockInvokeEvent = "messageCreate" | "messageUpdate" | "messageDelete" | "messageReactionAdd" | "messageReactionRemove";