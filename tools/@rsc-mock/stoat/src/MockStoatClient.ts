import { Client, Message, type Channel, type ChannelWebhook, type ClientOptions, type Server, type User } from "stoat.js";
import type { InvokeMessageDeleteBulkOptions, InvokeMessageDeleteOptions, InvokeMessageOptions, InvokeMessageUpdateOptions, InvokeReactionOptions, InvokeReactionRemoveEmojiOptions, MockChannelRef, MockInvokeEvent, MockMessageRef, MockMessageSnapshot, MockUserRef } from "./invoke/types.js";
import { buildMockWorld, clearWorld, SYSTEM_USER_ID } from "./internal/buildMockWorld.js";
import { emitAndWait as dispatchAndWait } from "./internal/emitAndWait.js";
import { addReactionToMessage, createMockMessage, removeReactionFromMessage } from "./internal/messages.js";
import { MOCK_CHANNEL_ID, MOCK_SERVER_ID, MOCK_USER_ID } from "./mockData/defaultMockData.js";
import { DEFAULT_MOCK_DATA_PATH, loadMockData } from "./mockData/loadMockData.js";
import type { MockStoatData } from "./mockData/types.js";

export type MockStoatClientOptions = {
	/** path to the mock data json file; defaults to "./config/stoat-mock-data.json" */
	dataPath?: string;
	/** stoat client options (baseURL, partials, ...); the mock defaults baseURL to an unreachable host */
	clientOptions?: Partial<ClientOptions>;
};

/**
 * A stoat.js Client that never touches the live API.
 *
 * The world (users, servers, channels, roles, members, messages) is built from `stoat-mock-data.json`
 * merged over always-present defaults. `loginBot()` resolves without connecting, flips the ready signal
 * through the real gateway pipeline, and emits "ready"; `invoke(...)` simulates client events for
 * listeners; created/changed data persists in the instance until `reset()` or `destroy()`.
 *
 * Stoat has no interactions (slash commands, buttons, modals), so `invoke` covers the message and
 * reaction events only. Stoat ids are ULIDs, and objects live in solid-js-backed collections
 * (`client.messages.get(id)`, `client.channels.toList()`, ...) rather than plain maps.
 */
export class MockStoatClient extends Client {

	/** the merged mock data (defaults + file) used to build this client's world */
	public readonly data: MockStoatData;

	/** every message that exists in the mock world (initial + invoked), by id */
	public readonly messagesById = new Map<string, Message>();

	/** webhooks created in the mock world, by channel id */
	public readonly webhooksByChannel = new Map<string, ChannelWebhook[]>();

	private isDestroyed = false;

	constructor(options: MockStoatClientOptions = {}) {
		super({ baseURL: "https://mock.stoat.invalid/api", ...options.clientOptions });

		this.data = loadMockData(options.dataPath ?? DEFAULT_MOCK_DATA_PATH);
		buildMockWorld(this, this.data);
	}

	public get mockUser(): User {
		return this.getCached(this.users, MOCK_USER_ID, "@MockStoatUser");
	}

	public get mockServer(): Server {
		return this.getCached(this.servers, MOCK_SERVER_ID, "Mock Stoat Server");
	}

	public get mockChannel(): Channel {
		return this.getCached(this.channels, MOCK_CHANNEL_ID, "#MockStoatChannel");
	}

	/** Never opens a websocket — the mock world is driven by `invoke` instead. */
	public override connect(): void {
		this.assertNotDestroyed();
	}

	/**
	 * Never connects to the live API. Mirrors the gateway handshake: flips the ready signal through
	 * the real event pipeline, then emits "ready" awaiting each listener — so `await client.loginBot()`
	 * is a deterministic "world is live" barrier and listener errors surface as rejections.
	 */
	public override async loginBot(_token?: string): Promise<void> {
		this.assertNotDestroyed();

		// Flip the ready signal through the real gateway pipeline. The pipeline's own fire-and-forget
		// "ready" emit is suppressed so listeners run exactly once, via the awaited dispatch below.
		const self = this as unknown as { emit?: (event: string, ...args: unknown[]) => boolean };
		const originalEmit = this.emit.bind(this) as (event: string, ...args: unknown[]) => boolean;
		self.emit = (event: string, ...args: unknown[]) => event === "ready" ? true : originalEmit(event, ...args);
		try {
			this.events.emit("event", { type: "Ready" });
		} finally {
			delete self.emit;
		}

		await this.emitAndWait("ready");
	}

	/** Shuts the mock down: removes all listeners and clears every bit of in-memory state. */
	public async destroy(): Promise<void> {
		this.isDestroyed = true;
		this.removeAllListeners();
		this.events.disconnect();

		clearWorld(this);
		this.users.delete(SYSTEM_USER_ID);
	}

	/** Discards all invoked state and rebuilds the world from the mock data + defaults. */
	public reset(): void {
		this.assertNotDestroyed();
		buildMockWorld(this, this.data);
	}

