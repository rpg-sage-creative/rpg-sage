import { describe, expect, test } from "vitest";
import { isUser } from "../../../build/index.js";

describe("types", () => {
	describe("typeGuards", () => {
		describe("isUser", () => {
			test("a user-like with createDM qualifies", () => {
				expect(isUser({ id:"1", createDM:() => undefined })).toBe(true);
			});

			test("QUIRK: the check is structural — a createDM key of any value qualifies", () => {
				expect(isUser({ createDM:undefined })).toBe(true);
			});

			test("QUIRK: an inherited createDM qualifies", () => {
				expect(isUser(Object.create({ createDM:undefined }))).toBe(true);
			});

			test("a channel-like without createDM does not qualify", () => {
				expect(isUser({ id:"1", isThread:() => false })).toBe(false);
			});

			test("an empty object does not qualify", () => {
				expect(isUser({ })).toBe(false);
			});

			test("null and undefined are not users", () => {
				expect(isUser(null as never)).toBe(false);
				expect(isUser(undefined as never)).toBe(false);
			});

			test("QUIRK: falsy values other than null and undefined are also false", () => {
				expect(isUser("" as never)).toBe(false);
				expect(isUser(0 as never)).toBe(false);
			});

			test("QUIRK: a partial user with createDM qualifies — the guard cannot see partial", () => {
				expect(isUser({ id:"1", partial:true, createDM:() => undefined })).toBe(true);
			});

			test("QUIRK: a getter is never invoked — in does not read values", () => {
				let called = false;
				expect(isUser({ get createDM() { called = true; return undefined; } })).toBe(true);
				expect(called).toBe(false);
			});

			test("QUIRK: deleting the key unqualifies", () => {
				const value = { createDM:() => undefined } as Record<string, unknown>;
				expect(isUser(value)).toBe(true);
				delete value.createDM;
				expect(isUser(value)).toBe(false);
			});

			test("QUIRK: a value with both createDM and isThread qualifies as a user", () => {
				expect(isUser({ createDM:() => undefined, isThread:() => false })).toBe(true);
			});

			test("QUIRK: repeated calls agree", () => {
				const value = { createDM:() => undefined };
				expect([isUser(value), isUser(value)]).toEqual([true, true]);
			});
		});
	});
});
