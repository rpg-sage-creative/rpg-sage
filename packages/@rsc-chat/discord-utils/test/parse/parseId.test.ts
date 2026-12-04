import { describe, expect, test } from "vitest";
import { parseId } from "../../build/index.js";

const id = "1234567890123456";
const channelId = `<#${id}>`;
const roleId = `<@&${id}>`;
const userId = `<@${id}>`;
const userId2 = `<@!${id}>`;
const control = "control";

const guildId = "480488957889609733";
const channelIdFromUrl = "1182487240534937610";
const messageIdFromUrl = "1192628934014140476";
const channelUrl = `https://discord.com/channels/${guildId}/${channelIdFromUrl}`;
const messageUrl = `${channelUrl}/${messageIdFromUrl}`;

describe("parse", () => {
	describe("parseId", () => {
		describe("channel mentions and urls", () => {
			test("a channel mention parses", () => {
				expect(parseId(channelId, "channel")).toBe(id);
			});

			test("a role mention is not a channel", () => {
				expect(parseId(roleId, "channel")).toBeUndefined();
			});

			test("a user mention is not a channel", () => {
				expect(parseId(userId, "channel")).toBeUndefined();
			});

			test("a nickname user mention is not a channel", () => {
				expect(parseId(userId2, "channel")).toBeUndefined();
			});

			test("control text is not a channel", () => {
				expect(parseId(control, "channel")).toBeUndefined();
			});

			test("QUIRK: the regex is unanchored, so a padded mention still parses", () => {
				expect(parseId(` ${channelId} `, "channel")).toBe(id);
			});

			test("a channel url parses", () => {
				expect(parseId(channelUrl, "channel")).toBe(channelIdFromUrl);
			});

			test("a @me channel url parses", () => {
				expect(parseId(`https://discord.com/channels/@me/${channelIdFromUrl}`, "channel")).toBe(channelIdFromUrl);
			});

			test("a message url is not a channel", () => {
				expect(parseId(messageUrl, "channel")).toBeUndefined();
			});

			test("QUIRK: a short id inside a mention shape never parses — snowflakes are 16+ digits", () => {
				expect(parseId("<#123>", "channel")).toBeUndefined();
			});
		});

		describe("role mentions", () => {
			test("a role mention parses", () => {
				expect(parseId(roleId, "role")).toBe(id);
			});

			test("a channel mention is not a role", () => {
				expect(parseId(channelId, "role")).toBeUndefined();
			});

			test("a user mention is not a role", () => {
				expect(parseId(userId, "role")).toBeUndefined();
			});

			test("a nickname user mention is not a role", () => {
				expect(parseId(userId2, "role")).toBeUndefined();
			});

			test("control text is not a role", () => {
				expect(parseId(control, "role")).toBeUndefined();
			});

			test("QUIRK: roles never parse urls, even a channel url", () => {
				expect(parseId(channelUrl, "role")).toBeUndefined();
			});

			test("QUIRK: roles never parse urls, even a message url", () => {
				expect(parseId(messageUrl, "role")).toBeUndefined();
			});
		});

		describe("user mentions", () => {
			test("a user mention parses", () => {
				expect(parseId(userId, "user")).toBe(id);
			});

			test("a nickname user mention parses", () => {
				expect(parseId(userId2, "user")).toBe(id);
			});

			test("a channel mention is not a user", () => {
				expect(parseId(channelId, "user")).toBeUndefined();
			});

			test("a role mention is not a user", () => {
				expect(parseId(roleId, "user")).toBeUndefined();
			});

			test("control text is not a user", () => {
				expect(parseId(control, "user")).toBeUndefined();
			});

			test("QUIRK: users never parse urls", () => {
				expect(parseId(messageUrl, "user")).toBeUndefined();
			});
		});

		describe("message urls", () => {
			test("a message url parses", () => {
				expect(parseId(messageUrl, "message")).toBe(messageIdFromUrl);
			});

			test("a channel url is not a message", () => {
				expect(parseId(channelUrl, "message")).toBeUndefined();
			});

			test("QUIRK: messages never parse mentions", () => {
				expect(parseId(channelId, "message")).toBeUndefined();
			});

			test("QUIRK: a padded message url still parses", () => {
				expect(parseId(` ${messageUrl} `, "message")).toBe(messageIdFromUrl);
			});
		});

		describe("nil input", () => {
			test("undefined returns undefined", () => {
				expect(parseId(undefined, "channel")).toBeUndefined();
			});

			test("an empty string returns undefined", () => {
				expect(parseId("", "message")).toBeUndefined();
			});
		});
	});
});
