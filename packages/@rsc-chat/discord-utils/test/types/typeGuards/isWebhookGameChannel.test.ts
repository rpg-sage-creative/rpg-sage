import { ChannelType } from "discord.js";
import { describe, expect, test } from "vitest";
import { isWebhookGameChannel } from "../../../build/index.js";

const text = { id:"1", isThread:() => false, type:ChannelType.GuildText };
const forum = { id:"2", isThread:() => false, type:ChannelType.GuildForum };

describe("types", () => {
	describe("typeGuards", () => {
		describe("isWebhookGameChannel", () => {
			test("a text channel with fetchWebhooks qualifies", () => {
				expect(isWebhookGameChannel({ ...text, fetchWebhooks:() => undefined })).toBe(true);
			});

			test("a forum channel with fetchWebhooks qualifies", () => {
				expect(isWebhookGameChannel({ ...forum, fetchWebhooks:() => undefined })).toBe(true);
			});

			test("QUIRK: a game channel without fetchWebhooks does not qualify", () => {
				expect(isWebhookGameChannel(text)).toBe(false);
			});

			test("QUIRK: the check is structural — a fetchWebhooks key of any value qualifies", () => {
				expect(isWebhookGameChannel({ ...text, fetchWebhooks:undefined })).toBe(true);
			});

			test("QUIRK: an inherited fetchWebhooks qualifies", () => {
				const value = Object.assign(Object.create({ fetchWebhooks:undefined }), text);
				expect(isWebhookGameChannel(value)).toBe(true);
			});

			test("QUIRK: fetchWebhooks without the game-channel shape does not qualify", () => {
				expect(isWebhookGameChannel({ fetchWebhooks:() => undefined })).toBe(false);
			});

			test("QUIRK: a category channel with fetchWebhooks does not qualify — it is not a game channel", () => {
				expect(isWebhookGameChannel({ id:"3", isThread:() => false, type:ChannelType.GuildCategory, fetchWebhooks:() => undefined })).toBe(false);
			});

			test("QUIRK: a thread with fetchWebhooks does not qualify", () => {
				expect(isWebhookGameChannel({ isThread:() => true, type:ChannelType.PublicThread, fetchWebhooks:() => undefined })).toBe(false);
			});

			test("QUIRK: a DM channel with fetchWebhooks does not qualify", () => {
				expect(isWebhookGameChannel({ isThread:() => false, type:ChannelType.DM, fetchWebhooks:() => undefined })).toBe(false);
			});

			test("null and undefined do not qualify", () => {
				expect(isWebhookGameChannel(null as never)).toBe(false);
				expect(isWebhookGameChannel(undefined)).toBe(false);
			});

			test("QUIRK: falsy values short-circuit to false", () => {
				expect(isWebhookGameChannel("" as never)).toBe(false);
			});

			test("QUIRK: deleting the fetchWebhooks key unqualifies", () => {
				const value = { ...text, fetchWebhooks:undefined } as Record<string, unknown>;
				expect(isWebhookGameChannel(value)).toBe(true);
				delete value.fetchWebhooks;
				expect(isWebhookGameChannel(value)).toBe(false);
			});

			test("QUIRK: repeated calls agree", () => {
				const value = { ...text, fetchWebhooks:() => undefined };
				expect([isWebhookGameChannel(value), isWebhookGameChannel(text)]).toEqual([true, false]);
			});

			test("QUIRK: the ladder is stable — game channel then webhook support", () => {
				expect([isWebhookGameChannel(text), isWebhookGameChannel(forum)]).toEqual([true, true]);
			});
		});
	});
});
