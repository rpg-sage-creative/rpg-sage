import type { Snowflake } from "@rsc-utils/id-utils";
import { describe, expect, test } from "vitest";
import { toChannelMention } from "../../build/index.js";

const id = "1234567890123456" as Snowflake;
const other = "9999999999999999" as Snowflake;

describe("mention", () => {
	describe("toChannelMention", () => {
		test("a snowflake becomes a channel mention", () => {
			expect(toChannelMention(id)).toBe(`<#${id}>`);
		});

		test("an object with an id resolves", () => {
			expect(toChannelMention({ id })).toBe(`<#${id}>`);
		});

		test("QUIRK: did wins over id on the same object", () => {
			expect(toChannelMention({ did:other, id })).toBe(`<#${other}>`);
		});

		test("undefined resolves to undefined", () => {
			expect(toChannelMention(undefined)).toBeUndefined();
		});

		test("an empty string resolves to undefined", () => {
			expect(toChannelMention("")).toBeUndefined();
		});

		test("a string that is not a snowflake resolves to undefined", () => {
			expect(toChannelMention("short")).toBeUndefined();
		});

		test("QUIRK: a 16-digit minimum means older short ids never resolve", () => {
			expect(toChannelMention("123456789012345")).toBeUndefined();
		});
	});
});
