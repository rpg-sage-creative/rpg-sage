import { fileURLToPath } from "node:url";
import type { Message, TextEmbed } from "stoat.js";
import { describe, expect, test, vi } from "vitest";
import {
	loadMockData,
	MOCK_BOT_ID,
	MOCK_CHANNEL_ID,
	MOCK_ROLE_ID,
	MOCK_SERVER_ID,
	MOCK_USER_ID,
	type MockMessageSnapshot,
	MockStoatClient,
} from "../build/index.js";

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("MockStoatClient defaults", () => {

	test("always provides @MockStoatUser, Mock Stoat Server, @MockStoatRole and #MockStoatChannel", async () => {
		const client = new MockStoatClient();

		const user = client.users.get(MOCK_USER_ID);
		expect(user?.username).toBe("MockStoatUser");

		const server = client.servers.get(MOCK_SERVER_ID);
		expect(server?.name).toBe("Mock Stoat Server");
		expect(server?.ownerId).toBe(MOCK_USER_ID);

		const role = server?.roles.get(MOCK_ROLE_ID);
		expect(role?.name).toBe("MockStoatRole");

		const member = client.serverMembers.getByKey({ server: MOCK_SERVER_ID, user: MOCK_USER_ID });
		expect(member?.roles).toContain(MOCK_ROLE_ID);

		const channel = client.channels.get(MOCK_CHANNEL_ID);
		expect(channel?.name).toBe("MockStoatChannel");
		expect(channel?.type).toBe("TextChannel");

		await client.destroy();
	});

	test("default channel comes with mock messages", async () => {
		const client = new MockStoatClient();

		const channelMessages = [...client.messagesById.values()].filter(message => message.channelId === MOCK_CHANNEL_ID);
		expect(channelMessages).toHaveLength(2);

		const first = channelMessages[0];
		expect(first.author?.id).toBe(MOCK_USER_ID);
		expect(first.server?.name).toBe("Mock Stoat Server");
		expect(first.member?.id.user).toBe(MOCK_USER_ID);

		await client.destroy();
	});

	test("mockUser/mockServer/mockChannel getters resolve the defaults", async () => {
		const client = new MockStoatClient();

		expect(client.mockUser.id).toBe(MOCK_USER_ID);
		expect(client.mockServer.id).toBe(MOCK_SERVER_ID);
		expect(client.mockChannel.id).toBe(MOCK_CHANNEL_ID);

		await client.destroy();
	});

	test("the bot is a member of every mock server so server.member and permission checks work", async () => {
		const client = new MockStoatClient();

		const me = client.mockServer.member;
		expect(me?.id.user).toBe(MOCK_BOT_ID);
		expect(me?.roles).toContain(MOCK_ROLE_ID);

		const fetchedMe = await client.mockServer.fetchMember(MOCK_BOT_ID);
		expect(fetchedMe.id.user).toBe(MOCK_BOT_ID);

		expect(client.mockChannel.havePermission("SendMessage")).toBe(true);

		await client.destroy();
	});

});

describe("MockStoatClient loginBot/destroy/reset", () => {

	test("loginBot() never connects and emits ready", async () => {
		const client = new MockStoatClient();

		const onReady = vi.fn();
		client.once("ready", onReady);

		await client.loginBot("mock-token");
		await flush();

		expect(onReady).toHaveBeenCalledOnce();
		expect(client.ready()).toBe(true);
		expect(client.user?.bot).toBeTruthy();

		await client.destroy();
	});

	test("loginBot() resolves only after async ready listeners finish", async () => {
		const client = new MockStoatClient();

		let initialized = false;
		client.on("ready", async () => {
			await new Promise(resolve => setTimeout(resolve, 5));
			initialized = true;
		});

		await client.loginBot();

		expect(initialized).toBe(true);

		await client.destroy();
	});

	test("loginBot() surfaces listener errors as rejections", async () => {
		const client = new MockStoatClient();

		client.on("ready", () => {
			throw new Error("ready listener failed");
		});

		await expect(client.loginBot()).rejects.toThrow("ready listener failed");

		await client.destroy();
	});

	test("destroy() clears state and blocks further use", async () => {
		const client = new MockStoatClient();

		await client.destroy();

		expect(client.user).toBeUndefined();
		expect(client.servers.size()).toBe(0);
		expect(client.channels.size()).toBe(0);
		expect(client.users.size()).toBe(0);
		expect(client.messages.size()).toBe(0);

		await expect(client.invoke("messageCreate", { content: "after destroy" })).rejects.toThrow("destroyed");
	});

	test("reset() discards invoked state but keeps the defaults", async () => {
		const client = new MockStoatClient();

		const invoked = await client.invoke("messageCreate", { content: "invoked" });
		expect(client.messages.size()).toBe(3);

		client.reset();

		expect(client.messages.size()).toBe(2);
		expect(client.users.get(MOCK_USER_ID)).toBeDefined();

		// the invoked message is gone from the collection too
		expect(client.messages.get(invoked.id)).toBeUndefined();

		await client.destroy();
	});

});

