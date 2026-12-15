import { Collection, User, Webhook, type ChannelWebhookCreateOptions, type Snowflake, type TextChannel, type ThreadChannel, type WebhookMessageCreateOptions } from "discord.js";
import type { MockSpacebarClient } from "../MockSpacebarClient.js";
import { construct, generateSnowflake } from "./construct.js";
import { createMockMessage, toRawComponents, toRawEmbeds } from "./messages.js";

/** Creates a webhook for the channel, persists it in the client registry, and patches its send. */
export function createMockWebhook(client: MockSpacebarClient, channel: TextChannel | ThreadChannel, options?: ChannelWebhookCreateOptions): Webhook {
	const id = generateSnowflake();
	const webhook = construct<Webhook>(Webhook, [client, {
		id,
		type: 1, // WebhookType.Incoming
		name: options?.name ?? "MockWebhook",
		avatar: null,
		channel_id: channel.id,
		guild_id: channel.guildId ?? null,
	}]);

	const webhooks = client.webhooksByChannel.get(channel.id) ?? [];
	webhooks.push(webhook);
	client.webhooksByChannel.set(channel.id, webhooks);

	patchWebhookMethods(client, webhook, channel);
	return webhook;
}

/** Patches Webhook.send so dialog-style posts create a persisted message and emit "messageCreate". */
function patchWebhookMethods(client: MockSpacebarClient, webhook: Webhook, channel: TextChannel | ThreadChannel): void {
	webhook.send = (async (options?: string | WebhookMessageCreateOptions) => {
		const payload: WebhookMessageCreateOptions = typeof options === "string" ? { content: options } : options ?? {};

		const author = construct<User>(User, [client, {
			id: generateSnowflake(),
			username: payload.username ?? webhook.name,
			bot: true,
		}]);

		const embeds = toRawEmbeds(Array.isArray(payload.embeds) ? payload.embeds as unknown[] : undefined);

		const message = createMockMessage(client, channel, {
			content: payload.content ?? "",
			author,
			embeds,
			components: toRawComponents(Array.isArray(payload.components) ? payload.components as unknown[] : undefined),
			webhookId: webhook.id,
		});
		client.emit("messageCreate", message);
		return message;
	}) as typeof webhook.send;
}

/** Patches the channel webhook lookups so they never touch the API. */
export function patchChannelWebhookMethods(client: MockSpacebarClient, channel: TextChannel | ThreadChannel): void {
	// threads support webhooks at runtime; the typings only declare them on TextChannel
	const textChannel = channel as TextChannel;

	textChannel.fetchWebhooks = (async () => {
		const webhooks = client.webhooksByChannel.get(channel.id) ?? [];
		return new Collection<Snowflake, Webhook>(webhooks.map(webhook => [webhook.id, webhook]));
	}) as typeof textChannel.fetchWebhooks;

	textChannel.createWebhook = (async (options?: ChannelWebhookCreateOptions) => createMockWebhook(client, channel, options)) as typeof textChannel.createWebhook;
}