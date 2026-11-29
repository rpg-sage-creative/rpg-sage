import { describe, expect, test } from "vitest";
import { isHexColorString } from "../build/index.js";

describe("color", () => {
	describe("isHexColorString", () => {

		describe("rejects non-hex values", () => {

			test(`rgb strings are not hex`, () => {
				expect(isHexColorString("rgb(128,255,0)")).toBe(false);
			});

			test(`rgba strings are not hex`, () => {
				expect(isHexColorString("rgba(128,255,0,0.5)")).toBe(false);
			});

			test(`"#12" (two digits) is rejected`, () => {
				expect(isHexColorString("#12")).toBe(false);
			});

			test(`"#12345" (five digits) is rejected`, () => {
				expect(isHexColorString("#12345")).toBe(false);
			});

			test(`"#1234567" (seven digits) is rejected`, () => {
				expect(isHexColorString("#1234567")).toBe(false);
			});

			test(`"#123456789" (nine digits) is rejected`, () => {
				expect(isHexColorString("#123456789")).toBe(false);
			});

			test(`empty/nullish inputs are false`, () => {
				expect(isHexColorString("")).toBe(false);
				expect(isHexColorString(null)).toBe(false);
				expect(isHexColorString(undefined)).toBe(false);
			});

		});

		describe("accepts the four valid digit counts", () => {

			test(`"#000" (three digits) is true`, () => {
				expect(isHexColorString("#000")).toBe(true);
			});

			test(`"#1111" (four digits, shorthand with alpha) is true`, () => {
				expect(isHexColorString("#1111")).toBe(true);
			});

			test(`"#aaaaaa" (six digits) is true`, () => {
				expect(isHexColorString("#aaaaaa")).toBe(true);
			});

			test(`"#ffffffff" (eight digits) is true`, () => {
				expect(isHexColorString("#ffffffff")).toBe(true);
			});

		});

		describe("withAlpha narrows the test", () => {

			test(`hex with withAlpha=true → false`, () => {
				expect(isHexColorString("#80ff00", true)).toBe(false);
			});

			test(`hex with withAlpha=false → true`, () => {
				expect(isHexColorString("#80ff00", false)).toBe(true);
			});

			test(`hexa with withAlpha=true → true`, () => {
				expect(isHexColorString("#80ff0080", true)).toBe(true);
			});

			test(`hexa with withAlpha=false → false`, () => {
				expect(isHexColorString("#80ff0080", false)).toBe(false);
			});

			test(`omitted withAlpha accepts either form`, () => {
				expect(isHexColorString("#80ff00")).toBe(true);
				expect(isHexColorString("#80ff0080")).toBe(true);
			});

		});

		describe("quirks", () => {

			test(`the 0x prefix is accepted as an alias for #`, () => {
				expect(isHexColorString("0x80ff00")).toBe(true);
				expect(isHexColorString("0x80FF0080")).toBe(true);
			});

			test(`hex digits are case-insensitive`, () => {
				expect(isHexColorString("#AAaAaa")).toBe(true);
			});

			test(`outer whitespace is trimmed but inner whitespace breaks the match`, () => {
				expect(isHexColorString(" #80ff00 ")).toBe(true);
				expect(isHexColorString("#80f f00")).toBe(false);
			});

		});

	});
});
