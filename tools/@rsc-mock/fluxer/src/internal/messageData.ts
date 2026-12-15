import type { APIMessage } from "@fluxerjs/types";
import type { Message } from "@fluxerjs/core";
import type { MockFluxerClient } from "../MockFluxerClient.js";

/** Raw wire data behind each mock message, kept in sync on edit/reaction so the client cache stays consistent. */
const messageDataById = new WeakMap<Message, APIMessage>();

/** The raw wire data behind a mock message, when the message was created by the mock. */
export function setMessageData(message: Message, data: APIMessage): void {
	messageDataById.set(message, data);
}

/** The raw wire data behind a mock message, when the message was created by the mock. */
export function getMessageData(message: Message): APIMessage | undefined {
	return messageDataById.get(message);
}

/** Writes the current state of a mock message back into the client's raw message cache. */
export function syncMessageCacheData(client: MockFluxerClient, message: Message): void {
	const data = getMessageData(message);
	if (!data) {
		return;
	}
	data.content = message.content;
	data.edited_timestamp = message.editedAt ? message.editedAt.toISOString() : null;
	client.addMessageToCache(message.channelId, data);
}