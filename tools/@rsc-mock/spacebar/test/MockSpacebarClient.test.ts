import { fileURLToPath } from "node:url";
import { AutocompleteInteraction, ButtonInteraction, ChannelType, ChatInputCommandInteraction, Message, MessageType, ModalSubmitInteraction, PartialMessage, StringSelectMenuInteraction, type Guild, type GuildMemberRoleManager, type OmitPartialGroupDMChannel, type Snowflake, type TextChannel } from "discord.js";
import { describe, expect, test, vi } from "vitest";
import {
	getAutocompleteResponse,
	getShownModal,
	MOCK_CHANNEL_ID,
	MOCK_ROLE_ID,
	MOCK_SERVER_ID,
	MOCK_THREAD_ID,
	MOCK_USER_ID,
	MockSpacebarClient,
	loadMockData,
} from "../build/index.js";

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("MockSpacebarClient defaults", () => {

	test("always provides @MockSpacebarUser, Mock Spacebar Server, @MockSpacebarRole, #MockSpacebarChannel and #MockSpacebarThread", async () => {
		const client = new MockSpacebarClient();

		const user = client.users.cache.get(MOCK_USER_ID);
		expect(user?.username).toBe("MockSpacebarUser");
		expect(user?.displayName).toBe("MockSpacebarUser");

		const guild = client.guilds.cache.get(MOCK_SERVER_ID);
		expect(guild?.name).toBe("Mock Spacebar Server");
		expect(guild?.ownerId).toBe(MOCK_USER_ID);

		const role = guild?.roles.cache.get(MOCK_ROLE_ID);
		expect(role?.name).toBe("MockSpacebarRole");

		const member = guild?.members.cache.get(MOCK_USER_ID);
		expect(member?.roles.cache.has(MOCK_ROLE_ID)).toBe(true);

		const channel = client.channels.cache.get(MOCK_CHANNEL_ID) as TextChannel | undefined;
		expect(channel?.name).toBe("MockSpacebarChannel");
		expect(channel?.type).toBe(ChannelType.GuildText);

		const thread = client.channels.cache.get(MOCK_THREAD_ID) as TextChannel | undefined;
		expect(thread?.name).toBe("MockSpacebarThread");
		expect(thread?.isThread()).toBe(true);

		await client.destroy();
	});

	test("default channel and thread come with mock messages", async () => {
		const client = new MockSpacebarClient();

		expect(client.mockChannel.messages.cache.size).toBeGreaterThan(0);
		expect(client.mockThread.messages.cache.size).toBeGreaterThan(0);

		const message = client.mockChannel.messages.cache.first();
		expect(message?.author.id).toBe(MOCK_USER_ID);
		expect(message?.guild?.name).toBe("Mock Spacebar Server");
		expect(message?.member?.id).toBe(MOCK_USER_ID);

		await client.destroy();
	});

	test("mockUser/mockGuild/mockChannel/mockThread getters resolve the defaults", async () => {
		const client = new MockSpacebarClient();

		expect(client.mockUser.id).toBe(MOCK_USER_ID);
		expect(client.mockGuild.id).toBe(MOCK_SERVER_ID);
		expect(client.mockChannel.id).toBe(MOCK_CHANNEL_ID);
		expect(client.mockThread.id).toBe(MOCK_THREAD_ID);

		await client.destroy();
	});

});

