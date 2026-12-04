import type { Snowflake } from "@rsc-utils/id-utils";
import { describe, expect, test } from "vitest";
import { toUserMention } from "../../build/index.js";

const id = "1234567890123456" as Snowflake;

describe("mention", () => {
	describe("toUserMention", () => {
		test("a snowflake becomes a user mention", () => {
			expect(toUserMention(id)).toBe(`<@${id}>`);
		});

		test("an object with an id resolves", () => {
			expect(toUserMention({ id })).toBe(`<@${id}>`);
		});

		test("undefined resolves to undefined", () => {
			expect(toUserMention(undefined)).toBeUndefined();
		});

		test("an empty string resolves to undefined", () => {
			expect(toUserMention("")).toBeUndefined();
		});

		test("a string that is not a snowflake resolves to undefined", () => {
			expect(toUserMention("short")).toBeUndefined();
		});

		test("QUIRK: a mention string is not re-resolvable, only raw snowflakes are", () => {
			expect(toUserMention(`<@${id}>` as Snowflake)).toBeUndefined();
		});

		test("discord.js userMention output is stable for the same id", () => {
			expect(toUserMention(id)).toBe(toUserMention(id));
		});
	});
});
