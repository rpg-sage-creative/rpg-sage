import { Client, Message, type ClientOptions, type Guild, type MessageDeleteBulkPayload, type MessageReactionPayload, type PartialMessage, type TextChannel, type ThreadChannel, type User, type Webhook } from "@fluxerjs/core";
import type { APIMessage } from "@fluxerjs/types";
import type { InvokeMessageDeleteBulkOptions, InvokeMessageDeleteOptions, InvokeMessageOptions, InvokeMessageUpdateOptions, InvokeReactionOptions, MockChannelRef, MockInvokeEvent, MockMessageRef, MockUserRef } from "./invoke/types.js";
import { buildMockWorld } from "./internal/buildMockWorld.js";
import { cloneMessage, createMockMessage, createPartialMessage, guildIdOf, isMockTextChannel, type MockTextChannel } from "./internal/messages.js";
import { getMessageData, syncMessageCacheData } from "./internal/messageData.js";
import { addReaction, createReactionPayload, parseEmoji, removeReaction } from "./internal/reactions.js";
import { MOCK_CHANNEL_ID, MOCK_SERVER_ID, MOCK_THREAD_ID, MOCK_USER_ID } from "./mockData/defaultMockData.js";
import { DEFAULT_MOCK_DATA_PATH, loadMockData } from "./mockData/loadMockData.js";
import type { MockFluxerData } from "./mockData/types.js";

export type MockFluxerClientOptions = {
	/** path to the mock data json file; defaults to "./config/fluxer-mock-data.json" */
	dataPath?: string;
	/** fluxer client options (cache limits, ...); message caching defaults to unbounded */
	clientOptions?: ClientOptions;
};

/**
 * A @fluxerjs/core Client that never touches the live API.
 *
 * The world (users, servers, channels, threads, roles, members, messages) is built from
 * `fluxer-mock-data.json` merged over always-present defaults. `login()` resolves without
 * connecting and emits "ready"; `invoke(...)` simulates client events for listeners;
 * created/changed data persists in the instance until `reset()` or `destroy()`.
 *
 * Fluxer has no interactions (slash commands, buttons, modals), so `invoke` covers the
 * message and reaction events only.
 */
export class MockFluxerClient extends Client {

	/** the merged mock data (defaults + file) used to build this client's world */
	public readonly data: MockFluxerData;

	/** every message that exists in the mock world (initial + invoked), by id */
	public readonly messagesById = new Map<string, Message>();

	/** webhooks created in the mock world, by channel id */
	public readonly webhooksByChannel = new Map<string, Webhook[]>();

	private isDestroyed = false;

	constructor(options: MockFluxerClientOptions = {}) {
		super({ cache: { messages: Infinity }, ...options.clientOptions });

		this.data = loadMockData(options.dataPath ?? DEFAULT_MOCK_DATA_PATH);
		buildMockWorld(this, this.data);
	}

	public get mockUser(): User {
		return this.getCached(this.users, MOCK_USER_ID, "@MockFluxerUser");
	}

	public get mockGuild(): Guild {
		return this.getCached(this.guilds, MOCK_SERVER_ID, "Mock Fluxer Server");
	}

	public get mockChannel(): TextChannel {
		return this.getCached(this.channels, MOCK_CHANNEL_ID, "#MockFluxerChannel") as TextChannel;
	}

	public get mockThread(): ThreadChannel {
		return this.getCached(this.channels, MOCK_THREAD_ID, "#MockFluxerThread") as ThreadChannel;
	}

	/**
	 * Never connects to the live API. Mirrors the gateway handshake: emits "ready", then
	 * "guildCreate" for every preloaded guild, awaiting each listener — so `await client.login()`
	 * is a deterministic "world is live" barrier and listener errors surface as rejections.
	 */
	public override async login(_token?: string): Promise<this> {
		this.assertNotDestroyed();

		this.readyAt = new Date();
		await this.emitAndWait("ready");
		for (const guild of this.guilds.values()) {
			await this.emitAndWait("guildCreate", guild);
		}

		return this;
	}

	/** Shuts the mock down: removes all listeners and clears every bit of in-memory state. */
	public override async destroy(): Promise<void> {
		this.isDestroyed = true;
		this.removeAllListeners();

		const cachedChannelIds = [...this.channels.keys()];

		this.messagesById.clear();
		this.webhooksByChannel.clear();
		this.guilds.clear();
		this.channels.clear();
		this.users.clear();

		for (const channelId of cachedChannelIds) {
			this._clearMessageCache(channelId);
		}

		this.user = null;
		this.readyAt = null;
	}

