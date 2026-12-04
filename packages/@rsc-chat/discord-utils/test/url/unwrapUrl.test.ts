import { describe, expect, test } from "vitest";
import { unwrapUrl } from "../../build/index.js";

describe("url", () => {
	describe("unwrapUrl", () => {
		test("a wrapped url loses its angle brackets", () => {
			expect(unwrapUrl("<https://google.com>")).toBe("https://google.com");
		});

		test("an unwrapped url passes through", () => {
			expect(unwrapUrl("https://google.com")).toBe("https://google.com");
		});

		test("null passes through the falsy guard", () => {
			expect(unwrapUrl(null)).toBeNull();
		});

		test("undefined passes through the falsy guard", () => {
			expect(unwrapUrl(undefined)).toBeUndefined();
		});

		test("an empty string passes through the falsy guard", () => {
			expect(unwrapUrl("")).toBe("");
		});

		test("QUIRK: empty angle brackets unwrap to an empty string", () => {
			expect(unwrapUrl("<>")).toBe("");
		});

		test("QUIRK: only the outer characters are tested, so <a<b> is unwrapped", () => {
			expect(unwrapUrl("<a<b>")).toBe("a<b");
		});

		test("text with a leading angle bracket but no trailing one passes through", () => {
			expect(unwrapUrl("<hello")).toBe("<hello");
		});

		test("text with a trailing angle bracket but no leading one passes through", () => {
			expect(unwrapUrl("hello>")).toBe("hello>");
		});

		test("QUIRK: a wrapped non-url is still unwrapped — emptiness is all that is checked", () => {
			expect(unwrapUrl("<hello there>")).toBe("hello there");
		});
	});
});
