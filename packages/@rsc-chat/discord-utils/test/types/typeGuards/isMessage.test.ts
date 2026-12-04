import { describe, expect, test } from "vitest";
import { isMessage } from "../../../build/index.js";

describe("types", () => {
	describe("typeGuards", () => {
		describe("isMessage", () => {
			test("a message-like with author qualifies", () => {
				expect(isMessage({ id:"1", author:{ id:"2" } })).toBe(true);
			});

			test("QUIRK: the check is structural — an author key of any value qualifies", () => {
				expect(isMessage({ author:undefined })).toBe(true);
			});

			test("QUIRK: an inherited author qualifies", () => {
				expect(isMessage(Object.create({ author:undefined }))).toBe(true);
			});

			test("a channel-like without author does not qualify", () => {
				expect(isMessage({ id:"1", isThread:() => false })).toBe(false);
			});

			test("an empty object does not qualify", () => {
				expect(isMessage({ })).toBe(false);
			});

			test("null and undefined are not messages", () => {
				expect(isMessage(null as never)).toBe(false);
				expect(isMessage(undefined as never)).toBe(false);
			});

			test("QUIRK: falsy values other than null and undefined are also false", () => {
				expect(isMessage("" as never)).toBe(false);
				expect(isMessage(0 as never)).toBe(false);
			});

			test("QUIRK: an interaction with user instead of author does not qualify", () => {
				expect(isMessage({ id:"1", user:{ id:"2" } })).toBe(false);
			});

			test("QUIRK: a partial message with author null still qualifies", () => {
				expect(isMessage({ author:null })).toBe(true);
			});

			test("QUIRK: a getter is never invoked — in does not read values", () => {
				let called = false;
				const value = { get author() { called = true; return undefined; } };
				expect(isMessage(value)).toBe(true);
				expect(called).toBe(false);
			});

			test("QUIRK: a Proxy has trap decides the result", () => {
				expect(isMessage(new Proxy({ }, { has:() => true }))).toBe(true);
			});

			test("QUIRK: deleting the key unqualifies", () => {
				const value = { author:{ id:"1" } } as Record<string, unknown>;
				expect(isMessage(value)).toBe(true);
				delete value.author;
				expect(isMessage(value)).toBe(false);
			});

			test("QUIRK: a message with both author and isThread qualifies as a message", () => {
				expect(isMessage({ author:{ }, isThread:() => false })).toBe(true);
			});

			test("QUIRK: repeated calls agree", () => {
				const value = { author:{ id:"1" } };
				expect([isMessage(value), isMessage(value)]).toEqual([true, true]);
			});
		});
	});
});
