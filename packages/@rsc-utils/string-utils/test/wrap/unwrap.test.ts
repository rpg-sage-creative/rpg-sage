import { describe, expect, test } from "vitest";
import { unwrap } from "../../build/index.js";

describe("wrap", () => {
	describe("unwrap", () => {

		test(`unwrap("(value)", "()") === "value"`, () => {
			expect(unwrap("(value)", "()")).toBe("value");
		});

		test(`unwrap("[value]", "[]") === "value"`, () => {
			expect(unwrap("[value]", "[]")).toBe("value");
		});

		test(`multi-char even pair: unwrap("[[value]]", "[[]]") === "value"`, () => {
			expect(unwrap("[[value]]", "[[]]")).toBe("value");
		});

		test(`triple-nested pair: unwrap("[[[value]]]", "[[[]]]") === "value"`, () => {
			expect(unwrap("[[[value]]]", "[[[]]]")).toBe("value");
		});

		test(`odd single char unwraps both sides: unwrap("'value'", "'") === "value"`, () => {
			expect(unwrap("'value'", "'")).toBe("value");
		});

		test(`even double char: unwrap("'value'", "''") === "value"`, () => {
			expect(unwrap("'value'", "''")).toBe("value");
		});

		test(`odd triple char: unwrap("'''value'''", "'''") === "value"`, () => {
			expect(unwrap("'''value'''", "'''")).toBe("value");
		});

		test(`odd multi-char right side is reversed: unwrap("'|:value:|'", "'|:") === "value"`, () => {
			expect(unwrap("'|:value:|'", "'|:")).toBe("value");
		});

		test(`unwraps multiple layers in one call: unwrap("((v))", "()") === "v" (loop quirk)`, () => {
			expect(unwrap("((v))", "()")).toBe("v");
		});

		test(`partial wrapping is left alone: unwrap("(v", "()") === "(v"`, () => {
			expect(unwrap("(v", "()")).toBe("(v");
		});

		test(`empty chars returns the input unchanged (guard runs before splitWrapChars, so no throw)`, () => {
			expect(unwrap("(v)", "")).toBe("(v)");
		});

		test(`null is returned as-is`, () => {
			expect(unwrap(null, "()")).toBeNull();
		});

		test(`undefined is returned as-is`, () => {
			expect(unwrap(undefined, "()")).toBeUndefined();
		});

		describe(`angle brackets (discord url suppression)`, () => {

			test(`unwrap("<https://google.com>", "<>") === "https://google.com"`, () => {
				expect(unwrap("<https://google.com>", "<>")).toBe("https://google.com");
			});

			test(`a bare url is returned unchanged`, () => {
				expect(unwrap("https://google.com", "<>")).toBe("https://google.com");
			});

			test(`unwrap("<>", "<>") === ""`, () => {
				expect(unwrap("<>", "<>")).toBe("");
			});

			test(`an inner < survives unwrapping: unwrap("<a<b>", "<>") === "a<b"`, () => {
				expect(unwrap("<a<b>", "<>")).toBe("a<b");
			});

			test(`partial wrapping is left alone: unwrap("<hello", "<>") === "<hello"`, () => {
				expect(unwrap("<hello", "<>")).toBe("<hello");
			});

			test(`partial wrapping is left alone: unwrap("hello>", "<>") === "hello>"`, () => {
				expect(unwrap("hello>", "<>")).toBe("hello>");
			});

			test(`spaces survive unwrapping: unwrap("<hello there>", "<>") === "hello there"`, () => {
				expect(unwrap("<hello there>", "<>")).toBe("hello there");
			});

			test(`empty string short-circuits through the nil guard`, () => {
				expect(unwrap("", "<>")).toBe("");
			});

			test(`string | undefined input narrows to string | undefined (OrUndefined overload)`, () => {
				const value: string | undefined = "<https://google.com>";
				const unwrapped: string | undefined = unwrap(value, "<>");
				expect(unwrapped).toBe("https://google.com");
			});

			test(`undefined input narrows to undefined, not Optional (OrUndefined overload)`, () => {
				const value: string | undefined = undefined;
				const unwrapped: string | undefined = unwrap(value, "<>");
				expect(unwrapped).toBeUndefined();
			});

		});

	});
});