	/** Discards all invoked state and rebuilds the world from the mock data + defaults. */
	public reset(): void {
		this.assertNotDestroyed();
		buildMockWorld(this, this.data);
	}

	public async invoke(event: "messageCreate", options?: InvokeMessageOptions): Promise<Message>;
	public async invoke(event: "messageUpdate", options?: InvokeMessageUpdateOptions): Promise<[oldMessage: Message, newMessage: Message]>;
	public async invoke(event: "messageDelete", options?: InvokeMessageDeleteOptions): Promise<PartialMessage>;
	public async invoke(event: "messageDeleteBulk", options?: InvokeMessageDeleteBulkOptions): Promise<MessageDeleteBulkPayload>;
	public async invoke(event: "messageReactionAdd" | "messageReactionRemove", options: InvokeReactionOptions): Promise<MessageReactionPayload>;
	public async invoke(event: MockInvokeEvent, options?: InvokeMessageOptions | InvokeMessageUpdateOptions | InvokeMessageDeleteOptions | InvokeMessageDeleteBulkOptions | InvokeReactionOptions): Promise<Message | PartialMessage | MessageDeleteBulkPayload | MessageReactionPayload | [Message, Message]> {
		this.assertNotDestroyed();

		switch (event) {
			case "messageCreate": {
				const opts = options as InvokeMessageOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);
				const author = this.resolveUser(opts?.author);
				const message = createMockMessage(this, channel, { content: opts?.content ?? "", author });
				await this.emitAndWait("messageCreate", message);
				return message;
			}

			case "messageUpdate": {
				const opts = options as InvokeMessageUpdateOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);
				const message = this.resolveMessage(opts?.message, channel);
				const oldMessage = cloneMessage(message);
				if (opts && opts.content !== undefined) {
					message.content = opts.content;
					message.editedAt = new Date();
					syncMessageCacheData(this, message);
				}
				await this.emitAndWait("messageUpdate", oldMessage, message);
				return [oldMessage, message];
			}

