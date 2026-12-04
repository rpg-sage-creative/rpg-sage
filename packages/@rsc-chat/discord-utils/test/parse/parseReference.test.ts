import { describe, expect, test } from "vitest";
import { parseReference } from "../../build/index.js";

const guildId = "480488957889609733";
const channelId = "1182487240534937610";
const messageId = "1192628934014140476";

const channelUrl = `https://discord.com/channels/${guildId}/${channelId}`;
const messageUrl = `${channelUrl}/${messageId}`;
const meChannelUrl = `https://discord.com/channels/@me/${channelId}`;
const meMessageUrl = `${meChannelUrl}/${messageId}`;

describe("parse", () => {
	describe("parseReference", () => {
		describe("channel urls", () => {
			test("a guild channel url yields a full reference without a messageId", () => {
				expect(parseReference(channelUrl, "channel")).toStrictEqual({ guildId, channelId, messageId:undefined, type:0 });
			});

			test("a @me channel url maps the guild slot to undefined", () => {
				expect(parseReference(meChannelUrl, "channel")).toStrictEqual({ guildId:undefined, channelId, messageId:undefined, type:0 });
			});

			test("a message url is not a channel reference", () => {
				expect(parseReference(messageUrl, "channel")).toBeUndefined();
			});

			test("a wrapped channel url parses", () => {
				expect(parseReference(`<${channelUrl}>`, "channel")).toStrictEqual({ guildId, channelId, messageId:undefined, type:0 });
			});

			test("QUIRK: padding around a wrapped url defeats the unwrap, yielding undefined", () => {
				expect(parseReference(` <${channelUrl}> `, "channel")).toBeUndefined();
			});

			test("QUIRK: padding around a bare url also defeats the anchored regex", () => {
				expect(parseReference(` ${channelUrl} `, "channel")).toBeUndefined();
			});
		});

		describe("message urls", () => {
			test("a guild message url yields a full reference", () => {
				expect(parseReference(messageUrl, "message")).toStrictEqual({ guildId, channelId, messageId, type:0 });
			});

			test("a @me message url maps the guild slot to undefined", () => {
				expect(parseReference(meMessageUrl, "message")).toStrictEqual({ guildId:undefined, channelId, messageId, type:0 });
			});

			test("a channel url is not a message reference", () => {
				expect(parseReference(channelUrl, "message")).toBeUndefined();
			});

			test("the type defaults to message", () => {
				expect(parseReference(messageUrl)).toStrictEqual({ guildId, channelId, messageId, type:0 });
			});

			test("QUIRK: the default message type rejects channel urls", () => {
				expect(parseReference(channelUrl)).toBeUndefined();
			});
		});

		describe("messages", () => {
			test("a message becomes a full reference", () => {
				const message = { channelId, guildId, id:messageId };
				expect(parseReference(message as any)).toStrictEqual({ guildId, channelId, messageId:messageId, type:0 });
			});

			test("a null guildId becomes undefined", () => {
				const message = { channelId, guildId:null, id:messageId };
				expect(parseReference(message as any)).toStrictEqual({ guildId:undefined, channelId, messageId:messageId, type:0 });
			});

			test("QUIRK: a message reference ignores any type argument", () => {
				const message = { channelId, guildId, id:messageId };
				expect(parseReference(message as any, "channel")).toStrictEqual({ guildId, channelId, messageId:messageId, type:0 });
			});
		});

		describe("channels", () => {
			test("a guild channel becomes a reference without a messageId", () => {
				const channel = { guildId, id:channelId };
				expect(parseReference(channel as any)).toStrictEqual({ guildId, channelId, messageId:undefined, type:0 });
			});

			test("QUIRK: a channel without a guildId key still gets an undefined guildId", () => {
				const channel = { id:channelId };
				expect(parseReference(channel as any)).toStrictEqual({ guildId:undefined, channelId, messageId:undefined, type:0 });
			});

			test("QUIRK: anything with channelId takes the message path, even without a message id", () => {
				const channelLike = { channelId, guildId };
				expect(parseReference(channelLike as any)).toStrictEqual({ guildId, channelId, messageId:undefined, type:0 });
			});

			test("QUIRK: a channel-like object with an id yields a full reference via the message path", () => {
				const channelLike = { channelId, guildId, id:messageId };
				expect(parseReference(channelLike as any)).toStrictEqual({ guildId, channelId, messageId, type:0 });
			});
		});

		describe("nil input", () => {
			test("undefined yields undefined", () => {
				expect(parseReference(undefined)).toBeUndefined();
			});

			test("an empty string yields undefined", () => {
				expect(parseReference("", "channel")).toBeUndefined();
			});

			test("a non-url string yields undefined", () => {
				expect(parseReference("not a url", "message")).toBeUndefined();
			});
		});
	});
});