describe("MockSpacebarClient login/destroy", () => {

	test("login() never connects and emits clientReady", async () => {
		const client = new MockSpacebarClient();

		const onReady = vi.fn();
		client.once("clientReady", onReady);

		const token = await client.login("mock-token");
		await flush();

		expect(token).toBe("mock-token");
		expect(onReady).toHaveBeenCalledOnce();
		expect(client.user?.bot).toBe(true);

		await client.destroy();
	});

	test("login() emits clientReady then guildCreate for every preloaded guild", async () => {
		const client = new MockSpacebarClient();

		const order: string[] = [];
		const guilds: Guild[] = [];
		client.once("clientReady", () => { order.push("ready"); });
		client.on("guildCreate", guild => { order.push(`guild:${guild.id}`); guilds.push(guild); });

		await client.login("mock-token");

		expect(order).toEqual(["ready", `guild:${MOCK_SERVER_ID}`]);
		expect(guilds[0]).toBe(client.guilds.cache.get(MOCK_SERVER_ID));

		await client.destroy();
	});

	test("login() resolves only after async guildCreate listeners finish", async () => {
		const client = new MockSpacebarClient();

		let initialized = false;
		client.on("guildCreate", async () => {
			await new Promise(resolve => setTimeout(resolve, 5));
			initialized = true;
		});

		await client.login("mock-token");

		expect(initialized).toBe(true);

		await client.destroy();
	});

	test("login() rejects when a lifecycle listener throws", async () => {
		const client = new MockSpacebarClient();

		client.once("clientReady", () => {
			throw new Error("ready failed");
		});

		await expect(client.login("mock-token")).rejects.toThrow("ready failed");

		await client.destroy();
	});

	test("destroy() clears all in-memory state and listeners", async () => {
		const client = new MockSpacebarClient();
		await client.login("mock-token");
		await flush();

		const onMessage = vi.fn();
		client.on("messageCreate", onMessage);
		await client.invoke("messageCreate", { content: "temp" });

		await client.destroy();

		expect(client.messagesById.size).toBe(0);
		expect(client.users.cache.size).toBe(0);
		expect(client.guilds.cache.size).toBe(0);
		expect(client.channels.cache.size).toBe(0);

		await expect(client.invoke("messageCreate", { content: "after shutdown" })).rejects.toThrow("destroyed");
	});

});

