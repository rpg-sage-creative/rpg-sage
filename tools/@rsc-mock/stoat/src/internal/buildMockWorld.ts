import { Permission, type Server, type User } from "stoat.js";
import type { Channel as APIChannel, MemberCompositeKey, Server as APIServer, User as APIUser } from "stoat-api";
import { MOCK_BOT_ID, MOCK_BOT_USERNAME, MOCK_USER_ID } from "../mockData/defaultMockData.js";
import type { MockServer, MockStoatData, MockUser } from "../mockData/types.js";
import type { MockStoatClient } from "../MockStoatClient.js";
import { createMockMessage, patchChannelDeleteMessages, patchChannelFetchMessage, patchChannelSendMessage } from "./messages.js";
import { patchUserOpenDM, patchUsersFetch } from "./users.js";
import { executeMockWebhook, patchChannelWebhookMethods, RE_WEBHOOK_EXECUTE } from "./webhooks.js";

/** The system user UserCollection pre-creates; restored by clearWorld so reset() matches a fresh client. */
export const SYSTEM_USER_ID = "0".repeat(26);

/** Every safe permission as a number, for mock role allow-bits (stoat keys permissions on bigint bits). */
const GRANT_ALL_SAFE = Number(Permission.GrantAllSafe);

/**
 * Builds the mock world on the client: bot user, users, servers (with roles/channels/members),
 * and pre-existing messages. Clears any previous in-memory state first. Never touches the live API:
 * every REST method on `client.api` is replaced with a rejecting stub (webhook execute excepted).
 */
export function buildMockWorld(client: MockStoatClient, data: MockStoatData): void {
	clearWorld(client);

	patchRestStub(client);
	patchChannelsGetOrCreate(client);
	patchUsersFetch(client);

	// the bot user is always present, even before login()
	const botUser = client.users.getOrCreate(MOCK_BOT_ID, {
		_id: MOCK_BOT_ID,
		username: MOCK_BOT_USERNAME,
		discriminator: "0000",
		online: true,
		relationship: "User",
		// privileged users are granted every safe permission (see stoat.js's calculatePermission)
		privileged: true,
		bot: { owner: MOCK_USER_ID },
	});
	client.user = botUser;

	const usersById = new Map<string, MockUser>((data.users ?? []).map(user => [user.id, user]));
	for (const mockUser of data.users ?? []) {
		const user = client.users.getOrCreate(mockUser.id, toApiUserDataFromMock(mockUser));
		patchUserOpenDM(client, user);
	}

	for (const server of data.servers ?? []) {
		buildServer(client, server, usersById);
	}
}

/** Removes every object from the client's collections and registries, restoring the fresh-client baseline. */
export function clearWorld(client: MockStoatClient): void {
	for (const id of [...client.messages.keys()]) {
		client.messages.delete(id);
	}
	for (const id of [...client.channelWebhooks.keys()]) {
		client.channelWebhooks.delete(id);
	}
	for (const id of [...client.channels.keys()]) {
		client.channels.delete(id);
	}
	for (const id of [...client.servers.keys()]) {
		client.servers.delete(id);
	}
	for (const key of [...client.serverMembers.keys()]) {
		client.serverMembers.delete(key);
	}
	for (const id of [...client.users.keys()]) {
		client.users.delete(id);
	}

	client.messagesById.clear();
	client.webhooksByChannel.clear();
	client.user = undefined;

	client.users.getOrCreate(SYSTEM_USER_ID, {
		_id: SYSTEM_USER_ID,
		username: "Revolt",
		discriminator: "0000",
		online: true,
		relationship: "None",
	});
}

