import type { Message } from "@fluxerjs/core";

/** A reference to a mock user: user id, username, or @username. */
export type MockUserRef = string;

/** A reference to a mock channel: channel id, name, or #name. */
export type MockChannelRef = string;

/** A reference to a mock message: a Message instance, a message id, or exact content. */
export type MockMessageRef = Message | string;

/** Options for invoking `messageCreate`. */
export interface InvokeMessageOptions {
	/** message content; defaults to "" */
	content?: string;
	/** author reference; defaults to @MockFluxerUser */
	author?: MockUserRef;
	/** channel reference; defaults to #MockFluxerChannel */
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
	/** channel used to find the default message; defaults to #MockFluxerChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageDeleteBulk`. Requires `messages` or `count`. */
export interface InvokeMessageDeleteBulkOptions {
	/** messages to delete (ids, instances, or content); takes precedence over `count` */
	messages?: MockMessageRef[];
	/** number of most recent messages in the target channel to delete */
	count?: number;
	/** channel used to find default messages; defaults to #MockFluxerChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageReactionAdd` / `messageReactionRemove`. */
export interface InvokeReactionOptions {
	/** emoji to react with, e.g. "🎲" or "<:name:id>" */
	emoji: string;
	/** message to react to; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** user reacting; defaults to @MockFluxerUser */
	user?: MockUserRef;
	/** channel used to find the default message; defaults to #MockFluxerChannel */
	channel?: MockChannelRef;
}

/** The client events that `MockFluxerClient.invoke` can simulate. Fluxer has no interactions. */
export type MockInvokeEvent = "messageCreate" | "messageUpdate" | "messageDelete" | "messageDeleteBulk" | "messageReactionAdd" | "messageReactionRemove";