describe("MockSpacebarClient invoke", () => {

	test("messageCreate emits a Message built from minimal data and persists it", async () => {
		const client = new MockSpacebarClient();

		const received: OmitPartialGroupDMChannel<Message>[] = [];
		client.on("messageCreate", message => { received.push(message); });

		const before = Date.now();
		const message = await client.invoke("messageCreate", { content: "!sage-help" });
		await flush();

		expect(received).toHaveLength(1);
		expect(received[0]).toBe(message);
		expect(message.content).toBe("!sage-help");
		expect(message.type).toBe(MessageType.Default);
		expect(message.author.id).toBe(MOCK_USER_ID);
		expect(message.channel.id).toBe(MOCK_CHANNEL_ID);

		// timestamps are autogenerated from the snowflake id
		expect(message.createdTimestamp).toBeGreaterThanOrEqual(before);
		expect(message.createdTimestamp).toBeLessThanOrEqual(Date.now());

		// persisted in the channel cache and the client registry
		expect(client.mockChannel.messages.cache.get(message.id)).toBe(message);
		expect(client.messagesById.get(message.id)).toBe(message);

		await client.destroy();
	});

	test("messageCreate accepts author/channel references by id, username, @username and #name", async () => {
		const client = new MockSpacebarClient();

		const byName = await client.invoke("messageCreate", { content: "a", author: "MockSpacebarUser", channel: "#MockSpacebarChannel" });
		expect(byName.author.username).toBe("MockSpacebarUser");

		const byMention = await client.invoke("messageCreate", { content: "b", author: "@MockSpacebarUser" });
		expect(byMention.author.id).toBe(MOCK_USER_ID);

		const inThread = await client.invoke("messageCreate", { content: "c", channel: MOCK_THREAD_ID });
		expect(inThread.channel.id).toBe(MOCK_THREAD_ID);

		await expect(client.invoke("messageCreate", { content: "d", author: "@Nobody" })).rejects.toThrow("Unknown mock user");
		await expect(client.invoke("messageCreate", { content: "e", channel: "#nope" })).rejects.toThrow("Unknown mock channel");

		await client.destroy();
	});

	test("messageUpdate emits distinct old/new messages and updates content", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "before" });

		const received: [OmitPartialGroupDMChannel<Message | PartialMessage>, OmitPartialGroupDMChannel<Message>][] = [];
		client.on("messageUpdate", (oldMessage, newMessage) => { received.push([oldMessage, newMessage]); });

		const [oldMessage, newMessage] = await client.invoke("messageUpdate", { message: created.id, content: "after" });
		await flush();

		expect(received).toHaveLength(1);
		expect(oldMessage).not.toBe(newMessage);
		expect(oldMessage.content).toBe("before");
		expect(newMessage.content).toBe("after");
		expect(created.editedTimestamp).not.toBeNull();

		await client.destroy();
	});

	test("messageDelete emits the message and removes it from the caches", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "delete me" });

		const received: OmitPartialGroupDMChannel<Message | PartialMessage>[] = [];
		client.on("messageDelete", message => { received.push(message); });

		const deleted = await client.invoke("messageDelete", { message: created.id });
		await flush();

		expect(received).toHaveLength(1);
		expect(deleted.id).toBe(created.id);
		expect(client.messagesById.has(created.id)).toBe(false);
		expect(client.mockChannel.messages.cache.has(created.id)).toBe(false);

		await client.destroy();
	});

	test("messageDeleteBulk removes the given messages and emits a Collection", async () => {
		const client = new MockSpacebarClient();

		const first = await client.invoke("messageCreate", { content: "bulk 1" });
		const second = await client.invoke("messageCreate", { content: "bulk 2" });
		const keeper = await client.invoke("messageCreate", { content: "keep me" });

		let receivedSize = 0;
		let receivedFirstId: Snowflake | undefined;
		client.on("messageDeleteBulk", messages => {
			receivedSize = messages.size;
			receivedFirstId = messages.first()?.id;
		});

		const deleted = await client.invoke("messageDeleteBulk", { messages: [first.id, second.id] });

		expect(deleted.size).toBe(2);
		expect(receivedSize).toBe(2);
		expect(receivedFirstId).toBe(first.id);

		expect(client.messagesById.has(first.id)).toBe(false);
		expect(client.messagesById.has(second.id)).toBe(false);
		expect(client.mockChannel.messages.cache.has(first.id)).toBe(false);
		expect(client.mockChannel.messages.cache.get(keeper.id)).toBe(keeper);

		await client.destroy();
	});

	test("messageDeleteBulk with count removes the most recent messages in the channel", async () => {
		const client = new MockSpacebarClient();

		const before = client.mockChannel.messages.cache.size;
		const oldest = client.mockChannel.messages.cache.first();

		const deleted = await client.invoke("messageDeleteBulk", { count: 1 });

		expect(deleted.size).toBe(1);
		expect(client.mockChannel.messages.cache.size).toBe(before - 1);
		expect(client.mockChannel.messages.cache.get(oldest?.id ?? "")).toBeDefined();

		await client.destroy();
	});

	test("messageDeleteBulk requires messages or count", async () => {
		const client = new MockSpacebarClient();

		await expect(client.invoke("messageDeleteBulk", {})).rejects.toThrow("requires messages or count");

		await client.destroy();
	});

	test("messageReactionAdd emits (reaction, user) and persists the reaction on the message", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "react to me" });

		const received: [Message | PartialMessage, unknown][] = [];
		client.on("messageReactionAdd", (reaction, user) => { received.push([reaction.message, user]); });

		const [reaction, user] = await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		await flush();

		expect(received).toHaveLength(1);
		expect(received[0][0]).toBe(created);
		expect(user.id).toBe(MOCK_USER_ID);
		expect(reaction.emoji.name).toBe("🎲");
		expect(reaction.count).toBe(1);

		// persisted on the message's reactions cache
		expect(created.reactions.cache.get("🎲")).toBe(reaction);

		await client.destroy();
	});

	test("reactions increment and decrement in place", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "count me" });

		await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		const [second] = await client.invoke("messageReactionAdd", { emoji: "🎲", message: created.id });
		expect(second.count).toBe(2);

		const [removed] = await client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id });
		expect(removed.count).toBe(1);
		expect(created.reactions.cache.get("🎲")).toBe(removed);

		await client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id });
		expect(created.reactions.cache.has("🎲")).toBe(false);

		await expect(client.invoke("messageReactionRemove", { emoji: "🎲", message: created.id })).rejects.toThrow("has no reaction");

		await client.destroy();
	});

	test("reaction events default to the last message in #MockSpacebarChannel", async () => {
		const client = new MockSpacebarClient();

		const lastBefore = client.mockChannel.messages.cache.last();
		const [reaction] = await client.invoke("messageReactionAdd", { emoji: "✅" });
		expect(reaction.message.id).toBe(lastBefore?.id);

		await client.destroy();
	});

	test("reset() discards invoked state but keeps the defaults", async () => {
		const client = new MockSpacebarClient();

		await client.invoke("messageCreate", { content: "invoked" });
		expect(client.messagesById.size).toBeGreaterThan(2);

		client.reset();

		expect(client.messagesById.size).toBe(3);
		expect(client.mockChannel.messages.cache.size).toBe(2);
		expect(client.users.cache.get(MOCK_USER_ID)).toBeDefined();

		await client.destroy();
	});

});

