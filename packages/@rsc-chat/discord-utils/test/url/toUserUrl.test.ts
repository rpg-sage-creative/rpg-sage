import { describe, expect, test } from "vitest";
import { toUserUrl } from "../../build/index.js";

const userId = "1140421024777781340";
const otherId = "1192628934014140476";

describe("url", () => {
	describe("toUserUrl", () => {
		test("a snowflake string produces a user url", () => {
			expect(toUserUrl(userId)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("a resolvable with userId produces a user url", () => {
			expect(toUserUrl({ userId } as never)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("a User-like resolvable with user.id produces a user url", () => {
			expect(toUserUrl({ user: { id: userId } } as never)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("QUIRK: userId wins over user.id", () => {
			expect(toUserUrl({ userId, user: { id: otherId } } as never)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("QUIRK: a bare id falls through to resolveSnowflake", () => {
			expect(toUserUrl({ id: userId } as never)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("QUIRK: a deprecated did also resolves", () => {
			expect(toUserUrl({ did: userId } as never)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("QUIRK: did wins over id", () => {
			expect(toUserUrl({ did: userId, id: otherId } as never)).toBe(`https://discordapp.com/users/${userId}`);
		});

		test("QUIRK: a non-snowflake string produces undefined", () => {
			expect(toUserUrl("user-id" as never)).toBeUndefined();
		});

		test("QUIRK: snowflakes must be at least 16 digits", () => {
			expect(toUserUrl("123" as never)).toBeUndefined();
		});

		test("a resolvable with an empty userId produces undefined", () => {
			expect(toUserUrl({ userId: "" } as never)).toBeUndefined();
		});

		test("QUIRK: a resolvable with user.id that is not a snowflake produces undefined", () => {
			expect(toUserUrl({ user: { id: "user-id" } } as never)).toBeUndefined();
		});

		test("QUIRK: a resolvable with no id-like key produces undefined", () => {
			expect(toUserUrl({ argKey: "key" } as never)).toBeUndefined();
		});

		test("null and undefined produce undefined", () => {
			expect(toUserUrl(null as never)).toBeUndefined();
			expect(toUserUrl(undefined as never)).toBeUndefined();
		});

		test("QUIRK: falsy refs other than null and undefined produce undefined", () => {
			expect(toUserUrl("" as never)).toBeUndefined();
			expect(toUserUrl(0 as never)).toBeUndefined();
		});

		test("QUIRK: a userId key with value undefined falls through to resolveSnowflake of the object", () => {
			expect(toUserUrl({ userId: undefined } as never)).toBeUndefined();
		});

		test("the url host is discordapp.com, not discord.com", () => {
			expect(toUserUrl(userId)).toMatch(/^https:\/\/discordapp\.com\/users\//);
		});
	});
});
