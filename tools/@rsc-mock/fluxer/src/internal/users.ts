import { ChannelType, DMChannel, User, type MessagePrepareInput } from "@fluxerjs/core";
import type { MockFluxerClient } from "../MockFluxerClient.js";
import { createMockMessage, generateSnowflake, toApiUserData } from "./messages.js";

/** Patches client.users.fetch so it resolves from the cache or creates a user, never via REST. */
export function patchUsersFetch(client: MockFluxerClient): void {
	client.users.fetch = (async (id: string, options?: { force?: boolean }) => {
		const existing = client.users.get(id);
		if (existing && !options?.force) {
			return existing;
		}

		const user = new User(client, { id, username: `MockUser${id}`, discriminator: "0", global_name: null, avatar: null, avatar_color: null, flags: 0 });
		client.users.set(user.id, user);
		patchUserSend(client, user);
		return user;
	}) as typeof client.users.fetch;
}

/** Patches User.send and User.createDM so DMs are created in-memory, never via REST. */
export function patchUserSend(client: MockFluxerClient, user: User): void {
	user.send = (async (options: MessagePrepareInput) => {
		const content = typeof options === "string" ? options : (options as { content?: string })?.content ?? "";
		const dmChannel = getOrCreateDmChannel(client, user);
		const message = createMockMessage(client, dmChannel, { content, author: client.user ?? undefined });
		client.emit("messageCreate", message);
		return message;
	}) as typeof user.send;

	user.createDM = (async () => getOrCreateDmChannel(client, user)) as typeof user.createDM;
}

function getOrCreateDmChannel(client: MockFluxerClient, user: User): DMChannel {
	for (const channel of client.channels.values()) {
		if (channel instanceof DMChannel && channel.recipients.some(recipient => recipient.id === user.id)) {
			return channel;
		}
	}

	const botUser = client.user;
	if (!botUser) {
		throw new Error("MockFluxerClient has no bot user");
	}

	const dmChannel = new DMChannel(client, {
		id: generateSnowflake(),
		type: ChannelType.DM,
		last_message_id: null,
		recipients: [toApiUserData(botUser), toApiUserData(user)],
	});
	client.channels.set(dmChannel.id, dmChannel);
	return dmChannel;
}