describe("MockSpacebarClient outbound", () => {

	test("channel.send creates a persisted bot message without touching the API", async () => {
		const client = new MockSpacebarClient();

		const sent = await client.mockChannel.send("hello from the bot");
		expect(sent.content).toBe("hello from the bot");
		expect(sent.author?.bot).toBe(true);
		expect(client.mockChannel.messages.cache.get(sent.id)).toBe(sent);

		await client.destroy();
	});

	test("channel.send preserves embeds and components", async () => {
		const client = new MockSpacebarClient();

		const sent = await client.mockChannel.send({
			content: "pick one",
			embeds: [{ title: "Options" }],
			components: [{ type: 1, components: [{ type: 2, style: 1, label: "Yes", custom_id: "vote|yes" }] }],
		});

		expect(sent.content).toBe("pick one");
		expect(sent.embeds[0].title).toBe("Options");
		expect(sent.components.length).toBe(1);

		const button = sent.resolveComponent("vote|yes") as { label?: string; customId?: string } | null;
		expect(button?.label).toBe("Yes");
		expect(button?.customId).toBe("vote|yes");

		await client.destroy();
	});

	test("interaction reply preserves embeds and components", async () => {
		const client = new MockSpacebarClient();

		client.on("interactionCreate", async i => {
			if (i.isCommand()) {
				await i.reply({
					content: "choose",
					embeds: [{ title: "Menu" }],
					components: [{ type: 1, components: [{ type: 3, custom_id: "menu|1", options: [{ label: "A", value: "a" }] }] }],
				});
			}
		});

		await client.invoke("interactionCreate", { commandName: "menu" });

		const sent = client.mockChannel.messages.cache.last();
		expect(sent?.content).toBe("choose");
		expect(sent?.embeds[0].title).toBe("Menu");
		expect(sent?.resolveComponent("menu|1")).not.toBeNull();

		await client.destroy();
	});

	test("interaction update replaces components on the original message", async () => {
		const client = new MockSpacebarClient();

		const withButton = await client.mockChannel.send({
			content: "pick one",
			components: [{ type: 1, components: [{ type: 2, style: 1, label: "Yes", custom_id: "vote|yes" }] }],
		});

		let interaction: ButtonInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isButton()) interaction = i as ButtonInteraction; });

		await client.invoke("interactionCreate", { customId: "vote|yes", message: withButton.id });
		const button = interaction as ButtonInteraction;

		expect(button.message?.resolveComponent("vote|yes")).not.toBeNull();

		await button.update({ components: [] });

		expect(button.message?.resolveComponent("vote|yes")).toBeNull();
		expect(button.message?.content).toBe("pick one");

		await client.destroy();
	});

	test("message.fetch resolves without touching the API", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "fetch me" });
		const fetched = await created.fetch();
		expect(fetched).toBe(created);

		await client.destroy();
	});

	test("message.react persists a reaction without touching the API", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "react via message" });
		await created.react("🎲");
		expect(created.reactions.cache.get("🎲")?.count).toBe(1);

		await client.destroy();
	});

});

