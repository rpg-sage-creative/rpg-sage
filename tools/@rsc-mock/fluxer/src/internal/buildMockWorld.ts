import { Channel, ClientUser, Guild, GuildChannel, GuildMember, PermissionFlags, User } from "@fluxerjs/core";
import { ChannelType, type APIChannel, type APIGuildMember, type APIRole, type APIUserPartial } from "@fluxerjs/types";
import { MOCK_BOT_ID, MOCK_BOT_USERNAME, MOCK_USER_ID } from "../mockData/defaultMockData.js";
import type { MockFluxerData, MockServer, MockUser } from "../mockData/types.js";
import type { MockFluxerClient } from "../MockFluxerClient.js";
import { createMockMessage, isMockTextChannel, patchChannelsFetchMessage, patchChannelManagerSend } from "./messages.js";
import { patchUserSend, patchUsersFetch } from "./users.js";
import { patchChannelWebhookMethods } from "./webhooks.js";

/**
 * Builds the mock world on the client: bot user, users, servers (with roles/channels/threads/members),
 * and pre-existing messages. Clears any previous in-memory state first. Never touches the live API:
 * every REST method on `client.rest` is replaced with a rejecting stub.
 */
export function buildMockWorld(client: MockFluxerClient, data: MockFluxerData): void {
	const cachedChannelIds = [...client.channels.keys()];

	client.messagesById.clear();
	client.webhooksByChannel.clear();
	client.guilds.clear();
	client.channels.clear();
	client.users.clear();

	// drop raw message cache entries so reset() cannot resurrect messages from a previous world
	for (const channelId of cachedChannelIds) {
		client.clearMessageCache(channelId);
	}

	patchRestStub(client);
	patchChannelManagerSend(client);
	patchChannelsFetchMessage(client);
	patchUsersFetch(client);

	// the bot user is always present, even before login()
	const botUser = new ClientUser(client, { id: MOCK_BOT_ID, username: MOCK_BOT_USERNAME, discriminator: "0", global_name: null, avatar: null, avatar_color: null, flags: 0, bot: true });
	client.user = botUser;
	client.users.set(botUser.id, botUser);

	const usersById = new Map<string, MockUser>((data.users ?? []).map(user => [user.id, user]));
	for (const mockUser of data.users ?? []) {
		const user = new User(client, toApiUserDataFromMock(mockUser));
		client.users.set(user.id, user);
		patchUserSend(client, user);
	}

	for (const server of data.servers ?? []) {
		buildGuild(client, server, usersById);
	}
}

function buildGuild(client: MockFluxerClient, server: MockServer, usersById: Map<string, MockUser>): void {
	const ownerId = server.ownerId ?? MOCK_USER_ID;

	const roleData: APIRole[] = (server.roles ?? []).map((role, index) => ({
		id: role.id,
		name: role.name,
		color: 0,
		position: index + 1,
		permissions: PermissionFlags.Administrator.toString(),
		hoist: false,
		mentionable: true,
		unicode_emoji: null,
		icon: null,
	}));

	const guild = new Guild(client, {
		id: server.id,
		name: server.name,
		owner_id: ownerId,
		roles: roleData,
	});
	guild.partial = false;
	client.guilds.set(guild.id, guild);
	patchGuildMethods(guild);

	let textChannelPosition = 0;
	for (const channelDef of server.channels ?? []) {
		const isThread = channelDef.type === "thread";
		const channelData: APIChannel = {
			id: channelDef.id,
			name: channelDef.name,
			type: isThread ? ChannelType.PublicThread : ChannelType.GuildText,
			guild_id: server.id,
			parent_id: channelDef.parentChannelId ?? null,
		};
		if (isThread) {
			channelData.thread_metadata = {
				archived: false,
				auto_archive_duration: 1440,
				archive_timestamp: new Date().toISOString(),
				locked: false,
				create_timestamp: new Date().toISOString(),
			};
		} else {
			channelData.position = textChannelPosition++;
		}

		const channel = Channel.from(client, channelData);
		client.channels.set(channel.id, channel);
		guild.channels.set(channel.id, channel);

		if (channel instanceof GuildChannel) {
			patchChannelWebhookMethods(client, channel);
		}
	}

	for (const member of server.members ?? []) {
		const memberData: APIGuildMember = {
			user: toApiUserDataFromMock(requireMockUser(usersById, member.userId, server)),
			roles: member.roles ?? [],
			nick: member.nick ?? null,
			joined_at: new Date().toISOString(),
			mute: false,
			deaf: false,
		};
		const guildMember = new GuildMember(client, memberData, guild);
		guild.members.set(guildMember.id, guildMember);
	}

	// the bot is a member of every mock guild so `guild.members.me` and permission checks work
	const botUser = client.user;
	if (botUser) {
		const botMember = new GuildMember(client, {
			user: { id: botUser.id, username: botUser.username, discriminator: "0", global_name: null, avatar: null, avatar_color: null, flags: 0, bot: true },
			roles: roleData.map(role => role.id),
			nick: null,
			joined_at: new Date().toISOString(),
			mute: false,
			deaf: false,
		}, guild);
		guild.members.set(botMember.id, botMember);
	}
	guild.memberCount = guild.members.size;

	for (const channelDef of server.channels ?? []) {
		const channel = client.channels.get(channelDef.id);
		if (!channel || !isMockTextChannel(channel)) {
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

function requireCachedUser(client: MockFluxerClient, userId: string, server: MockServer): User {
	const user = client.users.get(userId);
	if (!user) {
		throw new Error(`Mock server "${server.name}" references unknown user id "${userId}"`);
	}
	return user;
}

function toApiUserDataFromMock(mockUser: MockUser): APIUserPartial {
	const data: APIUserPartial = { id: mockUser.id, username: mockUser.username, discriminator: "0", global_name: null, avatar: null, avatar_color: null, flags: 0 };
	if (mockUser.displayName) {
		data.global_name = mockUser.displayName;
	}
	return data;
}

/** Replaces every REST method with a rejecting stub so unpatched code paths fail fast instead of hitting the network. */
function patchRestStub(client: MockFluxerClient): void {
	const rest = client.rest as unknown as Record<string, unknown>;
	for (const method of ["get", "post", "put", "patch", "delete"]) {
		rest[method] = async () => {
			throw new Error(`MockFluxerClient: REST ${method.toUpperCase()} is disabled — the mock never touches the live API`);
		};
	}
}

/** Patches the guild member lookups that would otherwise call REST, resolving from the mock world instead. */
function patchGuildMethods(guild: Guild): void {
	guild.fetchMember = (async (userId: string) => {
		const member = guild.members.get(userId);
		if (!member) {
			throw new Error(`Unknown mock member ${userId} in guild "${guild.name}"`);
		}
		return member;
	}) as typeof guild.fetchMember;

	guild.fetchMe = (async () => {
		const me = guild.members.me;
		if (!me) {
			throw new Error(`Mock bot is not a member of guild "${guild.name}"`);
		}
		return me;
	}) as typeof guild.fetchMe;
}