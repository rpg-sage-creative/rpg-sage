import { User, Webhook, type GuildChannel, type WebhookSendOptions } from "@fluxerjs/core";
import { WebhookType, type APIWebhook } from "@fluxerjs/types";
import type { MockFluxerClient } from "../MockFluxerClient.js";
import { createMockMessage, generateSnowflake, isMockTextChannel, normalizeEmbeds, toApiUserData, type MockTextChannel } from "./messages.js";

/** Creates a webhook for the channel, persists it in the client registry, and patches its send. */
export function createMockWebhook(client: MockFluxerClient, channel: GuildChannel, options?: { name: string; avatar?: string | null }): Webhook {
	const botUser = client.user;
	if (!botUser) {
		throw new Error("MockFluxerClient has no bot user");
	}
	if (!isMockTextChannel(channel)) {
		throw new Error("Mock webhooks can only post in text channels, threads, or DMs");
	}

	const id = generateSnowflake();
	const data: APIWebhook = {
		id,
		guild_id: channel.guildId ?? "",
		channel_id: channel.id,
		name: options?.name ?? "MockWebhook",
		avatar: options?.avatar ?? null,
		token: "mock-token",
		user: toApiUserData(botUser),
		type: WebhookType.Incoming,
	};
	const webhook = new Webhook(client, data);

	const webhooks = client.webhooksByChannel.get(channel.id) ?? [];
	webhooks.push(webhook);
	client.webhooksByChannel.set(channel.id, webhooks);

	patchWebhookSend(client, webhook, channel as MockTextChannel);
	return webhook;
}

/** Patches Webhook.send so dialog-style posts create a persisted message and emit "messageCreate". */
function patchWebhookSend(client: MockFluxerClient, webhook: Webhook, channel: MockTextChannel): void {
	webhook.send = (async (options?: string | WebhookSendOptions, wait?: boolean) => {
		const payload: { content?: string; embeds?: unknown[]; username?: string } = typeof options === "string" ? { content: options } : options ?? {};

		const author = new User(client, {
			id: generateSnowflake(),
			username: payload.username ?? webhook.name,
			discriminator: "0",
			global_name: null,
			avatar: null,
			avatar_color: null,
			flags: 0,
			bot: true,
		});
		client.users.set(author.id, author);

		const message = createMockMessage(client, channel, {
			content: payload.content ?? "",
			author,
			embeds: normalizeEmbeds(Array.isArray(payload.embeds) ? payload.embeds as unknown[] : undefined),
			webhookId: webhook.id,
		});
		client.emit("messageCreate", message);
		return wait ? message : undefined;
	}) as typeof webhook.send;
}

/** Patches the channel webhook lookups so they never touch the API. */
export function patchChannelWebhookMethods(client: MockFluxerClient, channel: GuildChannel): void {
	channel.createWebhook = (async (options?: { name: string; avatar?: string | null }) => createMockWebhook(client, channel, options)) as typeof channel.createWebhook;

	channel.fetchWebhooks = (async () => client.webhooksByChannel.get(channel.id) ?? []) as typeof channel.fetchWebhooks;
}