describe("MockSpacebarClient response flows", () => {

	test("a handler response sent via channel.send is observable after await invoke", async () => {
		const client = new MockSpacebarClient();

		let responseMessage: Message | undefined;
		client.on("messageCreate", msg => {
			if (msg.content !== "!sage-help") responseMessage = msg;
		});

		// simulate a command handler that posts a response
		client.on("messageCreate", async msg => {
			if (msg.content === "!sage-help") {
				await client.mockChannel.send("Here is the help!");
			}
		});

		await client.invoke("messageCreate", { content: "!sage-help" });

		expect(responseMessage).toBeDefined();
		expect((responseMessage as Message).content).toBe("Here is the help!");

		await client.destroy();
	});

	test("a handler response sent via webhook (dialog post) is observable after await invoke", async () => {
		const client = new MockSpacebarClient();

		let responseMessage: Message | undefined;
		client.on("messageCreate", msg => {
			if (msg.webhookId) responseMessage = msg;
		});

		client.on("messageCreate", async msg => {
			if (msg.content === "!sage-dialog") {
				const webhook = await client.mockChannel.createWebhook({ name: "dialog" });
				await webhook.send({ content: "a dialog post", username: "Character Name" });
			}
		});

		await client.invoke("messageCreate", { content: "!sage-dialog" });

		expect(responseMessage).toBeDefined();
		const response = responseMessage as Message;
		expect(response.content).toBe("a dialog post");
		expect(response.author?.username).toBe("Character Name");

		await client.destroy();
	});

	test("invoke awaits once listeners exactly once", async () => {
		const client = new MockSpacebarClient();

		const spy = vi.fn();
		client.once("messageCreate", spy);

		await client.invoke("messageCreate", { content: "a" });
		await client.invoke("messageCreate", { content: "b" });

		expect(spy).toHaveBeenCalledOnce();

		await client.destroy();
	});

	test("invoke rejects when a listener rejects", async () => {
		const client = new MockSpacebarClient();

		client.on("messageCreate", async () => {
			throw new Error("handler failed");
		});

		await expect(client.invoke("messageCreate", { content: "x" })).rejects.toThrow("handler failed");

		await client.destroy();
	});

	test("message.edit emits messageUpdate and message.delete emits messageDelete", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "original" });

		const updates: [OmitPartialGroupDMChannel<Message | PartialMessage>, OmitPartialGroupDMChannel<Message>][] = [];
		client.on("messageUpdate", (oldMessage, newMessage) => { updates.push([oldMessage, newMessage]); });

		const deletes: OmitPartialGroupDMChannel<Message | PartialMessage>[] = [];
		client.on("messageDelete", message => { deletes.push(message); });

		await created.edit("edited");
		expect(updates).toHaveLength(1);
		expect(updates[0][0].content).toBe("original");
		expect(updates[0][1].content).toBe("edited");

		await created.delete();
		expect(deletes).toHaveLength(1);
		expect(client.messagesById.has(created.id)).toBe(false);

		await client.destroy();
	});

	test("message.reply emits messageCreate", async () => {
		const client = new MockSpacebarClient();

		const created = await client.invoke("messageCreate", { content: "question" });

		const received: Message[] = [];
		client.on("messageCreate", msg => { if (msg.content === "answer") received.push(msg); });

		await created.reply("answer");
		expect(received).toHaveLength(1);

		await client.destroy();
	});

});

describe("MockSpacebarClient webhooks", () => {

	test("fetchWebhooks starts empty and createWebhook persists per channel", async () => {
		const client = new MockSpacebarClient();

		expect((await client.mockChannel.fetchWebhooks()).size).toBe(0);

		const webhook = await client.mockChannel.createWebhook({ name: "dialog" });
		expect(webhook.name).toBe("dialog");

		const webhooks = await client.mockChannel.fetchWebhooks();
		expect(webhooks.size).toBe(1);
		expect(webhooks.get(webhook.id)).toBe(webhook);

		await client.destroy();
	});

	test("webhook.send persists the message with webhookId and emits messageCreate", async () => {
		const client = new MockSpacebarClient();

		const received: Message[] = [];
		client.on("messageCreate", msg => { if (msg.webhookId) received.push(msg); });

		const webhook = await client.mockChannel.createWebhook({ name: "dialog" });
		const sent = await webhook.send({ content: "posted as dialog", username: "Sage" });

		expect(sent.content).toBe("posted as dialog");
		expect(sent.webhookId).toBe(webhook.id);
		expect(sent.author?.username).toBe("Sage");
		expect(received).toHaveLength(1);
		expect(client.mockChannel.messages.cache.get(sent.id)).toBe(sent);

		await client.destroy();
	});

	test("webhooks are discarded on reset", async () => {
		const client = new MockSpacebarClient();

		await client.mockChannel.createWebhook({ name: "dialog" });
		expect(client.webhooksByChannel.get(MOCK_CHANNEL_ID)?.length).toBe(1);

		client.reset();
		expect(client.webhooksByChannel.size).toBe(0);

		await client.destroy();
	});

});

describe("MockSpacebarClient users", () => {

	test("users.fetch resolves from cache or creates without the API", async () => {
		const client = new MockSpacebarClient();

		const existing = await client.users.fetch(MOCK_USER_ID);
		expect(existing.id).toBe(MOCK_USER_ID);

		const created = await client.users.fetch("9999999999999999999");
		expect(created.id).toBe("9999999999999999999");
		expect(client.users.cache.get("9999999999999999999")).toBe(created);

		await client.destroy();
	});

	test("user.send creates a DM message without the API and reuses the DM channel", async () => {
		const client = new MockSpacebarClient();

		const user = await client.users.fetch("9999999999999999999");
		const message = await user.send("hello dm");

		expect(message.content).toBe("hello dm");
		expect(message.channel.type).toBe(ChannelType.DM);
		expect(message.author?.id).toBe(client.user?.id);

		const again = await user.send("again");
		expect(again.channel.id).toBe(message.channel.id);

		await client.destroy();
	});

});

