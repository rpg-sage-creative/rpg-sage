import { describe, expect, test } from "vitest";
import { toMessageUrl } from "../../build/index.js";

describe("url", () => {
	describe("toMessageUrl", () => {
		test("a MessageReference produces a three-segment @me url", () => {
			const ref = { guildId: undefined, channelId: "1182487240534937610", messageId: "1192628934014140476", type: 0 };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/@me/1182487240534937610/1192628934014140476");
		});

		test("a MessageReference with a guildId produces a three-segment guild url", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", messageId: "1192628934014140476", type: 0 };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610/1192628934014140476");
		});

		test("QUIRK: MessageReference partials may omit type", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", messageId: "1192628934014140476" };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610/1192628934014140476");
		});

		test("a falsy messageId cannot produce a url", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", messageId: "" };
			expect(toMessageUrl(ref as never)).toBeUndefined();
		});

		test("QUIRK: a Message url wins over its id, even when they disagree", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", id: "1192628934014140476", url: "https://discord.com/channels/963531189254238278/1182487240534937610/1192628934014140476" };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/963531189254238278/1182487240534937610/1192628934014140476");
		});

		test("a falsy url falls back to the id", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", id: "1192628934014140476", url: "" };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610/1192628934014140476");
		});

		test("a Message without a guildId produces an @me url", () => {
			const ref = { channelId: "1182487240534937610", id: "1192628934014140476" };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/@me/1182487240534937610/1192628934014140476");
		});

		test("a Message without a url or id cannot produce a url", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610" };
			expect(toMessageUrl(ref as never)).toBeUndefined();
		});

		test("an empty object has neither messageId nor url/id", () => {
			expect(toMessageUrl({ } as never)).toBeUndefined();
		});

		test("QUIRK: a messageId key wins over url/id keys on the same object", () => {
			const ref = { guildId: "480488957889609733", channelId: "1182487240534937610", messageId: "1192628934014140476", id: "999", url: "https://example.com" };
			expect(toMessageUrl(ref as never)).toBe("https://discord.com/channels/480488957889609733/1182487240534937610/1192628934014140476");
		});

		test("falsy refs produce undefined", () => {
			expect(toMessageUrl(null as never)).toBeUndefined();
			expect(toMessageUrl(undefined as never)).toBeUndefined();
		});
	});
});
