import { describe, expect, test } from "vitest";
import { isGuildBasedChannel } from "../../../build/index.js";

const channel = { id:"1", isThread:() => false } as any;
const guildChannel = { ...channel, guild:{ id:"2" } };

describe("types", () => {
	describe("typeGuards", () => {
		describe("isGuildBasedChannel", () => {
			test("a channel with a guild qualifies", () => {
				expect(isGuildBasedChannel(guildChannel)).toBe(true);
			});

			test("a channel without a guild does not qualify", () => {
				expect(isGuildBasedChannel(channel)).toBe(false);
			});

			test("QUIRK: a guild without isThread does not qualify — isChannel gates first", () => {
				expect(isGuildBasedChannel({ guild:{ id:"2" } } as any)).toBe(false);
			});

			test("QUIRK: a guild key of any value qualifies", () => {
				expect(isGuildBasedChannel({ ...channel, guild:undefined })).toBe(true);
			});

			test("QUIRK: an inherited guild on the prototype qualifies", () => {
				const value = Object.assign(Object.create({ guild:{ } }), channel);
				expect(isGuildBasedChannel(value as any)).toBe(true);
			});

			test("an empty object does not qualify", () => {
				expect(isGuildBasedChannel({ } as any)).toBe(false);
			});

			test("null and undefined do not qualify", () => {
				expect(isGuildBasedChannel(null as never)).toBe(false);
				expect(isGuildBasedChannel(undefined as never)).toBe(false);
			});

			test("QUIRK: falsy values short-circuit before the channel check", () => {
				expect(isGuildBasedChannel("" as never)).toBe(false);
			});

			test("QUIRK: a user-like with guild but no isThread does not qualify", () => {
				expect(isGuildBasedChannel({ createDM:() => undefined, guild:{ } } as any)).toBe(false);
			});

			test("QUIRK: a thread channel with guild qualifies", () => {
				expect(isGuildBasedChannel({ isThread:() => true, guild:{ } } as any)).toBe(true);
			});

			test("QUIRK: repeated calls agree", () => {
				expect([isGuildBasedChannel(guildChannel), isGuildBasedChannel(channel)]).toEqual([true, false]);
			});

			test("QUIRK: deleting the guild key unqualifies", () => {
				const value = { ...channel, guild:{ } } as Record<string, unknown>;
				expect(isGuildBasedChannel(value as any)).toBe(true);
				delete value.guild;
				expect(isGuildBasedChannel(value as any)).toBe(false);
			});
		});
	});
});
