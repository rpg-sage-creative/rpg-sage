import type { Channel, ChannelWebhook } from "stoat.js";
import type { DataMessageSend, Message as APIMessage, Webhook as APIWebhook } from "stoat-api";
import type { MockStoatClient } from "../MockStoatClient.js";
import { emitAndWait } from "./emitAndWait.js";
import { createMockMessage, generateId } from "./messages.js";

/** Matches the webhook execute route: POST /webhooks/{id}/{token} — the only route the mock's REST stub accepts. */
export const RE_WEBHOOK_EXECUTE = /^\/webhooks\/([^/]+)\/([^/?]+)(?:\?.*)?$/;

/** Patches the channel webhook lookups so they never touch the API. */
export function patchChannelWebhookMethods(client: MockStoatClient, channel: Channel): void {
	channel.createWebhook = (async (name: string) => createMockWebhook(client, channel, name)) as typeof channel.createWebhook;

	channel.fetchWebhooks = (async () => client.webhooksByChannel.get(channel.id) ?? []) as typeof channel.fetchWebhooks;
}

function createMockWebhook(client: MockStoatClient, channel: Channel, name: string): ChannelWebhook {
	const id = generateId();
	const data: APIWebhook = {
		id,
		name,
		creator_id: client.user?.id ?? "",
		channel_id: channel.id,
		permissions: 0,
		token: "mock-token",
	};
	const webhook = client.channelWebhooks.getOrCreate(id, data);

	const webhooks = client.webhooksByChannel.get(channel.id) ?? [];
	webhooks.push(webhook);
	client.webhooksByChannel.set(channel.id, webhooks);

	return webhook;
}

/**
 * Handles POST /webhooks/{id}/{token} — stoat.js has no webhook send method, so this is the only way
 * messages get posted through webhooks. Creates a persisted message in the webhook's channel and emits
 * "messageCreate", then returns the message in wire format like the real API.
 */
export async function executeMockWebhook(client: MockStoatClient, path: string, body: unknown): Promise<APIMessage> {
	const match = RE_WEBHOOK_EXECUTE.exec(path);
	if (!match) {
		throw new Error(`MockStoatClient: not a webhook execute route: "${path}"`);
	}

	const webhook = client.channelWebhooks.get(match[1]);
	if (!webhook) {
		throw new Error(`Unknown mock webhook: "${match[1]}"`);
	}

	const channel = webhook.channel;
	if (!channel) {
		throw new Error(`Mock webhook "${webhook.name}" belongs to unknown channel "${webhook.channelId}"`);
	}

	const payload = (typeof body === "string" ? JSON.parse(body) : body ?? {}) as DataMessageSend;
	const message = createMockMessage(client, channel, {
		// webhook messages are authored by the webhook id, not a user — `message.username` resolves to the webhook name
		authorId: webhook.id,
		content: payload.content ?? "",
		embeds: payload.embeds as unknown[] | undefined,
		webhook: { name: webhook.name },
	});

	await emitAndWait(client, "messageCreate", message);
	return { _id: message.id, channel: message.channelId, author: webhook.id, content: message.content };
}