import type { Message, MessageCollection } from "stoat.js";

/** A reference to a mock user: user id, username, or @username. */
export type MockUserRef = string;

/** A reference to a mock channel: channel id, name, or #name. */
export type MockChannelRef = string;

/** A reference to a mock message: a Message instance, a message id, or exact content. */
export type MockMessageRef = Message | string;

/** The hydrated message snapshot stoat emits as `previousMessage` on updates and as the payload of deletes. */
export type MockMessageSnapshot = ReturnType<MessageCollection["getUnderlyingObject"]>;

/** Options for invoking `messageCreate`. */
export interface InvokeMessageOptions {
	/** message content; defaults to "" */
	content?: string;
	/** author reference; defaults to @MockStoatUser */
	author?: MockUserRef;
	/** channel reference; defaults to #MockStoatChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageUpdate`. Only `content` is applied, mirroring stoat's edit route. */
export interface InvokeMessageUpdateOptions extends InvokeMessageOptions {
	/** message to update; defaults to the last message in the target channel */
	message?: MockMessageRef;
}

/** Options for invoking `messageDelete`. */
export interface InvokeMessageDeleteOptions {
	/** message to delete; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** channel used to find the default message; defaults to #MockStoatChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageDeleteBulk`. Requires `messages` or `count`. */
export interface InvokeMessageDeleteBulkOptions {
	/** messages to delete (ids, instances, or content); takes precedence over `count` */
	messages?: MockMessageRef[];
	/** number of most recent messages in the target channel to delete */
	count?: number;
	/** channel used to find default messages; defaults to #MockStoatChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageReactionAdd` / `messageReactionRemove`. */
export interface InvokeReactionOptions {
	/** emoji to react with — a unicode emoji ("🎲") or a custom emoji id; stoat keys reactions on this string as-is */
	emoji: string;
	/** message to react to; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** user reacting; defaults to @MockStoatUser */
	user?: MockUserRef;
	/** channel used to find the default message; defaults to #MockStoatChannel */
	channel?: MockChannelRef;
}

/** Options for invoking `messageReactionRemoveEmoji`. Only `emoji` and `channel` are used. */
export interface InvokeReactionRemoveEmojiOptions {
	/** emoji whose reactions should all be removed */
	emoji: string;
	/** message to strip the emoji from; defaults to the last message in the target channel */
	message?: MockMessageRef;
	/** channel used to find the default message; defaults to #MockStoatChannel */
	channel?: MockChannelRef;
}

/** The client events that `MockStoatClient.invoke` can simulate. Stoat has no interactions (slash commands, buttons, modals). */
export type MockInvokeEvent = "messageCreate" | "messageUpdate" | "messageDelete" | "messageDeleteBulk" | "messageReactionAdd" | "messageReactionRemove" | "messageReactionRemoveEmoji";