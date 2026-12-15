import { ChannelType, ClientUser, Guild, PermissionFlagsBits, User, type Snowflake } from "discord.js";
import { MOCK_BOT_ID, MOCK_BOT_USERNAME, MOCK_USER_ID } from "../mockData/defaultMockData.js";
import type { MockSpacebarData, MockServer, MockUser } from "../mockData/types.js";
import type { MockSpacebarClient } from "../MockSpacebarClient.js";
import { construct } from "./construct.js";
import { createMockMessage, isTextBasedChannel, patchChannelMethods } from "./messages.js";
import { patchUserSend, patchUsersFetch } from "./users.js";

/**
 * Builds the mock world on the client: bot user, users, servers (with roles/channels/threads/members),
 * and pre-existing messages. Clears any previous in-memory state first. Never touches the live API.
 */
export function buildMockWorld(client: MockSpacebarClient, data: MockSpacebarData): void {
	client.messagesById.clear();
	client.webhooksByChannel.clear();
	client.users.cache.clear();
	client.guilds.cache.clear();
	client.channels.cache.clear();

	// setPresence/setActivity are safe offline: they update local state and broadcast to zero shards
	const botUser = construct<ClientUser>(ClientUser, [client, { id: MOCK_BOT_ID, username: MOCK_BOT_USERNAME, bot: true }]);
	client.user = botUser;
	client.users.cache.set(botUser.id, botUser);

	const usersById = new Map<string, MockUser>((data.users ?? []).map(user => [user.id, user]));
	for (const mockUser of data.users ?? []) {
		const user = construct<User>(User, [client, toApiUserDataFromMock(mockUser)]);
		client.users.cache.set(user.id, user);
		patchUserSend(client, user);
	}

	patchUsersFetch(client);

	for (const server of data.servers ?? []) {
		buildGuild(client, server, usersById);
	}
}

function buildGuild(client: MockSpacebarClient, server: MockServer, usersById: Map<string, MockUser>): void {
	const ownerId = server.ownerId ?? MOCK_USER_ID;

	const roleData = [
		{ id: server.id, name: "@everyone", color: 0, position: 0, permissions: "0", hoist: false, managed: false, mentionable: false },
		...(server.roles ?? []).map((role, index) => ({
			id: role.id,
			name: role.name,
			color: 0,
			position: index + 1,
			permissions: PermissionFlagsBits.Administrator.toString(),
			hoist: false,
			managed: false,
			mentionable: true,
		})),
	];

	const channelDataList: Record<string, unknown>[] = [];
	const threadDataList: Record<string, unknown>[] = [];
	let textChannelPosition = 0;
	for (const channel of server.channels ?? []) {
		if (channel.type === "thread") {
			threadDataList.push({
				id: channel.id,
				name: channel.name,
				type: ChannelType.PublicThread,
				parent_id: channel.parentChannelId ?? null,
				owner_id: ownerId,
				guild_id: server.id,
			});
		} else {
			channelDataList.push({
				id: channel.id,
				name: channel.name,
				type: ChannelType.GuildText,
				position: textChannelPosition++,
				parent_id: null,
				permission_overwrites: [],
				topic: "",
				nsfw: false,
				last_message_id: null,
				rate_limit_per_user: 0,
				guild_id: server.id,
			});
		}
	}

	const memberData = (server.members ?? []).map(member => ({
		user: toApiUserDataFromMock(requireMockUser(usersById, member.userId, server)),
		roles: member.roles ?? [],
		nick: member.nick,
		joined_at: new Date().toISOString(),
	}));

	const guild = construct<Guild>(Guild, [client, {
		id: server.id,
		name: server.name,
		icon: null,
		discovery_splash: null,
		unavailable: false,
		owner_id: ownerId,
		afk_channel_id: null,
		afk_timeout: 300,
		verification_level: 0,
		default_message_notifications: 0,
		explicit_content_filter: 0,
		mfa_level: 0,
		premium_tier: 0,
		member_count: memberData.length,
		large: false,
		features: [],
		emojis: [],
		roles: roleData,
		channels: channelDataList,
		threads: threadDataList,
		members: memberData,
		joined_at: new Date().toISOString(),
	}]);

	client.guilds.cache.set(guild.id, guild);

	for (const channel of guild.channels.cache.values()) {
		if (isTextBasedChannel(channel)) {
			patchChannelMethods(client, channel);
		}
	}

	for (const channelDef of server.channels ?? []) {
		const channel = client.channels.cache.get(channelDef.id);
		if (!channel || !isTextBasedChannel(channel)) {
			continue;
		}
		for (const mockMessage of channelDef.messages ?? []) {
			const authorId = mockMessage.authorId ?? MOCK_USER_ID;
			createMockMessage(client, channel, { content: mockMessage.content, author: requireCachedUser(client, authorId, server) });
		}
	}
}

function requireMockUser(usersById: Map<string, MockUser>, userId: string, server: MockServer): MockUser {
	const mockUser = usersById.get(userId);
	if (!mockUser) {
		throw new Error(`Mock server "${server.name}" references unknown user id "${userId}"`);
	}
	return mockUser;
}

function requireCachedUser(client: MockSpacebarClient, userId: Snowflake, server: MockServer): User {
	const user = client.users.cache.get(userId);
	if (!user) {
		throw new Error(`Mock server "${server.name}" references unknown user id "${userId}"`);
	}
	return user;
}

function toApiUserDataFromMock(mockUser: MockUser): Record<string, unknown> {
	const data: Record<string, unknown> = { id: mockUser.id, username: mockUser.username, bot: false };
	if (mockUser.displayName) {
		data.global_name = mockUser.displayName;
	}
	return data;
}