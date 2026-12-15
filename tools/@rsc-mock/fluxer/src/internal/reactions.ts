import { MessageReaction, type Message, type MessageReactionPayload, type ReactionEmojiPayload, type TextBasedChannel, type User } from "@fluxerjs/core";
import type { APIMessageReaction, APIReactionEmoji } from "@fluxerjs/types";
import type { MockFluxerClient } from "../MockFluxerClient.js";
import { getMessageData } from "./messageData.js";

/** Emoji input accepted by `Message.react` and the mock's reaction helpers (same shape as fluxer's EmojiInput). */
export type MockEmojiInput = string | { name: string; id?: string; animated?: boolean };

export type MockEmoji = {
	id?: string;
	name: string;
	animated?: boolean;
};

/** Parses "🎲", "<:name:id>"/"<a:name:id>", or "name:id" into mock emoji data. */
export function parseEmoji(emoji: MockEmojiInput): MockEmoji {
	if (typeof emoji !== "string") {
		return { id: emoji.id, name: emoji.name, animated: emoji.animated };
	}
	const text = emoji.trim();
	const custom = /^<(a)?:(\w+):(\d+)>$/.exec(text);
	if (custom) {
		return { id: custom[3], name: custom[2], animated: Boolean(custom[1]) };
	}
	const nameId = /^(\w+):(\d{17,19})$/.exec(text);
	if (nameId) {
		return { id: nameId[2], name: nameId[1] };
	}
	return { name: text };
}

/** The cache key fluxer uses for reactions: unicode name, or `name:id` (`a:name:id` when animated). */
export function reactionKey(emoji: MockEmoji): string {
	return emoji.id ? `${emoji.animated ? "a:" : ""}${emoji.name}:${emoji.id}` : emoji.name;
}

function toApiReactionEmoji(emoji: MockEmoji): APIReactionEmoji {
	return { id: emoji.id ?? null, name: emoji.name, animated: emoji.animated };
}

function toReactionEmojiPayload(emoji: MockEmoji): ReactionEmojiPayload {
	return {
		name: emoji.name,
		...emoji.id !== undefined ? { id: emoji.id } : {},
		...emoji.animated !== undefined ? { animated: emoji.animated } : {},
	};
}

/** Adds (or increments) a reaction on the message and persists it in the message's reactions cache. */
export function addReaction(message: Message, emoji: MockEmojiInput): MessageReaction {
	const parsed = parseEmoji(emoji);
	const key = reactionKey(parsed);

	const existing = message.reactions.cache.get(key);
	if (existing) {
		existing.count += 1;
		syncReactionData(message);
		return existing;
	}

	const reaction = MessageReaction.fromMessage(message, { emoji: toApiReactionEmoji(parsed), count: 1, me: false });
	message.reactions.cache.set(key, reaction);
	syncReactionData(message);
	return reaction;
}

/** Decrements (or removes) a reaction on the message. Returns null when the message has no such reaction. */
export function removeReaction(message: Message, emoji: MockEmojiInput): MessageReaction | null {
	const parsed = parseEmoji(emoji);
	const key = reactionKey(parsed);

	const existing = message.reactions.cache.get(key);
	if (!existing) {
		return null;
	}

	if (existing.count <= 1) {
		message.reactions.cache.delete(key);
	} else {
		existing.count -= 1;
	}
	syncReactionData(message);
	return existing;
}

/** Rebuilds the message's raw wire reactions array from its live reaction cache and re-caches it. */
function syncReactionData(message: Message): void {
	const data = getMessageData(message);
	if (!data) {
		return;
	}
	data.reactions = [...message.reactions.cache.values()].map(reaction => ({
		emoji: toApiReactionEmoji({ id: reaction.emoji.id ?? undefined, name: reaction.emoji.name, animated: reaction.emoji.animated }),
		count: reaction.count,
		me: reaction.me,
	} satisfies APIMessageReaction));
	// the message always belongs to the mock client that created it
	(message.client as MockFluxerClient).addMessageToCache(message.channelId, data);
}

/** Builds the `messageReactionAdd` / `messageReactionRemove` event payload, mirroring the real gateway shape. */
export function createReactionPayload(client: MockFluxerClient, message: Message, user: User, reaction: MessageReaction, emoji: MockEmoji): MessageReactionPayload {
	const cached = client.channels.get(message.channelId);
	const channel: TextBasedChannel | null = cached && cached.isTextBased() ? cached : null;
	return {
		reaction,
		user,
		message: client.messagesById.get(message.id) ?? message,
		channel,
		member: message.guild?.members.get(user.id) ?? null,
		messageId: message.id,
		channelId: message.channelId,
		emoji: toReactionEmojiPayload(emoji),
		userId: user.id,
	};
}