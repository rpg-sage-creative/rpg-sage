import { Client, Collection, Message, MessageReaction, TextChannel, ThreadChannel, User, type Client as TClient, type ClientOptions, type Guild, type Interaction, type MessageReactionEventDetails, type Snowflake, type Webhook } from "discord.js";
import type { InvokeInteractionOptions, InvokeMessageDeleteBulkOptions, InvokeMessageDeleteOptions, InvokeMessageOptions, InvokeMessageUpdateOptions, InvokeReactionOptions, MockChannelRef, MockInvokeEvent, MockMessageRef, MockUserRef } from "./invoke/types.js";
import { buildMockWorld } from "./internal/buildMockWorld.js";
import { createMockInteraction } from "./internal/interactions.js";
import { cloneMessage, createMockMessage, isTextBasedChannel, type MockGuildMessage } from "./internal/messages.js";
import { addReaction, removeReaction } from "./internal/reactions.js";
import { MOCK_CHANNEL_ID, MOCK_SERVER_ID, MOCK_THREAD_ID, MOCK_USER_ID } from "./mockData/defaultMockData.js";
import { DEFAULT_MOCK_DATA_PATH, loadMockData } from "./mockData/loadMockData.js";
import type { MockSpacebarData } from "./mockData/types.js";

export type MockSpacebarClientOptions = {
	/** path to the mock data json file; defaults to "./config/spacebar-mock-data.json" */
	dataPath?: string;
	/** discord.js client options (intents, partials, ...) */
	clientOptions?: ClientOptions;
};

/**
 * A discord.js Client that never touches the live API.
 *
 * The world (users, servers, channels, threads, roles, members, messages) is built from
 * `spacebar-mock-data.json` merged over always-present defaults. `login()` resolves without
 * connecting and emits "clientReady"; `invoke(...)` simulates client events for listeners;
 * created/changed data persists in the instance until `reset()` or `destroy()`.
 */
export class MockSpacebarClient extends Client {

	/** the merged mock data (defaults + file) used to build this client's world */
	public readonly data: MockSpacebarData;

	/** every message that exists in the mock world (initial + invoked), by id */
	public readonly messagesById = new Map<Snowflake, MockGuildMessage>();

	/** webhooks created in the mock world, by channel id */
	public readonly webhooksByChannel = new Map<Snowflake, Webhook[]>();

	private isDestroyed = false;

	constructor(options: MockSpacebarClientOptions = {}) {
		super({ intents: [], ...options.clientOptions });

		this.data = loadMockData(options.dataPath ?? DEFAULT_MOCK_DATA_PATH);
		buildMockWorld(this, this.data);
	}

	public get mockUser(): User {
		return this.getCached(this.users.cache, MOCK_USER_ID, "@MockSpacebarUser");
	}

	public get mockGuild(): Guild {
		return this.getCached(this.guilds.cache, MOCK_SERVER_ID, "Mock Spacebar Server");
	}

	public get mockChannel(): TextChannel {
		return this.getCached(this.channels.cache, MOCK_CHANNEL_ID, "#MockSpacebarChannel") as TextChannel;
	}

	public get mockThread(): ThreadChannel {
		return this.getCached(this.channels.cache, MOCK_THREAD_ID, "#MockSpacebarThread") as ThreadChannel;
	}

	/**
	 * Never connects to the live API. Mirrors the gateway handshake: emits "clientReady", then
	 * "guildCreate" for every preloaded guild, awaiting each listener — so `await client.login()`
	 * is a deterministic "world is live" barrier and listener errors surface as rejections.
	 */
	public override async login(_token?: string): Promise<string> {
		this.assertNotDestroyed();

		await this.emitAndWait("clientReady", this as unknown as TClient<true>);
		for (const guild of this.guilds.cache.values()) {
			await this.emitAndWait("guildCreate", guild);
		}

		return "mock-token";
	}

	/** Shuts the mock down: removes all listeners and clears every bit of in-memory state. */
	public override async destroy(): Promise<void> {
		this.isDestroyed = true;
		this.removeAllListeners();

		this.messagesById.clear();
		this.webhooksByChannel.clear();
		this.users.cache.clear();
		this.guilds.cache.clear();
		this.channels.cache.clear();
		this.user = null;
	}

	/** Discards all invoked state and rebuilds the world from the mock data + defaults. */
	public reset(): void {
		this.assertNotDestroyed();
		buildMockWorld(this, this.data);
	}