describe("MockSpacebarClient interactions", () => {

	test("commandName produces a ChatInputCommandInteraction with resolved context", async () => {
		const client = new MockSpacebarClient();

		let interaction: ChatInputCommandInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isCommand()) interaction = i as ChatInputCommandInteraction; });

		await client.invoke("interactionCreate", { commandName: "help" });

		expect(interaction).toBeDefined();
		const cmd = interaction as ChatInputCommandInteraction;
		expect(cmd.commandName).toBe("help");
		expect(cmd.isChatInputCommand()).toBe(true);
		expect(cmd.user.id).toBe(MOCK_USER_ID);
		expect(cmd.channel?.id).toBe(MOCK_CHANNEL_ID);
		expect(cmd.guild?.id).toBe(MOCK_SERVER_ID);
		expect(cmd.inGuild()).toBe(true);
		expect((cmd.member?.roles as GuildMemberRoleManager | undefined)?.cache.has(MOCK_ROLE_ID)).toBe(true);

		await client.destroy();
	});

	test("slash command options are readable through the resolver", async () => {
		const client = new MockSpacebarClient();

		let interaction: ChatInputCommandInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isCommand()) interaction = i as ChatInputCommandInteraction; });

		await client.invoke("interactionCreate", { commandName: "wealth", options: [{ name: "amount", value: "100" }] });

		expect((interaction as ChatInputCommandInteraction).options.getString("amount")).toBe("100");

		await client.destroy();
	});

	test("a focused option produces an AutocompleteInteraction with a working getFocused", async () => {
		const client = new MockSpacebarClient();

		let interaction: AutocompleteInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isAutocomplete()) interaction = i as AutocompleteInteraction; });

		await client.invoke("interactionCreate", {
			commandName: "sheet",
			options: [
				{ name: "query", value: "te", focused: true },
				{ name: "system", value: "pf2e" },
			],
		});

		expect(interaction).toBeDefined();
		const autocomplete = interaction as AutocompleteInteraction;
		expect(autocomplete.commandName).toBe("sheet");
		expect(autocomplete.isAutocomplete()).toBe(true);
		expect(autocomplete.options.getFocused()).toBe("te");
		expect(autocomplete.user.id).toBe(MOCK_USER_ID);
		expect(autocomplete.channel?.id).toBe(MOCK_CHANNEL_ID);

		await client.destroy();
	});

	test("autocomplete respond records choices and marks the interaction responded", async () => {
		const client = new MockSpacebarClient();

		let interaction: AutocompleteInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isAutocomplete()) interaction = i as AutocompleteInteraction; });

		await client.invoke("interactionCreate", { commandName: "sheet", options: [{ name: "query", value: "te", focused: true }] });
		const autocomplete = interaction as AutocompleteInteraction;

		expect(autocomplete.responded).toBe(false);
		await autocomplete.respond([{ name: "Test Sheet", value: "test-sheet" }]);

		expect(autocomplete.responded).toBe(true);
		expect(getAutocompleteResponse(autocomplete)).toEqual([{ name: "Test Sheet", value: "test-sheet" }]);

		await expect(autocomplete.respond([{ name: "again", value: "again" }])).rejects.toThrow("already responded");

		await client.destroy();
	});

	test("an autocomplete handler response is recorded after await invoke", async () => {
		const client = new MockSpacebarClient();

		let interaction: AutocompleteInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isAutocomplete()) interaction = i as AutocompleteInteraction; });

		client.on("interactionCreate", async i => {
			if (i.isAutocomplete()) {
				const focused = String(i.options.getFocused()).toLowerCase();
				await i.respond([{ name: `match-${focused}`, value: focused }]);
			}
		});

		await client.invoke("interactionCreate", { commandName: "sheet", options: [{ name: "query", value: "Te", focused: true }] });

		expect(interaction).toBeDefined();
		expect(getAutocompleteResponse(interaction as AutocompleteInteraction)).toEqual([{ name: "match-te", value: "te" }]);

		await client.destroy();
	});

	test("customId produces a ButtonInteraction attached to the last channel message", async () => {
		const client = new MockSpacebarClient();

		let interaction: ButtonInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isButton()) interaction = i as ButtonInteraction; });

		const lastMessage = client.mockChannel.messages.cache.last();
		await client.invoke("interactionCreate", { customId: "prompt|123|accept" });

		expect(interaction).toBeDefined();
		const button = interaction as ButtonInteraction;
		expect(button.customId).toBe("prompt|123|accept");
		expect(button.message?.id).toBe(lastMessage?.id);

		await client.destroy();
	});

	test("customId with values produces a StringSelectMenuInteraction", async () => {
		const client = new MockSpacebarClient();

		let interaction: StringSelectMenuInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isAnySelectMenu()) interaction = i as StringSelectMenuInteraction; });

		await client.invoke("interactionCreate", { customId: "sheet|123|select", values: ["abc"] });

		expect(interaction).toBeDefined();
		const select = interaction as StringSelectMenuInteraction;
		expect(select.customId).toBe("sheet|123|select");
		expect(select.values).toEqual(["abc"]);

		await client.destroy();
	});

	test("customId with modalValues produces a ModalSubmitInteraction with readable fields", async () => {
		const client = new MockSpacebarClient();

		let interaction: ModalSubmitInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isModalSubmit()) interaction = i as ModalSubmitInteraction; });

		await client.invoke("interactionCreate", { customId: "charForm|123|submit", modalValues: { name: "Foo", level: "5" } });

		expect(interaction).toBeDefined();
		const modal = interaction as ModalSubmitInteraction;
		expect(modal.customId).toBe("charForm|123|submit");
		expect(modal.fields.getTextInputValue("name")).toBe("Foo");
		expect(modal.fields.getTextInputValue("level")).toBe("5");

		await client.destroy();
	});

	test("invoke requires a commandName or customId", async () => {
		const client = new MockSpacebarClient();
		await expect(client.invoke("interactionCreate", {})).rejects.toThrow("requires a commandName or customId");
		await client.destroy();
	});

	test("a handler reply to a slash command is observable after await invoke", async () => {
		const client = new MockSpacebarClient();

		let responseMessage: Message | undefined;
		client.on("messageCreate", msg => {
			if (msg.content !== "/help") responseMessage = msg;
		});

		client.on("interactionCreate", async i => {
			if (i.isCommand()) {
				await i.reply({ content: "Help text", embeds: [{ title: "Sage Help" }] });
			}
		});

		await client.invoke("interactionCreate", { commandName: "help" });

		expect(responseMessage).toBeDefined();
		const response = responseMessage as Message;
		expect(response.content).toBe("Help text");
		expect(response.embeds[0].title).toBe("Sage Help");
		expect(client.mockChannel.messages.cache.has(response.id)).toBe(true);

		await client.destroy();
	});

	test("reply sets replied, followUp adds another message, double reply throws", async () => {
		const client = new MockSpacebarClient();

		let interaction: ChatInputCommandInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isCommand()) interaction = i as ChatInputCommandInteraction; });

		const created: Message[] = [];
		client.on("messageCreate", msg => { if (msg.author?.bot) created.push(msg); });

		await client.invoke("interactionCreate", { commandName: "help" });
		const cmd = interaction as ChatInputCommandInteraction;

		await cmd.reply("first");
		expect(cmd.replied).toBe(true);

		const followUp = await cmd.followUp("second");
		expect(followUp.content).toBe("second");
		expect(created).toHaveLength(2);

		await expect(cmd.reply("third")).rejects.toThrow("already been responded to");

		await client.destroy();
	});

	test("deferReply + fetchReply + editReply work without the API", async () => {
		const client = new MockSpacebarClient();

		let interaction: ChatInputCommandInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isCommand()) interaction = i as ChatInputCommandInteraction; });

		const updates: [OmitPartialGroupDMChannel<Message | PartialMessage>, OmitPartialGroupDMChannel<Message>][] = [];
		client.on("messageUpdate", (oldMessage, newMessage) => { updates.push([oldMessage, newMessage]); });

		await client.invoke("interactionCreate", { commandName: "slow" });
		const cmd = interaction as ChatInputCommandInteraction;

		const deferred = await cmd.deferReply({ fetchReply: true });
		expect(cmd.deferred).toBe(true);
		expect((deferred as Message).content).toBe("");

		const fetched = await cmd.fetchReply();
		expect(fetched).toBe(deferred);

		await cmd.editReply("done");
		expect((fetched as Message).content).toBe("done");
		expect(updates).toHaveLength(1);

		await client.destroy();
	});

	test("update() on a button interaction edits the original message and emits messageUpdate", async () => {
		const client = new MockSpacebarClient();

		let interaction: ButtonInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isButton()) interaction = i as ButtonInteraction; });

		const updates: [OmitPartialGroupDMChannel<Message | PartialMessage>, OmitPartialGroupDMChannel<Message>][] = [];
		client.on("messageUpdate", (oldMessage, newMessage) => { updates.push([oldMessage, newMessage]); });

		await client.invoke("interactionCreate", { customId: "map|123|action" });
		const button = interaction as ButtonInteraction;
		const original = button.message as Message;

		await button.update({ content: "updated map" });

		expect(original.content).toBe("updated map");
		expect(button.replied).toBe(true);
		expect(updates).toHaveLength(1);
		expect(updates[0][0].content).not.toBe("updated map");

		await client.destroy();
	});

	test("showModal records the modal and marks the interaction replied", async () => {
		const client = new MockSpacebarClient();

		let interaction: ButtonInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isButton()) interaction = i as ButtonInteraction; });

		await client.invoke("interactionCreate", { customId: "macro|123|edit" });
		const button = interaction as ButtonInteraction;

		await button.showModal({ customId: "editMacro", title: "Edit Macro", components: [] });

		expect(getShownModal(button)).toEqual({ customId: "editMacro", title: "Edit Macro", components: [] });
		expect(button.replied).toBe(true);

		await client.destroy();
	});

	test("interaction user and channel references are honored", async () => {
		const client = new MockSpacebarClient();

		let interaction: ChatInputCommandInteraction | undefined;
		client.on("interactionCreate", i => { if (i.isCommand()) interaction = i as ChatInputCommandInteraction; });

		await client.invoke("interactionCreate", { commandName: "help", user: "@MockSpacebarUser", channel: "#MockSpacebarThread" });

		expect(interaction?.channel?.id).toBe(MOCK_THREAD_ID);
		expect(interaction?.user.id).toBe(MOCK_USER_ID);

		await client.destroy();
	});

});