function buildServer(client: MockStoatClient, server: MockServer, usersById: Map<string, MockUser>): void {
	const ownerId = server.ownerId ?? MOCK_USER_ID;

	// stoat roles are a map of role id → role data
	const roles: NonNullable<APIServer["roles"]> = {};
	for (const role of server.roles ?? []) {
		roles[role.id] = {
			name: role.name,
			permissions: { a: role.permissions ?? GRANT_ALL_SAFE, d: 0 },
			...(role.colour !== undefined ? { colour: role.colour } : {}),
			hoist: role.hoist ?? false,
			rank: role.rank ?? 0,
		};
	}

	patchServerMethods(client.servers.getOrCreate(server.id, {
		_id: server.id,
		owner: ownerId,
		name: server.name,
		channels: (server.channels ?? []).map(channel => channel.id),
		default_permissions: 0,
		roles,
	}));

	for (const channelDef of server.channels ?? []) {
		const data: APIChannel = {
			_id: channelDef.id,
			channel_type: "TextChannel",
			name: channelDef.name,
			server: server.id,
		};
		client.channels.getOrCreate(channelDef.id, data);
	}

	for (const member of server.members ?? []) {
		requireMockUser(usersById, member.userId, server);
		const id: MemberCompositeKey = { server: server.id, user: member.userId };
		client.serverMembers.getOrCreate(id, {
			_id: id,
			joined_at: new Date().toISOString(),
			roles: member.roles ?? [],
			...(member.nick !== undefined ? { nickname: member.nick } : {}),
		});
	}

	// the bot is a member of every mock server so `server.member` and permission checks work
	const botUser = client.user;
	if (botUser) {
		const id: MemberCompositeKey = { server: server.id, user: botUser.id };
		client.serverMembers.getOrCreate(id, {
			_id: id,
			joined_at: new Date().toISOString(),
			roles: (server.roles ?? []).map(role => role.id),
		});
	}

	for (const channelDef of server.channels ?? []) {
		const channel = client.channels.get(channelDef.id);
		if (!channel) {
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

/** Patches the server member lookups that would otherwise call REST, resolving from the mock world instead. */
function patchServerMethods(server: Server): void {
	server.fetchMember = (async (user: User | string) => {
		const userId = typeof user === "string" ? user : user.id;
		const member = server.getMember(userId);
		if (!member) {
			throw new Error(`Unknown mock member ${userId} in server "${server.name}"`);
		}
		return member;
	}) as typeof server.fetchMember;
}

function requireCachedUser(client: MockStoatClient, userId: string, server: MockServer): User {
	const user = client.users.get(userId);
	if (!user) {
		throw new Error(`Mock server "${server.name}" references unknown user id "${userId}"`);
	}
	return user;
}

function toApiUserDataFromMock(mockUser: MockUser): APIUser {
	const data: APIUser = {
		_id: mockUser.id,
		username: mockUser.username,
		discriminator: "0000",
		online: true,
		relationship: "None",
	};
	if (mockUser.displayName) {
		data.display_name = mockUser.displayName;
	}
	return data;
}

/** Replaces every REST method with a rejecting stub so unpatched code paths fail fast instead of hitting the network. */
function patchRestStub(client: MockStoatClient): void {
	const api = client.api as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
	for (const method of ["req", "get", "post", "put", "patch", "delete"]) {
		api[method] = async (...args: unknown[]) => {
			if (method === "post" && typeof args[0] === "string" && RE_WEBHOOK_EXECUTE.test(args[0])) {
				return executeMockWebhook(client, args[0], args[1]);
			}
			throw new Error(`MockStoatClient: REST ${method.toUpperCase()} is disabled — the mock never touches the live API`);
		};
	}
}

/** Wraps ChannelCollection.getOrCreate so every channel — initial, DM, or otherwise — gets its REST-touching methods patched. */
function patchChannelsGetOrCreate(client: MockStoatClient): void {
	const collection = client.channels;
	const originalGetOrCreate = collection.getOrCreate.bind(collection);
	collection.getOrCreate = ((id: string, data: APIChannel, isNew?: boolean) => {
		const channel = originalGetOrCreate(id, data, isNew);
		patchChannelSendMessage(client, channel);
		patchChannelFetchMessage(client, channel);
		patchChannelDeleteMessages(client, channel);
		patchChannelWebhookMethods(client, channel);
		return channel;
	}) as typeof collection.getOrCreate;
}