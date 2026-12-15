import { fileURLToPath } from "node:url";
import { ChannelType, EmbedBuilder, type Message, type MessageReactionPayload, type PartialMessage } from "@fluxerjs/core";
import { describe, expect, test, vi } from "vitest";
import {
	loadMockData,
	MOCK_BOT_ID,
	MOCK_CHANNEL_ID,
	MOCK_ROLE_ID,
	MOCK_SERVER_ID,
	MOCK_THREAD_ID,
	MOCK_USER_ID,
	MockFluxerClient,
} from "../build/index.js";

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("MockFluxerClient defaults", () => {

	test("always provides @MockFluxerUser, Mock Fluxer Server, @MockFluxerRole, #MockFluxerChannel and #MockFluxerThread", async () => {
		const client = new MockFluxerClient();

		const user = client.users.get(MOCK_USER_ID);
		expect(user?.username).toBe("MockFluxerUser");

		const guild = client.guilds.get(MOCK_SERVER_ID);
		expect(guild?.name).toBe("Mock Fluxer Server");
		expect(guild?.ownerId).toBe(MOCK_USER_ID);

		const role = guild?.roles.get(MOCK_ROLE_ID);
		expect(role?.name).toBe("MockFluxerRole");

		const member = guild?.members.get(MOCK_USER_ID);
		expect(member?.roles.has(MOCK_ROLE_ID)).toBe(true);

		const channel = client.channels.get(MOCK_CHANNEL_ID);
		expect(channel?.name).toBe("MockFluxerChannel");
		expect(channel?.type).toBe(ChannelType.GuildText);

		const thread = client.channels.get(MOCK_THREAD_ID);
		expect(thread?.name).toBe("MockFluxerThread");
		expect(thread?.isThread()).toBe(true);

		await client.destroy();
	});

	test("default channel and thread come with mock messages", async () => {
		const client = new MockFluxerClient();

		const channelMessages = [...client.messagesById.values()].filter(message => message.channelId === MOCK_CHANNEL_ID);
		expect(channelMessages).toHaveLength(2);

		const first = channelMessages[0];
		expect(first.author.id).toBe(MOCK_USER_ID);
		expect(first.guild?.name).toBe("Mock Fluxer Server");
		expect(first.member?.id).toBe(MOCK_USER_ID);

		const threadMessages = [...client.messagesById.values()].filter(message => message.channelId === MOCK_THREAD_ID);
		expect(threadMessages).toHaveLength(1);

		await client.destroy();
	});

	test("mockUser/mockGuild/mockChannel/mockThread getters resolve the defaults", async () => {
		const client = new MockFluxerClient();

		expect(client.mockUser.id).toBe(MOCK_USER_ID);
		expect(client.mockGuild.id).toBe(MOCK_SERVER_ID);
		expect(client.mockChannel.id).toBe(MOCK_CHANNEL_ID);
		expect(client.mockThread.id).toBe(MOCK_THREAD_ID);

		await client.destroy();
	});

	test("the bot is a member of every mock guild so members.me and permission checks work", async () => {
		const client = new MockFluxerClient();

		const me = client.mockGuild.members.me;
		expect(me?.id).toBe(MOCK_BOT_ID);
		expect(me?.roles.has(MOCK_ROLE_ID)).toBe(true);

		const fetchedMe = await client.mockGuild.fetchMe();
		expect(fetchedMe.id).toBe(MOCK_BOT_ID);

		await client.destroy();
	});

});

describe("MockFluxerClient login/destroy/reset", () => {

	test("login() never connects and emits ready", async () => {
		const client = new MockFluxerClient();

		const onReady = vi.fn();
		client.once("ready", onReady);

		const result = await client.login("mock-token");
		await flush();

		expect(result).toBe(client);
		expect(onReady).toHaveBeenCalledOnce();
		expect(client.user?.bot).toBe(true);

		await client.destroy();
	});

	test("login() emits ready then guildCreate for every preloaded guild", async () => {
		const client = new MockFluxerClient();

		const order: string[] = [];
		client.once("ready", () => { order.push("ready"); });
		client.on("guildCreate", guild => { order.push(`guild:${guild.id}`); });

		await client.login();

		expect(order).toEqual(["ready", `guild:${MOCK_SERVER_ID}`]);

		await client.destroy();
	});

	test("login() resolves only after async guildCreate listeners finish", async () => {
		const client = new MockFluxerClient();

		let initialized = false;
		client.on("guildCreate", async () => {
			await new Promise(resolve => setTimeout(resolve, 5));
			initialized = true;
		});

		await client.login();

		expect(initialized).toBe(true);

		await client.destroy();
	});

	test("destroy() clears state and blocks further use", async () => {
		const client = new MockFluxerClient();

		await client.destroy();

		expect(client.user).toBeNull();
		expect(client.guilds.size).toBe(0);
		expect(client.channels.size).toBe(0);
		expect(client.users.size).toBe(0);
		expect(client.messagesById.size).toBe(0);

		await expect(client.invoke("messageCreate", { content: "after destroy" })).rejects.toThrow("destroyed");
	});

	test("reset() discards invoked state but keeps the defaults", async () => {
		const client = new MockFluxerClient();

		const invoked = await client.invoke("messageCreate", { content: "invoked" });
		expect(client.messagesById.size).toBe(4);

		client.reset();

		expect(client.messagesById.size).toBe(3);
		expect(client.users.get(MOCK_USER_ID)).toBeDefined();

		// the invoked message is gone from the channel's raw message cache too
		expect(client.mockChannel.messages.get(invoked.id)).toBeUndefined();

		await client.destroy();
	});

});

