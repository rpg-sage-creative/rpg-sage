import { toLiteral } from "@rsc-tools/dev";
import { hasInternet } from "@rsc-tools/test";
import { Snowflake } from "@rsc-utils/id-utils";
import { captureProcessExit } from "@rsc-utils/logger-utils";
import { Client, IntentsBitField, Message, User } from "discord.js";
import { afterAll, beforeAll, describe, expect, inject, test } from "vitest";
import { CanBeUserIdResolvable, DiscordCache, SupportedGameMessagesChannel, toChannelUrl, toHumanReadable, toMessageUrl, toUserUrl } from "../../build/index.js";

let client!: Client;

let discordCache!: DiscordCache;

let online = false;

const injected: {
	ids: {
		CHANNEL_ID: Snowflake;
		GUILD_ID: Snowflake;
		MESSAGE_ID: Snowflake;
		ROLE_ID: Snowflake;
		SAGE_ID: Snowflake;
		SUPER_USER_ID: Snowflake;
		WEBHOOK_ID: Snowflake;
	},
	intents: IntentsBitField,
	token: string,
} = {
	ids: inject("packages.@rsc-chat.discord-utils.ids" as never),
	intents: inject("packages.@rsc-chat.discord-utils.intents" as never),
	token: inject("packages.@rsc-chat.discord-utils.token" as never),
};

beforeAll(async () => {
	online = await hasInternet();
	if (!online) return;
	captureProcessExit(() => client?.destroy());
	await new Promise((resolve, reject) => {
		client = new Client({ intents:injected.intents });
		client.once("clientReady", async () => resolve(client));
		client.login(injected.token).catch(reject);
	});
	discordCache = await DiscordCache.from(client, injected.ids.GUILD_ID);
});

afterAll(async () => client?.destroy());

describe("DiscordCache", () => {

	const { SAGE_ID, GUILD_ID } = injected.ids;

	test(`setSageId(${toLiteral(SAGE_ID)})`, ({ skip }) => {
		if (!online) skip("TODO: re-run when internet is back");
		DiscordCache.setSageId(SAGE_ID);
		expect(DiscordCache.getSageId()).toBe(SAGE_ID);
	});


	test(`discordCache = await DiscordCache.from(client, ${toLiteral(GUILD_ID)})`, ({ skip }) => {
		if (!online) skip("TODO: re-run when internet is back");
		expect(discordCache).toBeDefined();
		expect(discordCache.guild?.id).toBe(GUILD_ID);
	});

});

describe("humanReadable", () => {
	describe("toHumanReadable", () => {

		const { CHANNEL_ID, GUILD_ID, ROLE_ID, SUPER_USER_ID, WEBHOOK_ID } = injected.ids;

		test(`toHumanReadable(channel)`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const channel = await discordCache.fetchGuildChannel({ channelId:CHANNEL_ID, guildId:GUILD_ID });
			expect(toHumanReadable(channel)).toBe("RPG Sage (Dev)#​pf2e-ic");
		});

		test(`toHumanReadable(guild)`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const guild = await discordCache.fetchGuild(GUILD_ID);
			expect(toHumanReadable(guild)).toBe("RPG Sage (Dev)");
		});

		test(`toHumanReadable(user)`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const user = await discordCache.fetchUser(SUPER_USER_ID);
			expect(toHumanReadable(user)).toBe("@​Randal");
		});

		test(`toHumanReadable(guildMember)`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const guildMember = await discordCache.fetchGuildMember({ user:{id:SUPER_USER_ID}, guildId:GUILD_ID } as CanBeUserIdResolvable);
			expect(toHumanReadable(guildMember)).toBe("@​Randal");
		});

		test(`toHumanReadable(role)`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const role = await discordCache.fetchGuildRole(ROLE_ID);
			expect(toHumanReadable(role)).toBe("RPG Sage (Dev)@​Developer");
		});

		test(`toHumanReadable(webhook)`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			const webhook = await discordCache.fetchWebhook({ channelId:CHANNEL_ID, guildId:GUILD_ID });
			expect(toHumanReadable(webhook)).toBe("@​RPG Sage (Dev)$SageDialogWebhookName");
			expect(webhook?.id).toBe(WEBHOOK_ID);
		});

	});
});

describe("url", () => {

	describe(`toChannelUrl`, () => {

		const { GUILD_ID, CHANNEL_ID, MESSAGE_ID } = injected.ids;

		const CHANNEL_LINK = `https://discord.com/channels/${GUILD_ID}/${CHANNEL_ID}`;

		let channel: SupportedGameMessagesChannel | undefined;

		test(`fetching channel to test: ${toLiteral({ channelId:CHANNEL_ID, guildId:GUILD_ID })}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			channel = await discordCache.fetchGuildChannel({ channelId:CHANNEL_ID, guildId:GUILD_ID });
			expect(channel).toBeDefined();
		});

		test(`toChannelUrl(channel) === channel.url === ${toLiteral(CHANNEL_LINK)}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			expect(toChannelUrl(channel)).toBe(channel?.url);
			expect(toChannelUrl(channel)).toBe(CHANNEL_LINK);
		});

		let message: Message | undefined;

		test(`fetching message to test: ${toLiteral({ channelId:CHANNEL_ID, guildId:GUILD_ID, message:MESSAGE_ID })}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			message = await channel?.messages.fetch({ message:MESSAGE_ID, cache:true, force:true });
			expect(message).toBeDefined();
		});

		test(`toChannelUrl(message) === message.channel.url === ${toLiteral(CHANNEL_LINK)}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			expect(toChannelUrl(message)).toBe(message?.channel?.url);
			expect(toChannelUrl(message)).toBe(CHANNEL_LINK);
		});

	});

	describe(`toMessageUrl`, () => {

		const { GUILD_ID, CHANNEL_ID, MESSAGE_ID } = injected.ids;

		const MESSAGE_LINK = `https://discord.com/channels/${GUILD_ID}/${CHANNEL_ID}/${MESSAGE_ID}`;

		let channel: SupportedGameMessagesChannel | undefined;

		test(`fetching channel to test: ${toLiteral({ channelId:CHANNEL_ID, guildId:GUILD_ID })}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			channel = await discordCache.fetchGuildChannel({ channelId:CHANNEL_ID, guildId:GUILD_ID });
			expect(channel).toBeDefined();
		});

		let message: Message | undefined;

		test(`fetching message to test: ${toLiteral({ channelId:CHANNEL_ID, guildId:GUILD_ID, message:MESSAGE_ID })}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			message = await channel?.messages.fetch({ message:MESSAGE_ID, cache:true, force:true });
			expect(message).toBeDefined();
		});

		test(`toMessageUrl(message) === message.url === ${toLiteral(MESSAGE_LINK)}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			expect(toMessageUrl(message)).toBe(message?.url);
			expect(toMessageUrl(message)).toBe(MESSAGE_LINK);
		});

	});

	describe(`toUserUrl`, () => {

		const { SUPER_USER_ID } = injected.ids;

		const SUPER_USER_LINK = `https://discordapp.com/users/${SUPER_USER_ID}`;

		let user: User | undefined;

		test(`fetching user to test: ${toLiteral(SUPER_USER_ID)}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			user = await discordCache.fetchUser(SUPER_USER_ID);
			expect(user).toBeDefined();
		});

		test(`toUserUrl(user) === ${toLiteral(SUPER_USER_LINK)}`, async ({ skip }) => {
			if (!online) skip("TODO: re-run when internet is back");
			expect(toUserUrl(user)).toBe(SUPER_USER_LINK);
		});

	});

});