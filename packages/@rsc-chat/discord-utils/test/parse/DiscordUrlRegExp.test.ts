import { describe, expect, test } from "vitest";
import { ChannelUrlCaptureRegExp, ChannelUrlRegExp, ChannelUrlRegExpG, MessageUrlCaptureRegExp, MessageUrlRegExp, MessageUrlRegExpG } from "../../build/index.js";

const guildId = "480488957889609733";
const channelId = "1182487240534937610";
const messageId = "1192628934014140476";

const channelUrl = `https://discord.com/channels/${guildId}/${channelId}`;
const messageUrl = `${channelUrl}/${messageId}`;
const meChannelUrl = `https://discord.com/channels/@me/${channelId}`;

describe("DiscordUrlRegExp", () => {
	describe("ChannelUrlRegExp", () => {
		test("matches a guild channel url", () => {
			expect(ChannelUrlRegExp.test(channelUrl)).toBe(true);
		});

		test("matches a @me channel url", () => {
			expect(ChannelUrlRegExp.test(meChannelUrl)).toBe(true);
		});

		test("the negative lookahead rejects a url followed by a message id", () => {
			expect(ChannelUrlRegExp.test(messageUrl)).toBe(false);
		});

		test("DESIGN: a bare trailing slash is tolerated — only a following id trips the lookahead", () => {
			expect(ChannelUrlRegExp.test(`${channelUrl}/`)).toBe(true);
		});

		test("DESIGN: a slash followed by digits is still rejected as a message url", () => {
			expect(ChannelUrlRegExp.test(messageUrl)).toBe(false);
		});

		test("a sixteen-digit snowflake is the boundary", () => {
			expect(ChannelUrlRegExp.test(`https://discord.com/channels/${guildId}/1234567890123456`)).toBe(true);
		});

		test("a fifteen-digit snowflake is not a snowflake", () => {
			expect(ChannelUrlRegExp.test(`https://discord.com/channels/${guildId}/123456789012345`)).toBe(false);
		});

		test("QUIRK: unanchored, so a url embedded in prose matches", () => {
			expect(ChannelUrlRegExp.test(`see ${channelUrl} here`)).toBe(true);
		});

		test("http is not https", () => {
			expect(ChannelUrlRegExp.test(channelUrl.replace("https://", "http://"))).toBe(false);
		});

		test("discordapp.com is not discord.com", () => {
			expect(ChannelUrlRegExp.test(channelUrl.replace("discord.com", "discordapp.com"))).toBe(false);
		});

		test("the base regexps are not global", () => {
			expect(ChannelUrlRegExp.global).toBe(false);
			expect(MessageUrlRegExp.global).toBe(false);
		});
	});

	describe("MessageUrlRegExp", () => {
		test("matches a guild message url", () => {
			expect(MessageUrlRegExp.test(messageUrl)).toBe(true);
		});

		test("a channel url has no message id to match", () => {
			expect(MessageUrlRegExp.test(channelUrl)).toBe(false);
		});

		test("QUIRK: extra path after the message id still matches", () => {
			expect(MessageUrlRegExp.test(`${messageUrl}/attachments`)).toBe(true);
		});

		test("matches a @me message url", () => {
			expect(MessageUrlRegExp.test(`${meChannelUrl}/${messageId}`)).toBe(true);
		});
	});

	describe("capture regexps", () => {
		test("REGRESSION (c294f2a4): the channel capture exposes named groups", () => {
			const match = ChannelUrlCaptureRegExp.exec(channelUrl);
			expect(match && { ...match.groups }).toStrictEqual({ guildId, channelId });
		});

		test("REGRESSION (c294f2a4): the message capture exposes named groups", () => {
			const match = MessageUrlCaptureRegExp.exec(messageUrl);
			expect(match && { ...match.groups }).toStrictEqual({ guildId, channelId, messageId });
		});

		test("DESIGN: the guildId group captures the literal @me, not a snowflake", () => {
			const match = ChannelUrlCaptureRegExp.exec(meChannelUrl);
			expect(match && { ...match.groups }).toStrictEqual({ guildId:"@me", channelId });
		});

		test("the channel capture does not match a message url", () => {
			expect(ChannelUrlCaptureRegExp.exec(messageUrl)).toBeNull();
		});

		test("the message capture does not match a channel url", () => {
			expect(MessageUrlCaptureRegExp.exec(channelUrl)).toBeNull();
		});

		test("QUIRK: unanchored, so the capture fires inside surrounding prose", () => {
			const match = ChannelUrlCaptureRegExp.exec(`see ${channelUrl} here`);
			expect(match && { ...match.groups }).toStrictEqual({ guildId, channelId });
		});
	});

	describe("global clones", () => {
		const twoUrls = `a ${channelUrl} b ${meChannelUrl}`;

		test("globalizeRegExp flags the clones", () => {
			expect(ChannelUrlRegExpG.global).toBe(true);
			expect(MessageUrlRegExpG.global).toBe(true);
		});

		test("String.match finds every url", () => {
			expect(twoUrls.match(ChannelUrlRegExpG)).toStrictEqual([ channelUrl, meChannelUrl ]);
		});

		test("DESIGN: exec loops advance the shared lastIndex — reset it between uses", () => {
			ChannelUrlRegExpG.lastIndex = 0;
			expect(ChannelUrlRegExpG.exec(twoUrls)?.[0]).toBe(channelUrl);
			expect(ChannelUrlRegExpG.lastIndex).toBeGreaterThan(0);
			expect(ChannelUrlRegExpG.exec(twoUrls)?.[0]).toBe(meChannelUrl);
		});

		test("exhausting the exec loop resets lastIndex to zero", () => {
			ChannelUrlRegExpG.lastIndex = 0;
			ChannelUrlRegExpG.exec(twoUrls);
			ChannelUrlRegExpG.exec(twoUrls);
			expect(ChannelUrlRegExpG.exec(twoUrls)).toBeNull();
			expect(ChannelUrlRegExpG.lastIndex).toBe(0);
		});

		test("a stale lastIndex skips a leading url", () => {
			ChannelUrlRegExpG.lastIndex = 3;
			expect(ChannelUrlRegExpG.exec(twoUrls)?.[0]).toBe(meChannelUrl);
			ChannelUrlRegExpG.lastIndex = 0;
		});
	});
});
