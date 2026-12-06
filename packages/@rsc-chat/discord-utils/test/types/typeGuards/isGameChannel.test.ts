import { ChannelType } from "discord.js";
import { describe, expect, test } from "vitest";
import { isGameChannel } from "../../../build/index.js";

const game = (type:ChannelType) => ({ id:"1", isThread:() => false, type } as any);

describe("types", () => {
	describe("typeGuards", () => {
		describe("isGameChannel", () => {
			test("a guild text channel qualifies", () => {
				expect(isGameChannel(game(ChannelType.GuildText))).toBe(true);
			});

			test("a category channel qualifies", () => {
				expect(isGameChannel(game(ChannelType.GuildCategory))).toBe(true);
			});

			test("a forum channel qualifies", () => {
				expect(isGameChannel(game(ChannelType.GuildForum))).toBe(true);
			});

			test("a public thread qualifies", () => {
				expect(isGameChannel({ id:"1", isThread:() => true, type:ChannelType.PublicThread } as any)).toBe(true);
			});

			test("a private thread qualifies", () => {
				expect(isGameChannel({ id:"1", isThread:() => true, type:ChannelType.PrivateThread } as any)).toBe(true);
			});

			test("QUIRK: isThread must be a key — a text channel without it does not qualify", () => {
				expect(isGameChannel({ id:"1", type:ChannelType.GuildText } as any)).toBe(false);
			});

			test("QUIRK: isThread of any value satisfies the key check", () => {
				expect(isGameChannel({ id:"1", isThread:undefined, type:ChannelType.GuildText } as any)).toBe(true);
			});

			test("a DM channel does not qualify", () => {
				expect(isGameChannel(game(ChannelType.DM))).toBe(false);
			});

			test("QUIRK: a news channel does not qualify — the allow-list is exact", () => {
				expect(isGameChannel(game(ChannelType.GuildNews))).toBe(false);
			});

			test("QUIRK: a stage channel does not qualify", () => {
				expect(isGameChannel(game(ChannelType.GuildStageVoice))).toBe(false);
			});

			test("QUIRK: a voice channel does not qualify even though Sage supports it elsewhere", () => {
				expect(isGameChannel(game(ChannelType.GuildVoice))).toBe(false);
			});

			test("QUIRK: a user-like with isThread but no type does not qualify", () => {
				expect(isGameChannel({ createDM:() => undefined, isThread:() => false } as any)).toBe(false);
			});

			test("QUIRK: a raw numeric type matches the enum value", () => {
				expect(isGameChannel({ isThread:() => false, type:0 } as any)).toBe(true);
			});

			test("QUIRK: a string type never matches — comparison is strict", () => {
				expect(isGameChannel({ isThread:() => false, type:"0" } as any)).toBe(false);
			});

			test("undefined does not qualify", () => {
				expect(isGameChannel(undefined)).toBe(false);
			});

			test("QUIRK: falsy values short-circuit to false", () => {
				expect(isGameChannel(0 as never)).toBe(false);
			});

			test("QUIRK: an empty object does not qualify", () => {
				expect(isGameChannel({ } as any)).toBe(false);
			});

			test("QUIRK: a thread type with isThread false still qualifies — the key check ignores values", () => {
				expect(isGameChannel({ isThread:() => false, type:ChannelType.PublicThread } as any)).toBe(true);
			});

			test("QUIRK: repeated calls agree", () => {
				const value = game(ChannelType.GuildText);
				expect([isGameChannel(value), isGameChannel(value)]).toEqual([true, true]);
			});

			test("QUIRK: the whole supported set is stable in one pass", () => {
				const types = [ChannelType.GuildText, ChannelType.GuildCategory, ChannelType.GuildForum, ChannelType.DM, ChannelType.GuildVoice];
				expect(types.map(type => isGameChannel(game(type)))).toEqual([true, true, true, false, false]);
			});
		});
	});
});