	public async invoke(event: "messageCreate", options?: InvokeMessageOptions): Promise<MockGuildMessage>;
	public async invoke(event: "messageUpdate", options?: InvokeMessageUpdateOptions): Promise<[oldMessage: MockGuildMessage, newMessage: MockGuildMessage]>;
	public async invoke(event: "messageDelete", options?: InvokeMessageDeleteOptions): Promise<MockGuildMessage>;
	public async invoke(event: "messageDeleteBulk", options?: InvokeMessageDeleteBulkOptions): Promise<Collection<Snowflake, MockGuildMessage>>;
	public async invoke(event: "messageReactionAdd" | "messageReactionRemove", options: InvokeReactionOptions): Promise<[reaction: MessageReaction, user: User]>;
	public async invoke(event: "interactionCreate", options: InvokeInteractionOptions): Promise<Interaction>;
	public async invoke(event: MockInvokeEvent, options?: InvokeMessageOptions | InvokeMessageUpdateOptions | InvokeMessageDeleteOptions | InvokeMessageDeleteBulkOptions | InvokeReactionOptions | InvokeInteractionOptions): Promise<MockGuildMessage | Collection<Snowflake, MockGuildMessage> | [MockGuildMessage, MockGuildMessage] | [MessageReaction, User] | Interaction> {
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
					message.editedTimestamp = Date.now();
				}
				await this.emitAndWait("messageUpdate", oldMessage, message);
				return [oldMessage, message];
			}

			case "messageDelete": {
				const opts = options as InvokeMessageDeleteOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);
				const message = this.resolveMessage(opts?.message, channel);
				this.messagesById.delete(message.id);
				message.channel?.messages.cache.delete(message.id);
				await this.emitAndWait("messageDelete", message);
				return message;
			}

			case "messageDeleteBulk": {
				const opts = options as InvokeMessageDeleteBulkOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);

				let targets: MockGuildMessage[];
				if (opts?.messages?.length) {
					targets = opts.messages.map(ref => this.resolveMessage(ref, channel));
				} else if (opts?.count) {
					targets = [...channel.messages.cache.values()].slice(-opts.count);
				} else {
					throw new Error("invoke('messageDeleteBulk') requires messages or count");
				}

				const deleted = new Collection<Snowflake, MockGuildMessage>();
				for (const message of targets) {
					this.messagesById.delete(message.id);
					message.channel?.messages.cache.delete(message.id);
					deleted.set(message.id, message);
				}

				await this.emitAndWait("messageDeleteBulk", deleted);
				return deleted;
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
				await this.emitAndWait("messageReactionAdd", reaction, user, regularReactionDetails());
				return [reaction, user];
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
				await this.emitAndWait("messageReactionRemove", reaction, user, regularReactionDetails());
				return [reaction, user];
			}

			case "interactionCreate": {
				const opts = options as InvokeInteractionOptions;
				if (!opts?.commandName && !opts?.customId) {
					throw new Error("invoke('interactionCreate') requires a commandName or customId");
				}
				const user = this.resolveUser(opts.user);
				const channel = this.resolveChannel(opts.channel);
				const isModal = Boolean(opts.customId && opts.modalValues);
				const targetMessage = (opts.customId && !isModal) ? this.resolveMessage(opts.message, channel) : undefined;
				const interaction = createMockInteraction(this, { ...opts, user, channel, targetMessage });
				await this.emitAndWait("interactionCreate", interaction);
				return interaction;
			}

			default: {
				throw new Error(`Unsupported mock event: "${event}"`);
			}
		}
	}

	private assertNotDestroyed(): void {
		if (this.isDestroyed) {
			throw new Error("MockSpacebarClient has been destroyed");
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

	private getCached<T>(cache: Map<Snowflake, T>, id: Snowflake, label: string): T {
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

		const byId = this.users.cache.get(ref);
		if (byId) {
			return byId;
		}

		const name = ref.replace(/^@/, "").toLowerCase();
		for (const user of this.users.cache.values()) {
			if (user.username.toLowerCase() === name || user.displayName?.toLowerCase() === name) {
				return user;
			}
		}

		throw new Error(`Unknown mock user: "${ref}"`);
	}

	private resolveChannel(ref?: MockChannelRef): TextChannel | ThreadChannel {
		if (!ref) {
			return this.mockChannel;
		}

		const byId = this.channels.cache.get(ref);
		if (byId && isTextBasedChannel(byId)) {
			return byId;
		}

		const name = ref.replace(/^#/, "").toLowerCase();
		for (const channel of this.channels.cache.values()) {
			if (isTextBasedChannel(channel) && "name" in channel && channel.name.toLowerCase() === name) {
				return channel;
			}
		}

		throw new Error(`Unknown mock channel: "${ref}"`);
	}

	private resolveMessage(ref: MockMessageRef | undefined, channel: TextChannel | ThreadChannel): MockGuildMessage {
		if (ref instanceof Message) {
			return ref;
		}

		if (!ref) {
			const last = channel.messages.cache.last();
			if (!last) {
				throw new Error(`No mock message found in "${channel.name}"; pass a message reference`);
			}
			return last;
		}

		const byId = this.messagesById.get(ref);
		if (byId) {
			return byId;
		}

		const messages = [...this.messagesById.values()];
		for (let i = messages.length - 1; i >= 0; i--) {
			if (messages[i].content === ref) {
				return messages[i];
			}
		}

		throw new Error(`Unknown mock message: "${ref}"`);
	}
}

function regularReactionDetails(): MessageReactionEventDetails {
	return { type: 0, burst: false };
}

export { getAutocompleteResponse, getShownModal } from "./internal/interactions.js";