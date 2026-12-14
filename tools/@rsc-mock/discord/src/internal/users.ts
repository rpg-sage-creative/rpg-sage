import { ChannelType, DMChannel, Message, MessageType, SnowflakeUtil, User, type OmitPartialGroupDMChannel } from "discord.js";
import type { MockDiscordClient } from "../MockDiscordClient.js";
import { construct, generateSnowflake } from "./construct.js";
import { toApiUserData } from "./messages.js";

/** Patches client.users.fetch so it resolves from the cache or creates a user, never via REST. */
export function patchUsersFetch(client: MockDiscordClient): void {
	client.users.fetch = (async (id: string) => {
		const existing = client.users.cache.get(id);
		if (existing) {
			return existing;
		}

		const user = construct<User>(User, [client, { id, username: `MockUser${id}`, bot: false }]);
		client.users.cache.set(user.id, user);
		patchUserSend(client, user);
		return user;
	}) as typeof client.users.fetch;
}

/** Patches User.send so DMs are created in-memory, never via REST. */
export function patchUserSend(client: MockDiscordClient, user: User): void {
	user.send = (async (options: string | { content?: string }) => {
		const content = typeof options === "string" ? options : options?.content ?? "";
		const dmChannel = getOrCreateDmChannel(client, user);
		return createMockDmMessage(client, dmChannel, content);
	}) as typeof user.send;
}

function getOrCreateDmChannel(client: MockDiscordClient, user: User): DMChannel {
	for (const channel of client.channels.cache.values()) {
		if (channel instanceof DMChannel && channel.recipientId === user.id) {
			return channel;
		}
	}

	const botUser = client.user;
	if (!botUser) {
		throw new Error("MockDiscordClient has no bot user");
	}

	const dmChannel = construct<DMChannel>(DMChannel, [client, {
		id: generateSnowflake(),
		type: ChannelType.DM,
		recipients: [toApiUserData(botUser), toApiUserData(user)],
	}]);
	client.channels.cache.set(dmChannel.id, dmChannel);
	return dmChannel;
}

function createMockDmMessage(client: MockDiscordClient, dmChannel: DMChannel, content: string): Message {
	const botUser = client.user;
	if (!botUser) {
		throw new Error("MockDiscordClient has no bot user");
	}

	const id = generateSnowflake();
	const message = construct<Message>(Message, [client, {
		id,
		channel_id: dmChannel.id,
		guild_id: null,
		type: MessageType.Default,
		content,
		author: toApiUserData(botUser),
		edited_timestamp: null,
		timestamp: new Date(SnowflakeUtil.timestampFrom(id)).toISOString(),
		tts: false,
		mention_everyone: false,
		mentions: [],
		mention_roles: [],
		attachments: [],
		embeds: [],
		pinned: false,
		flags: 0,
	}]);

	dmChannel.messages.cache.set(message.id, message);
	client.emit("messageCreate", message as OmitPartialGroupDMChannel<Message>);
	return message;
}