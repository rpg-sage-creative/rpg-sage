import { describe, expect, test } from "vitest";
import { toChannelUrl } from "../../build/index.js";

describe("url", () => {
	describe("toChannelUrl", () => {
		test("a reference with a channelId and no guildId produces an @me url", () => {
			const ref = { guildId: undefined, channelId: "1182487240534937610", messageId: undefined, type: 0 };
			expect(toChannelUrl(ref as never)).toBe("https://discord.com/channels/@me/1182487240534937610");
		});

		test("a reference with a channelId and guildId produces a guild url", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", messageId: undefined, type: 0 };
			expect(toChannelUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610");
		});

		test("a non-DM channel uses its guildId and id", () => {
			const channel = { id: "1182487240534937610", guildId: "480488957889609733", isDMBased: () => false };
			expect(toChannelUrl(channel as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610");
		});

		test("a DM channel produces an @me url", () => {
			const channel = { id: "1182487240534937610", isDMBased: () => true };
			expect(toChannelUrl(channel as never)).toBe("https://discord.com/channels/@me/1182487240534937610");
		});

		test("QUIRK: a non-DM channel without a guildId still produces an @me url", () => {
			const channel = { id: "1182487240534937610", guildId: undefined, isDMBased: () => false };
			expect(toChannelUrl(channel as never)).toBe("https://discord.com/channels/@me/1182487240534937610");
		});

		test("QUIRK: the channelId branch wins over isDMBased", () => {
			const ref = { id: "1", channelId: "1182487240534937610", guildId: "480488957889609733", isDMBased: () => true };
			expect(toChannelUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610");
		});

		test("QUIRK: ids are not validated, so an empty channelId produces an empty segment", () => {
			const ref = { guildId: "480488957889609733", channelId: "" };
			expect(toChannelUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/");
		});

		test("QUIRK: a channel without isDMBased throws instead of returning undefined", () => {
			expect(() => toChannelUrl({ id: "1" } as never)).toThrow(TypeError);
		});

		test("null and undefined produce undefined", () => {
			expect(toChannelUrl(null as never)).toBeUndefined();
			expect(toChannelUrl(undefined as never)).toBeUndefined();
		});

		test("QUIRK: falsy refs other than null and undefined also produce undefined", () => {
			expect(toChannelUrl("" as never)).toBeUndefined();
			expect(toChannelUrl(0 as never)).toBeUndefined();
		});
	});
});