describe("loadMockData", () => {

	test("returns defaults when the file does not exist", () => {
		const data = loadMockData("./does-not-exist.json");
		expect(data.users?.some(user => user.username === "MockSpacebarUser")).toBe(true);
		expect(data.servers?.some(server => server.name === "Mock Spacebar Server")).toBe(true);
	});

	test("merges file data over the defaults", async () => {
		const fixturePath = fileURLToPath(new URL("./fixtures/custom-mock-data.json", import.meta.url));
		const client = new MockSpacebarClient({ dataPath: fixturePath });

		// defaults still exist
		expect(client.users.cache.get(MOCK_USER_ID)).toBeDefined();
		expect(client.guilds.cache.get(MOCK_SERVER_ID)?.name).toBe("Mock Spacebar Server");

		// file data exists
		const jane = client.users.cache.get("6000000000000000001");
		expect(jane?.username).toBe("JaneDoe");
		expect(jane?.displayName).toBe("Jane");

		const janeServer = client.guilds.cache.get("7000000000000000001");
		expect(janeServer?.name).toBe("Jane's Server");
		expect(janeServer?.ownerId).toBe("6000000000000000001");
		expect(janeServer?.roles.cache.get("8000000000000000001")?.name).toBe("JaneRole");
		expect(janeServer?.members.cache.get("6000000000000000002")).toBeDefined();

		const janeChannel = client.channels.cache.get("9000000000000000001") as TextChannel | undefined;
		expect(janeChannel?.name).toBe("jane-channel");
		expect(janeChannel?.messages.cache.first()?.content).toBe("hello from jane's server");

		// invoke can target the file data
		const message = await client.invoke("messageCreate", { content: "hi jane", author: "JaneDoe", channel: "#jane-channel" });
		expect(message.author.username).toBe("JaneDoe");
		expect(message.channel.name).toBe("jane-channel");

		await client.destroy();
	});

});