describe("MockStoatClient invoke", () => {

	test("messageCreate creates and emits a message defaulting to @MockStoatUser in #MockStoatChannel", async () => {
		const client = new MockStoatClient();

		let received: Message | undefined;
		client.on("messageCreate", message => { received = message; });

		const message = await client.invoke("messageCreate", { content: "hello" });
		await flush();

		expect(message.content).toBe("hello");
		expect(message.author?.id).toBe(MOCK_USER_ID);
		expect(message.channelId).toBe(MOCK_CHANNEL_ID);
		expect(received).toBe(message);

		await client.destroy();
	});

	test("messageCreate resolves authors and channels by id, username, @username, and #name", async () => {
		const client = new MockStoatClient();

		const byId = await client.invoke("messageCreate", { content: "by id", author: MOCK_USER_ID });
		expect(byId.author?.id).toBe(MOCK_USER_ID);

		const byName = await client.invoke("messageCreate", { content: "by name", author: "@MockStoatUser" });
		expect(byName.author?.id).toBe(MOCK_USER_ID);

		const byChannel = await client.invoke("messageCreate", { content: "by channel", channel: MOCK_CHANNEL_ID });
		expect(byChannel.channelId).toBe(MOCK_CHANNEL_ID);

		await expect(client.invoke("messageCreate", { content: "x", author: "@Nobody" })).rejects.toThrow("Unknown mock user");
		await expect(client.invoke("messageCreate", { content: "x", channel: "#nowhere" })).rejects.toThrow("Unknown mock channel");

		await client.destroy();
	});

	test("messageUpdate emits a new/previous pair and updates the store", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "original" });

		let previousContent = "";
		client.on("messageUpdate", (_message, previous) => { previousContent = previous.content ?? ""; });

		const [newMessage, previous] = await client.invoke("messageUpdate", { message: created.id, content: "edited" });

		expect(newMessage).not.toBe(previous);
		expect(previousContent).toBe("original");
		expect(previous.content).toBe("original");
		expect(newMessage.content).toBe("edited");
		expect(newMessage.editedAt).toBeInstanceOf(Date);

		await client.destroy();
	});

	test("messageDelete removes the message and emits its hydrated snapshot", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "delete me" });

		let received: MockMessageSnapshot | undefined;
		client.on("messageDelete", snapshot => { received = snapshot; });

		const snapshot = await client.invoke("messageDelete", { message: created.id });
		await flush();

		expect(snapshot.content).toBe("delete me");
		expect(received).toBe(snapshot);

		expect(client.messages.has(created.id)).toBe(false);
		expect(client.messagesById.has(created.id)).toBe(false);

		await client.destroy();
	});

	test("messageDeleteBulk deletes by messages or count and emits snapshots + channel", async () => {
		const client = new MockStoatClient();

		const first = await client.invoke("messageCreate", { content: "a" });
		const second = await client.invoke("messageCreate", { content: "b" });

		let receivedIds: string[] | undefined;
		client.on("messageDeleteBulk", (messages, channel) => {
			receivedIds = messages.map(snapshot => snapshot.id);
			expect(channel?.id).toBe(MOCK_CHANNEL_ID);
		});

		const [snapshots] = await client.invoke("messageDeleteBulk", { messages: [first.id, second.id] });
		await flush();

		expect(snapshots.map(snapshot => snapshot.id)).toEqual([first.id, second.id]);
		expect(receivedIds).toEqual([first.id, second.id]);

		const [byCount] = await client.invoke("messageDeleteBulk", { count: 1 });
		expect(byCount).toHaveLength(1);

		await expect(client.invoke("messageDeleteBulk", {})).rejects.toThrow("requires messages or count");

		await client.destroy();
	});

	test("messageReactionAdd emits (message, userId, emoji) and persists on the reactions map", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "react to me" });

		const received: Array<[string, string, string]> = [];
		client.on("messageReactionAdd", (message, userId, emoji) => { received.push([message.id, userId, emoji]); });

		const message = await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		await flush();

		expect(received).toHaveLength(1);
		expect(received[0]).toEqual([created.id, MOCK_USER_ID, "🎲"]);
		expect(message.reactions.get("🎲")?.has(MOCK_USER_ID)).toBe(true);

		await client.destroy();
	});

	test("reactions track multiple users and remove cleanly", async () => {
		const fixturePath = fileURLToPath(new URL("./fixtures/custom-mock-data.json", import.meta.url));
		const client = new MockStoatClient({ dataPath: fixturePath });

		const created = await client.invoke("messageCreate", { content: "count me" });
		await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id, user: "JaneDoe" });

		expect(created.reactions.get("🎲")?.size).toBe(2);

		const removed = await client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id, user: "JaneDoe" });
		expect(removed.reactions.get("🎲")?.size).toBe(1);

		await client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id });
		expect(created.reactions.has("🎲")).toBe(false);

		await expect(client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id })).rejects.toThrow("has no reaction");

		await client.destroy();
	});

	test("messageReactionRemoveEmoji strips the whole emoji", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "strip me" });
		await client.invoke("messageReactionAdd", { emoji: "✅", message: created.id });

		let receivedEmoji = "";
		client.on("messageReactionRemoveEmoji", (_message, emoji) => { receivedEmoji = emoji; });

		const message = await client.invoke("messageReactionRemoveEmoji", { emoji: "✅", message: created.id });

		expect(message.reactions.has("✅")).toBe(false);
		expect(receivedEmoji).toBe("✅");

		await expect(client.invoke("messageReactionRemoveEmoji", { emoji: "✅", message: created.id })).rejects.toThrow("has no reaction");

		await client.destroy();
	});

	test("duplicate reaction add rejects", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "dup me" });
		await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });

		await expect(client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id })).rejects.toThrow("already has a reaction");

		await client.destroy();
	});

	test("reaction events default to the last message in #MockStoatChannel", async () => {
		const client = new MockStoatClient();

		const channelMessages = [...client.messagesById.values()].filter(message => message.channelId === MOCK_CHANNEL_ID);
		const last = channelMessages[channelMessages.length - 1];

		const message = await client.invoke("messageReactionAdd", { emoji: "✅" });
		expect(message.id).toBe(last.id);

		await client.destroy();
	});

});