	public async invoke(event: "messageCreate", options?: InvokeMessageOptions): Promise<Message>;
	public async invoke(event: "messageUpdate", options?: InvokeMessageUpdateOptions): Promise<[newMessage: Message, previousMessage: MockMessageSnapshot]>;
	public async invoke(event: "messageDelete", options?: InvokeMessageDeleteOptions): Promise<MockMessageSnapshot>;
	public async invoke(event: "messageDeleteBulk", options?: InvokeMessageDeleteBulkOptions): Promise<[messages: MockMessageSnapshot[], channel: Channel]>;
	public async invoke(event: "messageReactionAdd" | "messageReactionRemove", options: InvokeReactionOptions): Promise<Message>;
	public async invoke(event: "messageReactionRemoveEmoji", options: InvokeReactionRemoveEmojiOptions): Promise<Message>;
	public async invoke(event: MockInvokeEvent, options?: InvokeMessageOptions | InvokeMessageUpdateOptions | InvokeMessageDeleteOptions | InvokeMessageDeleteBulkOptions | InvokeReactionOptions | InvokeReactionRemoveEmojiOptions): Promise<Message | MockMessageSnapshot | [MockMessageSnapshot[], Channel] | [Message, MockMessageSnapshot]> {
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
				const previous: MockMessageSnapshot = { ...this.messages.getUnderlyingObject(message.id), channelId: message.channelId };
				if (opts?.content !== undefined) {
					const content = opts.content;
					this.messages.updateUnderlyingObject(message.id, prev => ({ ...prev, content, editedAt: new Date() }));
				}
				await this.emitAndWait("messageUpdate", message, previous);
				return [message, previous];
			}

			case "messageDelete": {
				const opts = options as InvokeMessageDeleteOptions | undefined;
				const channel = this.resolveChannel(opts?.channel);
				const message = this.resolveMessage(opts?.message, channel);
				const snapshot = this.messages.getUnderlyingObject(message.id);
				this.messages.delete(message.id);
				this.messagesById.delete(message.id);
				await this.emitAndWait("messageDelete", snapshot);
				return snapshot;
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

				const snapshots = targets.map(message => {
					const snapshot = this.messages.getUnderlyingObject(message.id);
					this.messages.delete(message.id);
					this.messagesById.delete(message.id);
					return snapshot;
				});
				await this.emitAndWait("messageDeleteBulk", snapshots, channel);
				return [snapshots, channel];
			}

			case "messageReactionAdd": {
				const opts = options as InvokeReactionOptions;
				if (!opts?.emoji) {
					throw new Error("invoke('messageReactionAdd') requires an emoji");
				}
				const channel = this.resolveChannel(opts.channel);
				const message = this.resolveMessage(opts.message, channel);
				const user = this.resolveUser(opts.user);
				if (message.reactions.get(opts.emoji)?.has(user.id)) {
					throw new Error(`Mock message ${message.id} already has a reaction "${opts.emoji}" from user ${user.id}`);
				}
				addReactionToMessage(message, user.id, opts.emoji);
				await this.emitAndWait("messageReactionAdd", message, user.id, opts.emoji);
				return message;
			}

			case "messageReactionRemove": {
				const opts = options as InvokeReactionOptions;
				if (!opts?.emoji) {
					throw new Error("invoke('messageReactionRemove') requires an emoji");
				}
				const channel = this.resolveChannel(opts.channel);
				const message = this.resolveMessage(opts.message, channel);
				const user = this.resolveUser(opts.user);
				removeReactionFromMessage(message, user.id, opts.emoji);
				await this.emitAndWait("messageReactionRemove", message, user.id, opts.emoji);
				return message;
			}

			case "messageReactionRemoveEmoji": {
				const opts = options as InvokeReactionRemoveEmojiOptions;
				if (!opts?.emoji) {
					throw new Error("invoke('messageReactionRemoveEmoji') requires an emoji");
				}
				const channel = this.resolveChannel(opts.channel);
				const message = this.resolveMessage(opts.message, channel);
				if (!message.reactions.has(opts.emoji)) {
					throw new Error(`Mock message ${message.id} has no reaction "${opts.emoji}"`);
				}
				message.reactions.delete(opts.emoji);
				await this.emitAndWait("messageReactionRemoveEmoji", message, opts.emoji);
				return message;
			}

			default: {
				throw new Error(`Unsupported mock event: "${event}"`);
			}
		}
	}

	private assertNotDestroyed(): void {
		if (this.isDestroyed) {
			throw new Error("MockStoatClient has been destroyed");
		}
	}

	/**
	 * Dispatches an event like EventEmitter#emit, but awaits any promises the listeners return so
	 * `await client.invoke(...)` resolves only after async handlers (and anything they send) finish.
	 */
	private emitAndWait(event: string, ...args: unknown[]): Promise<void> {
		return dispatchAndWait(this, event, ...args);
	}

	private getCached<T>(collection: { get(id: string): T | undefined }, id: string, label: string): T {
		const entry = collection.get(id);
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
			if (user.username.toLowerCase() === name || user.displayName?.toLowerCase() === name) {
				return user;
			}
		}

		throw new Error(`Unknown mock user: "${ref}"`);
	}

	private resolveChannel(ref?: MockChannelRef): Channel {
		if (!ref) {
			return this.mockChannel;
		}

		const byId = this.channels.get(ref);
		if (byId) {
			return byId;
		}

		const name = ref.replace(/^#/, "").toLowerCase();
		for (const channel of this.channels.values()) {
			if (channel.name?.toLowerCase() === name) {
				return channel;
			}
		}

		throw new Error(`Unknown mock channel: "${ref}"`);
	}

	private resolveMessage(ref: MockMessageRef | undefined, channel: Channel): Message {
		if (ref instanceof Message) {
			return ref;
		}

		const channelMessages = this.channelMessages(channel);
		if (!ref) {
			const last = channelMessages[channelMessages.length - 1];
			if (!last) {
				throw new Error(`No mock message found in "#${channel.name}"; pass a message reference`);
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

	private channelMessages(channel: Channel): Message[] {
		return [...this.messagesById.values()].filter(message => message.channelId === channel.id);
	}
}