describe("MockFluxerClient invoke", () => {

	test("messageCreate creates and emits a message defaulting to @MockFluxerUser in #MockFluxerChannel", async () => {
		const client = new MockFluxerClient();

		let received: Message | undefined;
		client.on("messageCreate", message => { received = message; });

		const message = await client.invoke("messageCreate", { content: "hello" });
		await flush();

		expect(message.content).toBe("hello");
		expect(message.author.id).toBe(MOCK_USER_ID);
		expect(message.channelId).toBe(MOCK_CHANNEL_ID);
		expect(received).toBe(message);

		await client.destroy();
	});

	test("messageCreate resolves authors and channels by id, username, @username, and #name", async () => {
		const client = new MockFluxerClient();

		const byId = await client.invoke("messageCreate", { content: "by id", author: MOCK_USER_ID });
		expect(byId.author.id).toBe(MOCK_USER_ID);

		const byName = await client.invoke("messageCreate", { content: "by name", author: "@MockFluxerUser" });
		expect(byName.author.id).toBe(MOCK_USER_ID);

		const byChannel = await client.invoke("messageCreate", { content: "in thread", channel: "#MockFluxerThread" });
		expect(byChannel.channelId).toBe(MOCK_THREAD_ID);

		await expect(client.invoke("messageCreate", { content: "x", author: "@Nobody" })).rejects.toThrow("Unknown mock user");
		await expect(client.invoke("messageCreate", { content: "x", channel: "#nowhere" })).rejects.toThrow("Unknown mock channel");

		await client.destroy();
	});

	test("messageUpdate emits an old/new pair and syncs the message cache", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "original" });

		let oldContent = "";
		client.on("messageUpdate", old => { if (old) oldContent = old.content; });

		const [oldMessage, newMessage] = await client.invoke("messageUpdate", { message: created.id, content: "edited" });

		expect(oldMessage).not.toBe(newMessage);
		expect(oldContent).toBe("original");
		expect(newMessage.content).toBe("edited");
		expect(newMessage.editedAt).toBeInstanceOf(Date);

		const cached = client.mockChannel.messages.get(created.id);
		expect(cached?.content).toBe("edited");

		await client.destroy();
	});

	test("messageDelete removes the message and emits a PartialMessage payload", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "delete me" });

		let received: PartialMessage | undefined;
		client.on("messageDelete", partial => { received = partial; });

		const partial = await client.invoke("messageDelete", { message: created.id });
		await flush();

		expect(partial.partial).toBe(true);
		expect(partial.id).toBe(created.id);
		expect(partial.content).toBe("delete me");
		expect(partial.authorId).toBe(MOCK_USER_ID);
		expect(received).toBe(partial);

		expect(client.messagesById.has(created.id)).toBe(false);
		expect(client.mockChannel.messages.get(created.id)).toBeUndefined();

		await client.destroy();
	});

	test("messageDeleteBulk deletes by messages or count and emits the gateway payload", async () => {
		const client = new MockFluxerClient();

		const first = await client.invoke("messageCreate", { content: "a" });
		const second = await client.invoke("messageCreate", { content: "b" });

		let receivedIds: string[] | undefined;
		client.on("messageDeleteBulk", payload => { receivedIds = payload.ids; });

		const payload = await client.invoke("messageDeleteBulk", { messages: [first.id, second.id] });
		await flush();

		expect(payload.ids).toEqual([first.id, second.id]);
		expect(payload.channelId).toBe(MOCK_CHANNEL_ID);
		expect(payload.guildId).toBe(MOCK_SERVER_ID);
		expect(payload.channel?.id).toBe(MOCK_CHANNEL_ID);
		expect(payload.messages).toHaveLength(2);
		expect(receivedIds).toEqual([first.id, second.id]);

		const byCount = await client.invoke("messageDeleteBulk", { count: 1 });
		expect(byCount.ids).toHaveLength(1);

		await expect(client.invoke("messageDeleteBulk", {})).rejects.toThrow("requires messages or count");

		await client.destroy();
	});

	test("messageReactionAdd emits a payload and persists on the message's reactions cache", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "react to me" });

		const received: MessageReactionPayload[] = [];
		client.on("messageReactionAdd", payload => { received.push(payload); });

		const payload = await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		await flush();

		expect(received).toHaveLength(1);
		expect(payload.reaction.emoji.name).toBe("🎲");
		expect(payload.reaction.count).toBe(1);
		expect(payload.user.id).toBe(MOCK_USER_ID);
		expect(payload.messageId).toBe(created.id);
		expect(payload.channelId).toBe(MOCK_CHANNEL_ID);
		expect(payload.emoji.name).toBe("🎲");
		expect(payload.userId).toBe(MOCK_USER_ID);
		expect(payload.message).toBe(created);

		expect(created.reactions.cache.get("🎲")).toBe(payload.reaction);

		await client.destroy();
	});

	test("reactions increment and decrement in place", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "count me" });

		await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		const second = await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		expect(second.reaction.count).toBe(2);

		const removed = await client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id });
		expect(removed.reaction.count).toBe(1);
		expect(created.reactions.cache.get("🎲")).toBe(removed.reaction);

		await client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id });
		expect(created.reactions.cache.has("🎲")).toBe(false);

		await expect(client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id })).rejects.toThrow("has no reaction");

		await client.destroy();
	});

	test("custom emoji reactions key on name:id", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "custom emoji" });
		const payload = await client.invoke("messageReactionAdd", { emoji: "<:dice:123456789012345678>", message: created.id });

		expect(payload.reaction.emojiIdentifier).toBe("dice:123456789012345678");
		expect(created.reactions.cache.has("dice:123456789012345678")).toBe(true);

		await client.destroy();
	});

	test("reaction events default to the last message in #MockFluxerChannel", async () => {
		const client = new MockFluxerClient();

		const channelMessages = [...client.messagesById.values()].filter(message => message.channelId === MOCK_CHANNEL_ID);
		const last = channelMessages[channelMessages.length - 1];

		const payload = await client.invoke("messageReactionAdd", { emoji: "✅" });
		expect(payload.messageId).toBe(last.id);

		await client.destroy();
	});

});