describe("MockStoatClient outbound", () => {

	test("channel.sendMessage creates a persisted bot message and emits messageCreate", async () => {
		const client = new MockStoatClient();

		let received: Message | undefined;
		client.on("messageCreate", message => { if (message.author?.bot) received = message; });

		const sent = await client.mockChannel.sendMessage("hello from the bot");
		await flush();

		expect(sent.content).toBe("hello from the bot");
		expect(sent.author?.bot).toBeTruthy();
		expect(client.messages.get(sent.id)).toBe(sent);
		expect(received).toBe(sent);

		await client.destroy();
	});

	test("channel.sendMessage preserves embeds as Text embeds", async () => {
		const client = new MockStoatClient();

		const sent = await client.mockChannel.sendMessage({
			content: "pick one",
			embeds: [{ title: "Options", description: "Choose wisely" }],
		});

		expect(sent.content).toBe("pick one");
		const embed = sent.embeds?.[0];
		expect(embed?.type).toBe("Text");
		expect((embed as TextEmbed).title).toBe("Options");
		expect((embed as TextEmbed).description).toBe("Choose wisely");

		await client.destroy();
	});

	test("message.reply sets replies and emits messageCreate", async () => {
		const client = new MockStoatClient();

		const original = await client.invoke("messageCreate", { content: "question" });
		const reply = await original.reply("answer");

		expect(reply?.content).toBe("answer");
		expect(reply?.replyIds).toEqual([original.id]);
		expect(reply?.author?.bot).toBeTruthy();

		await client.destroy();
	});

	test("message.edit updates in place and emits messageUpdate", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "before" });

		let previousContent = "";
		client.on("messageUpdate", (_message, previous) => { previousContent = previous.content ?? ""; });

		await created.edit({ content: "after" });
		await flush();

		expect(created.content).toBe("after");
		expect(previousContent).toBe("before");
		expect(client.messages.getUnderlyingObject(created.id).content).toBe("after");

		await client.destroy();
	});

	test("message.delete removes from collections and emits messageDelete", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "gone" });

		let received: MockMessageSnapshot | undefined;
		client.on("messageDelete", snapshot => { received = snapshot; });

		await created.delete();
		await flush();

		expect(received?.content).toBe("gone");
		expect(client.messages.has(created.id)).toBe(false);

		await client.destroy();
	});

	test("message.react persists a reaction as the bot user and emits", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "react via message" });

		let emitted = false;
		client.on("messageReactionAdd", () => { emitted = true; });

		await created.react("🎯");
		expect(created.reactions.get("🎯")?.has(MOCK_BOT_ID)).toBe(true);
		expect(emitted).toBe(true);

		await created.unreact("🎯");
		expect(created.reactions.has("🎯")).toBe(false);

		await client.destroy();
	});

	test("channel.fetchMessage resolves from the registry", async () => {
		const client = new MockStoatClient();

		const created = await client.invoke("messageCreate", { content: "fetch me" });
		const fetched = await client.mockChannel.fetchMessage(created.id);
		expect(fetched).toBe(created);

		await expect(client.mockChannel.fetchMessage("nope")).rejects.toThrow("Unknown Message");

		await client.destroy();
	});

});

