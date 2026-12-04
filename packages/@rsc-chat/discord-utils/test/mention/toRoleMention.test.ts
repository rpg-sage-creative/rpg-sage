import type { Snowflake } from "@rsc-utils/id-utils";
import { describe, expect, test } from "vitest";
import { toRoleMention } from "../../build/index.js";

const id = "1234567890123456" as Snowflake;

describe("mention", () => {
	describe("toRoleMention", () => {
		test("a snowflake becomes a role mention", () => {
			expect(toRoleMention(id)).toBe(`<@&${id}>`);
		});

		test("an object with an id resolves", () => {
			expect(toRoleMention({ id })).toBe(`<@&${id}>`);
		});

		test("undefined resolves to undefined", () => {
			expect(toRoleMention(undefined)).toBeUndefined();
		});

		test("an empty string resolves to undefined", () => {
			expect(toRoleMention("")).toBeUndefined();
		});

		test("a string that is not a snowflake resolves to undefined", () => {
			expect(toRoleMention("short")).toBeUndefined();
		});

		test("QUIRK: a mention string is not re-resolvable, only raw snowflakes are", () => {
			expect(toRoleMention(`<@&${id}>` as Snowflake)).toBeUndefined();
		});
	});
});
