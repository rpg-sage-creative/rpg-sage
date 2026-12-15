import { MessageReaction, type EmojiIdentifierResolvable, type Message } from "discord.js";
import { construct } from "./construct.js";

export type MockEmoji = {
	id?: string;
	name: string;
	animated?: boolean;
};

/** Parses "🎲" or "<:name:id>"/"<a:name:id>" into raw emoji data. */
export function parseEmoji(emoji: EmojiIdentifierResolvable | string): MockEmoji {
	const text = String(emoji);
	const custom = /^<(a)?:(\w+):(\d+)>$/.exec(text);
	if (custom) {
		return { id: custom[3], name: custom[2], animated: Boolean(custom[1]) };
	}
	return { name: text };
}

function reactionKey(emoji: MockEmoji): string {
	return emoji.id ?? emoji.name;
}

/** Adds (or increments) a reaction on the message and persists it in the message's reactions cache. */
export function addReaction(message: Message, emoji: EmojiIdentifierResolvable | string): MessageReaction {
	const parsed = parseEmoji(emoji);
	const key = reactionKey(parsed);

	const existing = message.reactions.cache.get(key);
	if (existing) {
		existing.count += 1;
		return existing;
	}

	const reaction = construct<MessageReaction>(MessageReaction, [message.client, { emoji: parsed, count: 1, me: false }, message]);
	message.reactions.cache.set(key, reaction);
	return reaction;
}

/** Decrements (or removes) a reaction on the message. Returns null when the message has no such reaction. */
export function removeReaction(message: Message, emoji: EmojiIdentifierResolvable | string): MessageReaction | null {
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
	return existing;
}