describe("MockStoatClient DMs and webhooks", () => {

	test("user.openDM creates a DM channel and message, reusing the DM on later calls", async () => {
		const client = new MockStoatClient();

		let received: Message | undefined;
		client.on("messageCreate", message => { if (message.channel?.type === "DirectMessage") received = message; });

		const dm = await client.mockUser.openDM();
		expect(dm.type).toBe("DirectMessage");
		expect(dm.recipient?.id).toBe(MOCK_USER_ID);

		const sent = await dm.sendMessage("psst");
		await flush();

		expect(sent.content).toBe("psst");
		expect(received).toBe(sent);

		const second = await client.mockUser.openDM();
		expect(second.id).toBe(dm.id);

		await client.destroy();
	});

	test("channel webhooks work offline and post persisted messages", async () => {
		const client = new MockStoatClient();

		expect(await client.mockChannel.fetchWebhooks()).toHaveLength(0);

		const webhook = await client.mockChannel.createWebhook("TestHook");
		expect(webhook.name).toBe("TestHook");
		expect(await client.mockChannel.fetchWebhooks()).toHaveLength(1);

		let hookMessage: Message | undefined;
		client.on("messageCreate", message => { if (message.webhook) hookMessage = message; });

		const response = await client.api.post(`/webhooks/${webhook.id}/mock-token`, { content: "hooked" });
		await flush();

		expect(response._id).toBe(hookMessage?.id);
		expect(hookMessage?.content).toBe("hooked");
		expect(hookMessage?.username).toBe("TestHook");

		await client.destroy();
	});

});

describe("MockStoatClient safety", () => {

	test("unpatched REST calls throw instead of hitting the network", async () => {
		const client = new MockStoatClient();

		await expect(client.api.get("/anything" as never)).rejects.toThrow("REST GET is disabled");
		await expect(client.api.post("/anything" as never, {})).rejects.toThrow("REST POST is disabled");
		await expect(client.api.put("/anything" as never)).rejects.toThrow("REST PUT is disabled");
		await expect(client.api.patch("/anything" as never, {})).rejects.toThrow("REST PATCH is disabled");
		await expect(client.api.delete("/anything" as never)).rejects.toThrow("REST DELETE is disabled");

		await client.destroy();
	});

	test("users.fetch creates unknown users offline", async () => {
		const client = new MockStoatClient();

		const user = await client.users.fetch("999");
		expect(user.username).toBe("MockUser999");
		expect(client.users.get("999")).toBe(user);

		await client.destroy();
	});

	test("server.fetchMember resolves cached members and rejects unknown ones", async () => {
		const client = new MockStoatClient();

		expect((await client.mockServer.fetchMember(MOCK_USER_ID)).id.user).toBe(MOCK_USER_ID);
		await expect(client.mockServer.fetchMember("999")).rejects.toThrow("Unknown mock member");

		await client.destroy();
	});

});

describe("loadMockData", () => {

	test("returns defaults when the file does not exist", () => {
		const data = loadMockData("./does-not-exist.json");
		expect(data.users?.some(user => user.username === "MockStoatUser")).toBe(true);
		expect(data.servers?.some(server => server.name === "Mock Stoat Server")).toBe(true);
	});

	test("merges file data over the defaults", async () => {
		const fixturePath = fileURLToPath(new URL("./fixtures/custom-mock-data.json", import.meta.url));
		const client = new MockStoatClient({ dataPath: fixturePath });

		expect(client.users.get(MOCK_USER_ID)).toBeDefined();
		expect(client.servers.get(MOCK_SERVER_ID)?.name).toBe("Mock Stoat Server");

		const jane = client.users.get("01HK153X00JANE0000000000A1");
		expect(jane?.username).toBe("JaneDoe");
		expect(jane?.displayName).toBe("Jane");

		const janeServer = client.servers.get("01HK153X00JANE0000000000B1");
		expect(janeServer?.name).toBe("Jane's Server");
		expect(janeServer?.ownerId).toBe("01HK153X00JANE0000000000A1");
		expect(janeServer?.roles.get("01HK153X00JANE0000000000C1")?.name).toBe("JaneRole");
		expect(client.serverMembers.getByKey({ server: "01HK153X00JANE0000000000B1", user: "01HK153X00JANE0000000000A2" })).toBeDefined();

		const janeChannel = client.channels.get("01HK153X00JANE0000000000D1");
		expect(janeChannel?.name).toBe("jane-channel");

		const message = await client.invoke("messageCreate", { content: "hi jane", author: "JaneDoe", channel: "#jane-channel" });
		expect(message.author?.username).toBe("JaneDoe");
		expect(message.channel?.name).toBe("jane-channel");

		await client.destroy();
	});

});