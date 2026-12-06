import { describe, expect, test } from "vitest";
import { isChannel } from "../../../build/index.js";

describe("types", () => {
	describe("typeGuards", () => {
		describe("isChannel", () => {
			test("a channel-like with isThread qualifies", () => {
				expect(isChannel({ id:"1", isThread:() => false } as any)).toBe(true);
			});

			test("QUIRK: the check is structural — an isThread key of any value qualifies", () => {
				expect(isChannel({ isThread:undefined } as any)).toBe(true);
			});

			test("QUIRK: an inherited isThread qualifies — the guard uses in, not hasOwn", () => {
				expect(isChannel(Object.create({ isThread:undefined }))).toBe(true);
			});

			test("a user-like value without isThread does not qualify", () => {
				expect(isChannel({ id:"1", createDM:() => undefined } as any)).toBe(false);
			});

			test("an empty object does not qualify", () => {
				expect(isChannel({ } as any)).toBe(false);
			});

			test("null and undefined are not channels", () => {
				expect(isChannel(null as never)).toBe(false);
				expect(isChannel(undefined as never)).toBe(false);
			});

			test("QUIRK: falsy values other than null and undefined are also false", () => {
				expect(isChannel("" as never)).toBe(false);
				expect(isChannel(0 as never)).toBe(false);
			});

			test("QUIRK: any truthy primitive throws — in rejects non-objects", () => {
				expect(() => isChannel("isThread" as never)).toThrow(TypeError);
				expect(() => isChannel(1 as never)).toThrow(TypeError);
			});

			test("QUIRK: a throwing getter is never invoked — in does not read values", () => {
				let called = false;
				const value = { get isThread() { called = true; return undefined; } };
				expect(isChannel(value as any)).toBe(true);
				expect(called).toBe(false);
			});

			test("QUIRK: a Proxy has trap decides the result", () => {
				expect(isChannel(new Proxy({ }, { has:() => true }) as any)).toBe(true);
				expect(isChannel(new Proxy({ isThread:undefined }, { has:() => false }) as any)).toBe(false);
			});

			test("QUIRK: near-miss key spellings do not qualify", () => {
				expect(isChannel({ isthread:undefined } as any)).toBe(false);
				expect(isChannel({ isThreadX:undefined } as any)).toBe(false);
			});

			test("QUIRK: a thread (isThread true) and a plain channel both qualify", () => {
				expect([isChannel({ isThread:() => true } as any), isChannel({ isThread:() => false } as any)]).toEqual([true, true]);
			});

			test("QUIRK: deleting the key unqualifies", () => {
				const value = { isThread:undefined } as Record<string, unknown>;
				expect(isChannel(value as any)).toBe(true);
				delete value.isThread;
				expect(isChannel(value as any)).toBe(false);
			});

			test("QUIRK: a null-prototype object qualifies only with the key", () => {
				expect(isChannel(Object.assign(Object.create(null), { isThread:undefined }))).toBe(true);
				expect(isChannel(Object.create(null))).toBe(false);
			});

			test("QUIRK: the guard is pure — repeated calls agree", () => {
				const value = { isThread:() => false };
				expect([isChannel(value as any), isChannel(value as any)]).toEqual([true, true]);
			});
		});
	});
});
