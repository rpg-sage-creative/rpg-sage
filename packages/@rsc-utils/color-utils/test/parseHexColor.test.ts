import { describe, expect, test } from "vitest";
import { parseHexColor } from "../build/index.js";

describe("color", () => {
	describe("parseHexColor", () => {

		describe("invalid values return undefined", () => {

			test(`"#12" (two digits) is not a color`, () => {
				expect(parseHexColor("#12")).toBe(undefined);
			});

			test(`"#12345" (five digits) is not a color`, () => {
				expect(parseHexColor("#12345")).toBe(undefined);
			});

			test(`"#1234567" (seven digits) is not a color`, () => {
				expect(parseHexColor("#1234567")).toBe(undefined);
			});

			test(`"#123456789" (nine digits) is not a color`, () => {
				expect(parseHexColor("#123456789")).toBe(undefined);
			});

			test(`an rgb string never parses as hex`, () => {
				expect(parseHexColor("rgb(1,2,3)")).toBe(undefined);
			});

			test(`empty/nullish inputs return undefined`, () => {
				expect(parseHexColor("")).toBe(undefined);
				expect(parseHexColor(null)).toBe(undefined);
				expect(parseHexColor(undefined)).toBe(undefined);
			});

		});

		describe("shorthand values expand to full digits", () => {

			test(`"#000" expands to "#000000"`, () => {
				expect(parseHexColor("#000")).toBe("#000000");
			});

			test(`"0x000" — the 0x prefix is accepted like #`, () => {
				expect(parseHexColor("0x000")).toBe("#000000");
			});

			test(`"0xfAf" expands and lowercases to "#ffaaff"`, () => {
				expect(parseHexColor("0xfAf")).toBe("#ffaaff");
			});

			test(`"#1111" (four-digit shorthand) expands all four digits, including alpha: "#11111111"`, () => {
				expect(parseHexColor("#1111")).toBe("#11111111");
			});

			test(`"#1111" with includeAlpha=false keeps the expanded rgb portion: "#111111"`, () => {
				expect(parseHexColor("#1111", false)).toBe("#111111");
			});

			test(`"#1111" with includeAlpha=true keeps all eight digits`, () => {
				expect(parseHexColor("#1111", true)).toBe("#11111111");
			});

		});

		describe("full values are lowercased and passed through", () => {

			test(`"#aaAAaa" is lowercased`, () => {
				expect(parseHexColor("#aaAAaa")).toBe("#aaaaaa");
			});

			test(`"#fFfFfFfF" is lowercased`, () => {
				expect(parseHexColor("#fFfFfFfF")).toBe("#ffffffff");
			});

		});

		describe("includeAlpha controls the alpha digits", () => {

			test(`hex without includeAlpha → unchanged 6 digits`, () => {
				expect(parseHexColor("#80ff00")).toBe("#80ff00");
			});

			test(`hex with includeAlpha=true → padded with "ff"`, () => {
				expect(parseHexColor("#80ff00", true)).toBe("#80ff00ff");
			});

			test(`hex with includeAlpha=false → unchanged 6 digits`, () => {
				expect(parseHexColor("#80ff00", false)).toBe("#80ff00");
			});

			test(`hexa without includeAlpha → alpha kept`, () => {
				expect(parseHexColor("#80ff0080")).toBe("#80ff0080");
			});

			test(`hexa with includeAlpha=true → unchanged 8 digits`, () => {
				expect(parseHexColor("#80ff0080", true)).toBe("#80ff0080");
			});

			test(`hexa with includeAlpha=false → alpha dropped`, () => {
				expect(parseHexColor("#80ff0080", false)).toBe("#80ff00");
			});

		});

		describe("quirks", () => {

			test(`outer whitespace is trimmed before matching`, () => {
				expect(parseHexColor(" #80ff00 ")).toBe("#80ff00");
			});

			test(`inner whitespace is NOT tolerated — only the hex side trims (rgb strips spaces instead)`, () => {
				expect(parseHexColor("#80f f00")).toBe(undefined);
			});

		});

	});
});
