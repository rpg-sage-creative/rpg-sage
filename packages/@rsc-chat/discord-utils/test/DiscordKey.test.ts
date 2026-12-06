import { describe, expect, test } from "vitest";
import { DiscordKey } from "../build/index.js";

const NIL = "0000000000000000";

const guildId = "480488957889609733";
const channelId = "1182487240534937610";
const messageId = "1192628934014140476";
const threadId = "1199781308537262212";

const channelUrl = `https://discord.com/channels/${guildId}/${channelId}`;
const messageUrl = `${channelUrl}/${messageId}`;
const meChannelUrl = `https://discord.com/channels/@me/${channelId}`;
const meMessageUrl = `${meChannelUrl}/${messageId}`;

describe("DiscordKey", () => {
	describe("constructor", () => {
		test("nil resolvables resolve to nil snowflakes in every slot", () => {
			const key = new DiscordKey(undefined, undefined);
			expect(key.server).toBe(NIL);
			expect(key.channel).toBe(NIL);
			expect(key.thread).toBe(NIL);
			expect(key.message).toBe(NIL);
		});

		test("snowflake strings are kept verbatim", () => {
			const key = new DiscordKey(guildId, channelId, threadId, messageId);
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
			expect(key.thread).toBe(threadId);
			expect(key.message).toBe(messageId);
		});

		test("id-bearing objects resolve through the id", () => {
			const key = new DiscordKey({ id:guildId }, { id:channelId });
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
		});

		test("QUIRK: a non-string, non-object resolvable throws from the in-operator guard", () => {
			// TYPING GAP: CanBeSnowflakeResolvable excludes numbers, but runtime reaches `"did" in 123`.
			expect(() => new DiscordKey(123 as any, channelId)).toThrow(TypeError);
		});

		describe("flags", () => {
			test("an all-nil key is empty and a dm, but not valid", () => {
				const key = new DiscordKey(undefined, undefined);
				expect(key.isEmpty).toBe(true);
				expect(key.isDm).toBe(true);
				expect(key.isValid).toBe(false);
			});

			test("a dm key with a channel is valid", () => {
				const key = new DiscordKey(undefined, channelId);
				expect(key.isDm).toBe(true);
				expect(key.isValid).toBe(true);
			});

			test("QUIRK: hasServer alone never satisfies isValid — a server-only key is invalid", () => {
				const key = new DiscordKey(guildId, undefined);
				expect(key.isDm).toBe(false);
				expect(key.isValid).toBe(false);
			});

			test("server plus channel is valid", () => {
				const key = new DiscordKey(guildId, channelId);
				expect(key.isValid).toBe(true);
			});

			test("server plus message without channel is valid", () => {
				const key = new DiscordKey(guildId, undefined, undefined, messageId);
				expect(key.isValid).toBe(true);
			});

			test("server plus thread without channel is valid", () => {
				const key = new DiscordKey(guildId, undefined, threadId);
				expect(key.isValid).toBe(true);
			});
		});

		describe("key", () => {
			test("the key is always the four hyphen-joined slots", () => {
				const key = new DiscordKey(guildId, channelId);
				expect(key.key).toBe(`${guildId}-${channelId}-${NIL}-${NIL}`);
			});

			test("the dm key leads with the nil server", () => {
				const key = new DiscordKey(undefined, channelId);
				expect(key.key).toBe(`${NIL}-${channelId}-${NIL}-${NIL}`);
			});
		});

		describe("shortKey", () => {
			test("a message wins the shortKey over every other slot", () => {
				const key = new DiscordKey(guildId, channelId, threadId, messageId);
				expect(key.shortKey).toBe(`${guildId}-${messageId}`);
			});

			test("a thread wins the shortKey over the channel", () => {
				const key = new DiscordKey(guildId, channelId, threadId);
				expect(key.shortKey).toBe(`${guildId}-${threadId}`);
			});

			test("the channel backs the shortKey without a thread or message", () => {
				const key = new DiscordKey(guildId, channelId);
				expect(key.shortKey).toBe(`${guildId}-${channelId}`);
			});

			test("the dm shortKey leads with the nil server", () => {
				const key = new DiscordKey(undefined, channelId);
				expect(key.shortKey).toBe(`${NIL}-${channelId}`);
			});
		});
	});

	describe("MessageReference getters", () => {
		test("guildId is undefined for a dm key", () => {
			const key = new DiscordKey(undefined, channelId);
			expect(key.guildId).toBeUndefined();
		});

		test("guildId surfaces the server for a guild key", () => {
			const key = new DiscordKey(guildId, channelId);
			expect(key.guildId).toBe(guildId);
		});

		test("channelId surfaces the channel without a thread", () => {
			const key = new DiscordKey(guildId, channelId);
			expect(key.channelId).toBe(channelId);
		});

		test("DESIGN: channelId surfaces the thread when one is set (deprecated threadOrChannel)", () => {
			const key = new DiscordKey(guildId, channelId, threadId);
			expect(key.channelId).toBe(threadId);
		});

		test("messageId is undefined without a message", () => {
			const key = new DiscordKey(guildId, channelId);
			expect(key.messageId).toBeUndefined();
		});

		test("messageId surfaces the message", () => {
			const key = new DiscordKey(guildId, channelId, undefined, messageId);
			expect(key.messageId).toBe(messageId);
		});

		test("the reference type is always 0", () => {
			expect(new DiscordKey(guildId, channelId).type).toBe(0);
		});

		test("userId is the channel for a dm key only", () => {
			expect(new DiscordKey(undefined, channelId).userId).toBe(channelId);
			expect(new DiscordKey(guildId, channelId).userId).toBeUndefined();
		});

		test("the deprecated user getter mirrors userId", () => {
			expect(new DiscordKey(undefined, channelId).user).toBe(channelId);
		});

		test("channelAndThread nils out the missing slots", () => {
			const key = new DiscordKey(guildId, channelId);
			expect(key.channelAndThread).toStrictEqual({ channel:channelId, thread:undefined });
		});

		test("QUIRK: channelAndThread reports a nil thread as undefined, not the nil snowflake", () => {
			const key = new DiscordKey(guildId, channelId);
			expect(key.thread).toBe(NIL);
			expect(key.channelAndThread.thread).toBeUndefined();
		});
	});

	describe("toString", () => {
		test("stringifies to the full key", () => {
			const key = new DiscordKey(guildId, channelId);
			expect(String(key)).toBe(key.key);
		});
	});

	describe("createKey", () => {
		test("no resolvables yields an empty string", () => {
			expect(DiscordKey.createKey()).toBe("");
		});

		test("nil resolvables join as nil snowflakes", () => {
			expect(DiscordKey.createKey(undefined, undefined)).toBe(`${NIL}-${NIL}`);
		});

		test("resolvables join in argument order", () => {
			expect(DiscordKey.createKey(guildId, undefined, messageId)).toBe(`${guildId}-${NIL}-${messageId}`);
		});

		test("the constructor key is createKey over the four slots", () => {
			const key = new DiscordKey(guildId, channelId, undefined, messageId);
			expect(key.key).toBe(DiscordKey.createKey(guildId, channelId, undefined, messageId));
		});
	});

	describe("from", () => {
		test("a messageReference-shaped input takes the fast path with all ids", () => {
			const key = DiscordKey.from({ guildId, channelId, messageId });
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
			expect(key.message).toBe(messageId);
		});

		test("QUIRK: the fast path wins even when a message is also present", () => {
			const key = DiscordKey.from({ guildId, channelId, messageId, message:{ author:{}, id:"9" } } as any);
			expect(key.message).toBe(messageId);
		});

		test("a message with an author resolves channel and message", () => {
			const key = DiscordKey.from({ author:{}, channel:{ id:channelId }, id:messageId } as any);
			expect(key.channel).toBe(channelId);
			expect(key.message).toBe(messageId);
		});

		test("QUIRK: isMessage requires an author, so a plain message object loses its id", () => {
			const key = DiscordKey.from({ guildId, channel:{ id:channelId }, id:messageId } as any);
			expect(key.message).toBe(NIL);
		});

		test("DESIGN: a plain channel object falls back to the direct guildId", () => {
			const key = DiscordKey.from({ author:{}, guildId, channel:{ id:channelId }, id:messageId } as any);
			expect(key.server).toBe(guildId);
		});

		test("REGRESSION: a MessageReference without a messageId resolves server and channel", () => {
			// TYPING GAP: this d.js MessageReference requires all keys; partial payloads still arrive at runtime.
			const key = DiscordKey.from({ guildId, channelId } as any);
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
			expect(key.message).toBe(NIL);
		});

		test("REGRESSION: an interaction-shaped input keeps its channelId, never its own id", () => {
			const key = DiscordKey.from({ guildId, channelId, id:"1234567890123456789" } as any);
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
		});

		test("REGRESSION: a partial message with a null channel keeps guildId, channelId and its id", () => {
			const key = DiscordKey.from({ author:{}, guildId, channelId, channel:null, id:messageId } as any);
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
			expect(key.message).toBe(messageId);
		});

		test("QUIRK: a null guildId on the fast path resolves to nil", () => {
			const key = DiscordKey.from({ guildId:null, channelId } as any);
			expect(key.server).toBe(NIL);
		});

		test("QUIRK: a channelId key of undefined still takes the fast path — in checks presence, not truthiness", () => {
			const key = DiscordKey.from({ channelId:undefined, id:channelId } as any);
			expect(key.channel).toBe(NIL);
		});

		test("a nested message unwraps to its channel", () => {
			const key = DiscordKey.from({ message:{ author:{}, channel:{ id:channelId }, id:messageId } } as any);
			expect(key.channel).toBe(channelId);
			expect(key.message).toBe(messageId);
		});

		test("a guild channel yields server and channel without a message", () => {
			const key = DiscordKey.from({ isDMBased:() => false, isThread:() => false, guildId, id:channelId } as any);
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
			expect(key.message).toBe(NIL);
		});

		test("a thread maps parentId to the channel and its id to the thread", () => {
			const key = DiscordKey.from({ isDMBased:() => false, isThread:() => true, guildId, parentId:channelId, id:threadId } as any);
			expect(key.server).toBe(guildId);
			expect(key.channel).toBe(channelId);
			expect(key.thread).toBe(threadId);
		});

		test("a dm channel yields a dm key", () => {
			const key = DiscordKey.from({ isDMBased:() => true, isThread:() => false, id:channelId } as any);
			expect(key.isDm).toBe(true);
			expect(key.channel).toBe(channelId);
		});

		test("a user lands in the channel slot as a dm key", () => {
			const key = DiscordKey.from({ id:channelId } as any);
			expect(key.isDm).toBe(true);
			expect(key.channel).toBe(channelId);
		});

		test("QUIRK: undefined throws from the in-operator guard before any nil check", () => {
			expect(() => DiscordKey.from(undefined as any)).toThrow(TypeError);
		});
	});

	describe("fromUrl", () => {
		test("a guild channel url resolves server and channel", () => {
			const key = DiscordKey.fromUrl(channelUrl);
			expect(key?.server).toBe(guildId);
			expect(key?.channel).toBe(channelId);
			expect(key?.message).toBe(NIL);
		});

		test("DESIGN: a channel url mirrors the channelId into the deprecated thread slot", () => {
			const key = DiscordKey.fromUrl(channelUrl);
			expect(key?.thread).toBe(channelId);
		});

		test("a message url resolves all three ids", () => {
			const key = DiscordKey.fromUrl(messageUrl);
			expect(key?.server).toBe(guildId);
			expect(key?.channel).toBe(channelId);
			expect(key?.message).toBe(messageId);
		});

		test("a @me channel url yields a dm key", () => {
			const key = DiscordKey.fromUrl(meChannelUrl);
			expect(key?.isDm).toBe(true);
			expect(key?.server).toBe(NIL);
			expect(key?.channel).toBe(channelId);
		});

		test("a @me message url yields a dm key with a message", () => {
			const key = DiscordKey.fromUrl(meMessageUrl);
			expect(key?.isDm).toBe(true);
			expect(key?.message).toBe(messageId);
		});

		test("the message path is tried before the channel path", () => {
			const key = DiscordKey.fromUrl(messageUrl);
			expect(key?.message).toBe(messageId);
		});

		test("QUIRK: the regexps are unanchored, so a url embedded in prose parses", () => {
			const key = DiscordKey.fromUrl(`see ${messageUrl} here`);
			expect(key?.message).toBe(messageId);
		});

		test("a wrapped url parses", () => {
			const key = DiscordKey.fromUrl(`<${messageUrl}>`);
			expect(key?.message).toBe(messageId);
		});

		test("QUIRK: extra path after a message id still parses", () => {
			const key = DiscordKey.fromUrl(`${messageUrl}/attachments`);
			expect(key?.message).toBe(messageId);
		});

		test("DESIGN: a trailing-slash url still resolves — the lookahead only rejects a following id", () => {
			const key = DiscordKey.fromUrl(`${channelUrl}/`);
			expect(key?.server).toBe(guildId);
			expect(key?.channel).toBe(channelId);
		});

		test("a fifteen-digit snowflake is not a snowflake", () => {
			expect(DiscordKey.fromUrl(`https://discord.com/channels/${guildId}/123456789012345`)).toBeUndefined();
		});

		test("http is not https", () => {
			expect(DiscordKey.fromUrl(channelUrl.replace("https://", "http://"))).toBeUndefined();
		});

		test("discordapp.com is not discord.com", () => {
			expect(DiscordKey.fromUrl(channelUrl.replace("discord.com", "discordapp.com"))).toBeUndefined();
		});

		test("a non-url yields undefined", () => {
			expect(DiscordKey.fromUrl("not a url")).toBeUndefined();
		});

		test("an empty string yields undefined", () => {
			expect(DiscordKey.fromUrl("")).toBeUndefined();
		});

		describe("regression (c294f2a4)", () => {
			test("the capture regexps expose named groups, so fromUrl no longer always returns undefined", () => {
				const key = DiscordKey.fromUrl(messageUrl);
				expect(key).toBeDefined();
				expect(key?.isValid).toBe(true);
			});

			test("a channel url round-trips through toChannelUrl", () => {
				const key = DiscordKey.fromUrl(channelUrl);
				expect(key?.toChannelUrl()).toBe(channelUrl);
			});

			test("a message url round-trips through toMessageUrl", () => {
				const key = DiscordKey.fromUrl(messageUrl);
				expect(key?.toMessageUrl()).toBe(messageUrl);
			});

			test("toUrl prefers the message url", () => {
				expect(DiscordKey.fromUrl(messageUrl)?.toUrl()).toBe(messageUrl);
			});

			test("toUrl falls back to the channel url", () => {
				expect(DiscordKey.fromUrl(channelUrl)?.toUrl()).toBe(channelUrl);
			});

			test("a parsed key stringifies to its four-slot key", () => {
				const key = DiscordKey.fromUrl(messageUrl);
				expect(key?.toString()).toBe(`${guildId}-${channelId}-${channelId}-${messageId}`);
			});

			test("a parsed @me key stringifies with the nil server", () => {
				const key = DiscordKey.fromUrl(meMessageUrl);
				expect(key?.toString()).toBe(`${NIL}-${channelId}-${channelId}-${messageId}`);
			});
		});
	});

	describe("url methods", () => {
		test("toMessageUrl is undefined without a message", () => {
			expect(new DiscordKey(guildId, channelId).toMessageUrl()).toBeUndefined();
		});

		test("DESIGN: toChannelUrl embeds the thread slot for a thread key", () => {
			const key = new DiscordKey(guildId, channelId, threadId);
			expect(key.toChannelUrl()).toBe(`https://discord.com/channels/${guildId}/${threadId}`);
		});

		test("toUrl on a dm key builds the @me channel url", () => {
			const key = new DiscordKey(undefined, channelId);
			expect(key.toUrl()).toBe(meChannelUrl);
		});

		test("toUrl on a dm message key builds the @me message url", () => {
			const key = new DiscordKey(undefined, channelId, undefined, messageId);
			expect(key.toUrl()).toBe(meMessageUrl);
		});

		test("DESIGN: a dm message url round-trips back through fromUrl", () => {
			const key = DiscordKey.fromUrl(meMessageUrl);
			expect(key?.toUrl()).toBe(meMessageUrl);
		});

		test("QUIRK: an empty key still builds a channel url — nil server renders as @me", () => {
			const key = new DiscordKey(undefined, undefined);
			expect(key.toChannelUrl()).toBe(`https://discord.com/channels/@me/${NIL}`);
		});
	});
});