			case "messageDelete": {
				const opts = options as InvokeMessageDeleteOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);
				const message = this.resolveMessage(opts?.message, channel);
				this.messagesById.delete(message.id);
				this.removeMessageFromCache(message.channelId, message.id);
				const partial = createPartialMessage(this, {
					id: message.id,
					channelId: message.channelId,
					guildId: message.guildId,
					content: message.content,
					author: message.author,
					createdAt: message.createdAt,
				});
				await this.emitAndWait("messageDelete", partial);
				return partial;
			}

			case "messageDeleteBulk": {
				const opts = options as InvokeMessageDeleteBulkOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);

				let targets: Message[];
				if (opts?.messages?.length) {
					targets = opts.messages.map(ref => this.resolveMessage(ref, channel));
				} else if (opts?.count) {
					targets = this.channelMessages(channel).slice(-opts.count);
				} else {
					throw new Error("invoke('messageDeleteBulk') requires messages or count");
				}

				const partials = targets.map(message => createPartialMessage(this, {
					id: message.id,
					channelId: message.channelId,
					guildId: message.guildId,
					content: message.content,
					author: message.author,
					createdAt: message.createdAt,
				}));
				for (const message of targets) {
					this.messagesById.delete(message.id);
					this.removeMessageFromCache(message.channelId, message.id);
				}

				const payload: MessageDeleteBulkPayload = {
					ids: targets.map(message => message.id),
					channelId: channel.id,
					guildId: guildIdOf(channel),
					channel,
					messages: partials,
				};
				await this.emitAndWait("messageDeleteBulk", payload);
				return payload;
			}

			case "messageReactionAdd": {
				const opts = options as InvokeReactionOptions;
				if (!opts?.emoji) {
					throw new Error("invoke('messageReactionAdd') requires an emoji");
				}
				const channel = this.resolveChannel(opts.channel);
				const message = this.resolveMessage(opts.message, channel);
				const user = this.resolveUser(opts.user);
				const reaction = addReaction(message, opts.emoji);
				const payload = createReactionPayload(this, message, user, reaction, parseEmoji(opts.emoji));
				await this.emitAndWait("messageReactionAdd", payload);
				return payload;
			}

			case "messageReactionRemove": {
				const opts = options as InvokeReactionOptions;
				if (!opts?.emoji) {
					throw new Error("invoke('messageReactionRemove') requires an emoji");
				}
				const channel = this.resolveChannel(opts.channel);
				const message = this.resolveMessage(opts.message, channel);
				const user = this.resolveUser(opts.user);
				const reaction = removeReaction(message, opts.emoji);
				if (!reaction) {
					throw new Error(`Mock message ${message.id} has no reaction "${opts.emoji}"`);
				}
				const payload = createReactionPayload(this, message, user, reaction, parseEmoji(opts.emoji));
				await this.emitAndWait("messageReactionRemove", payload);
				return payload;
			}

			default: {
				throw new Error(`Unsupported mock event: "${event}"`);
			}
		}
	}

	/** Bridge to fluxer's internal per-channel raw message cache (the gateway writes through it). */
	public addMessageToCache(channelId: string, data: APIMessage): void {
		this._addMessageToCache(channelId, data);
	}

	/** Bridge to fluxer's internal per-channel raw message cache. */
	public removeMessageFromCache(channelId: string, messageId: string): void {
		this._removeMessageFromCache(channelId, messageId);
	}

	/** Bridge to fluxer's internal per-channel raw message cache. */
	public clearMessageCache(channelId: string): void {
		this._clearMessageCache(channelId);
	}

	/** The raw wire data behind a mock message, when the message was created by the mock. */
	public getMessageData(message: Message): APIMessage | undefined {
		return getMessageData(message);
	}

	private assertNotDestroyed(): void {
		if (this.isDestroyed) {
			throw new Error("MockFluxerClient has been destroyed");
		}
	}

	/**
	 * Dispatches an event like EventEmitter#emit, but awaits any promises the listeners return so
	 * `await client.invoke(...)` resolves only after async handlers (and anything they send) finish.
	 * `once` listeners fire exactly once; the first listener rejection is thrown after all settle.
	 */
	private async emitAndWait(event: string, ...args: unknown[]): Promise<void> {
		const rawListeners = this.rawListeners(event);
		const pending: Promise<unknown>[] = [];

		for (const rawListener of rawListeners) {
			const listener = rawListener as ((...args: unknown[]) => unknown) & { listener?: (...args: unknown[]) => unknown };
			const isOnce = typeof listener.listener === "function";
			const fn = (isOnce ? listener.listener! : listener) as (...args: unknown[]) => unknown;
			if (isOnce) {
				this.removeListener(event, fn);
			}
			try {
				const result = fn(...args);
				if (result && typeof (result as Promise<unknown>).then === "function") {
					pending.push(result as Promise<unknown>);
				}
			} catch (err) {
				pending.push(Promise.reject(err));
			}
		}

		const results = await Promise.allSettled(pending);
		for (const result of results) {
			if (result.status === "rejected") {
				throw result.reason;
			}
		}
	}

	private getCached<T>(cache: Map<string, T>, id: string, label: string): T {
		const entry = cache.get(id);
		if (!entry) {
			throw new Error(`Mock world is missing ${label}`);
		}
		return entry;
	}

	private resolveUser(ref?: MockUserRef): User {
		if (!ref) {
			return this.mockUser;
		}

		const byId = this.users.get(ref);
		if (byId) {
			return byId;
		}

		const name = ref.replace(/^@/, "").toLowerCase();
		for (const user of this.users.values()) {
			if (user.username.toLowerCase() === name || user.globalName?.toLowerCase() === name) {
				return user;
			}
		}

		throw new Error(`Unknown mock user: "${ref}"`);
	}

	private resolveChannel(ref?: MockChannelRef): MockTextChannel {
		if (!ref) {
			return this.mockChannel;
		}

		const byId = this.channels.get(ref);
		if (byId && isMockTextChannel(byId)) {
			return byId;
		}

		const name = ref.replace(/^#/, "").toLowerCase();
		for (const channel of this.channels.values()) {
			if (isMockTextChannel(channel) && channel.name?.toLowerCase() === name) {
				return channel;
			}
		}

		throw new Error(`Unknown mock channel: "${ref}"`);
	}

	private resolveMessage(ref: MockMessageRef | undefined, channel: MockTextChannel): Message {
		if (ref instanceof Message) {
			return ref;
		}

		const channelMessages = this.channelMessages(channel);
		if (!ref) {
			const last = channelMessages[channelMessages.length - 1];
			if (!last) {
				throw new Error(`No mock message found in "${channel.name}"; pass a message reference`);
			}
			return last;
		}

		const byId = this.messagesById.get(ref);
		if (byId) {
			return byId;
		}

		for (let i = channelMessages.length - 1; i >= 0; i--) {
			if (channelMessages[i].content === ref) {
				return channelMessages[i];
			}
		}

		throw new Error(`Unknown mock message: "${ref}"`);
	}

	private channelMessages(channel: MockTextChannel): Message[] {
		return [...this.messagesById.values()].filter(message => message.channelId === channel.id);
	}
}