describe("MockFluxerClient outbound", () => {

	test("channel.send creates a persisted bot message and emits messageCreate", async () => {
		const client = new MockFluxerClient();

		let received: Message | undefined;
		client.on("messageCreate", message => { if (message.author.bot) received = message; });

		const sent = await client.mockChannel.send("hello from the bot");
		await flush();

		expect(sent.content).toBe("hello from the bot");
		expect(sent.author.bot).toBe(true);
		expect(client.messagesById.get(sent.id)).toBe(sent);
		expect(received).toBe(sent);

		await client.destroy();
	});

	test("channel.send preserves embeds from builders and raw data", async () => {
		const client = new MockFluxerClient();

		const sent = await client.mockChannel.send({
			content: "pick one",
			embeds: [new EmbedBuilder().setTitle("Options").setDescription("Choose wisely")],
		});

		expect(sent.content).toBe("pick one");
		expect(sent.embeds[0].title).toBe("Options");
		expect(sent.embeds[0].description).toBe("Choose wisely");

		await client.destroy();
	});

	test("message.reply sets message_reference and emits messageCreate", async () => {
		const client = new MockFluxerClient();

		const original = await client.invoke("messageCreate", { content: "question" });
		const reply = await original.reply("answer");

		expect(reply.content).toBe("answer");
		expect(reply.messageReference?.messageId).toBe(original.id);
		expect(reply.author.bot).toBe(true);

		await client.destroy();
	});

	test("message.edit updates in place, syncs the cache, and emits messageUpdate", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "before" });

		let oldContent = "";
		client.on("messageUpdate", old => { if (old) oldContent = old.content; });

		const edited = await created.edit({ content: "after" });

		expect(edited).toBe(created);
		expect(created.content).toBe("after");
		expect(oldContent).toBe("before");
		expect(client.mockChannel.messages.get(created.id)?.content).toBe("after");

		await client.destroy();
	});

	test("message.delete removes from caches and emits messageDelete", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "gone" });

		let received: PartialMessage | undefined;
		client.on("messageDelete", partial => { received = partial; });

		await created.delete();
		await flush();

		expect(received?.id).toBe(created.id);
		expect(client.messagesById.has(created.id)).toBe(false);

		await client.destroy();
	});

	test("message.react persists a reaction without emitting", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "react via message" });

		let emitted = false;
		client.on("messageReactionAdd", () => { emitted = true; });

		await created.react("🎲");
		expect(created.reactions.cache.get("🎲")?.count).toBe(1);
		expect(emitted).toBe(false);

		await client.destroy();
	});

	test("message.fetch resolves without touching the API", async () => {
		const client = new MockFluxerClient();

		const created = await client.invoke("messageCreate", { content: "fetch me" });
		const fetched = await created.fetch();
		expect(fetched).toBe(created);

		await client.destroy();
	});

});

describe("MockFluxerClient DMs and webhooks", () => {

	test("user.send creates a DM channel and message, reusing the DM on later sends", async () => {
		const client = new MockFluxerClient();

		let received: Message | undefined;
		client.on("messageCreate", message => { if (message.guildId === null) received = message; });

		const sent = await client.mockUser.send("psst");
		await flush();

		expect(sent.content).toBe("psst");
		expect(sent.author.bot).toBe(true);

		const dm = client.channels.get(sent.channelId);
		expect(dm?.isDM()).toBe(true);
		expect(received).toBe(sent);

		const second = await client.mockUser.send("again");
		expect(second.channelId).toBe(sent.channelId);

		await client.destroy();
	});

	test("user.createDM is cached", async () => {
		const client = new MockFluxerClient();

		const first = await client.mockUser.createDM();
		const second = await client.mockUser.createDM();
		expect(first.id).toBe(second.id);

		await client.destroy();
	});

	test("channel webhooks work offline and post persisted messages", async () => {
		const client = new MockFluxerClient();

		expect(await client.mockChannel.fetchWebhooks()).toHaveLength(0);

		const webhook = await client.mockChannel.createWebhook({ name: "TestHook" });
		expect(webhook.name).toBe("TestHook");
		expect(await client.mockChannel.fetchWebhooks()).toHaveLength(1);

		const message = await webhook.send("hooked", true);
		expect(message?.content).toBe("hooked");
		expect(message?.webhookId).toBe(webhook.id);
		expect(message?.author.username).toBe("TestHook");

		const quiet = await webhook.send("no wait");
		expect(quiet).toBeUndefined();

		await client.destroy();
	});

});

describe("MockFluxerClient safety", () => {

	test("unpatched REST calls throw instead of hitting the network", async () => {
		const client = new MockFluxerClient();

		await expect(client.rest.get("/anything")).rejects.toThrow("REST GET is disabled");
		await expect(client.rest.post("/anything", {})).rejects.toThrow("REST POST is disabled");

		await client.destroy();
	});

	test("users.fetch creates unknown users offline", async () => {
		const client = new MockFluxerClient();

		const user = await client.users.fetch("999");
		expect(user.username).toBe("MockUser999");
		expect(client.users.get("999")).toBe(user);

		await client.destroy();
	});

	test("guild.fetchMember resolves cached members and rejects unknown ones", async () => {
		const client = new MockFluxerClient();

		expect((await client.mockGuild.fetchMember(MOCK_USER_ID)).id).toBe(MOCK_USER_ID);
		await expect(client.mockGuild.fetchMember("999")).rejects.toThrow("Unknown mock member");

		await client.destroy();
	});

});

describe("loadMockData", () => {

	test("returns defaults when the file does not exist", () => {
		const data = loadMockData("./does-not-exist.json");
		expect(data.users?.some(user => user.username === "MockFluxerUser")).toBe(true);
		expect(data.servers?.some(server => server.name === "Mock Fluxer Server")).toBe(true);
	});

	test("merges file data over the defaults", async () => {
		const fixturePath = fileURLToPath(new URL("./fixtures/custom-mock-data.json", import.meta.url));
		const client = new MockFluxerClient({ dataPath: fixturePath });

		expect(client.users.get(MOCK_USER_ID)).toBeDefined();
		expect(client.guilds.get(MOCK_SERVER_ID)?.name).toBe("Mock Fluxer Server");

		const jane = client.users.get("6000000000000000001");
		expect(jane?.username).toBe("JaneDoe");
		expect(jane?.globalName).toBe("Jane");

		const janeServer = client.guilds.get("7000000000000000001");
		expect(janeServer?.name).toBe("Jane's Server");
		expect(janeServer?.ownerId).toBe("6000000000000000001");
		expect(janeServer?.roles.get("8000000000000000001")?.name).toBe("JaneRole");
		expect(janeServer?.members.get("6000000000000000002")).toBeDefined();

		const janeChannel = client.channels.get("9000000000000000001");
		expect(janeChannel?.name).toBe("jane-channel");

		const message = await client.invoke("messageCreate", { content: "hi jane", author: "JaneDoe", channel: "#jane-channel" });
		expect(message.author.username).toBe("JaneDoe");
		expect(message.channel?.name).toBe("jane-channel");

		await client.destroy();
	});

});