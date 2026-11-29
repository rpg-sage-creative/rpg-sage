import { describe, expect, test } from "vitest";
import type { RgbaColorString, RgbColorString } from "../../build/index.js";
import { rgbToHex } from "../../build/internal/rgbToHex.js";

describe("color", () => {
	describe("rgbToHex", () => {

		describe("string input", () => {

			test(`"rgb(128,255,0)" → 7-char hex without alpha`, () => {
				expect(rgbToHex("rgb(128,255,0)")).toBe("#80ff00");
			});

			test(`"rgba(128,255,0,0.5)" → 9-char hexa carrying the alpha`, () => {
				expect(rgbToHex("rgba(128,255,0,0.5)")).toBe("#80ff0080");
			});

			test(`whitespace is stripped and the prefix is case-insensitive — casts: the template types encode only canonical form`, () => {
				expect(rgbToHex("rgb( 1, 2, 3 )" as unknown as RgbColorString)).toBe("#010203");
				expect(rgbToHex("RGB(1,2,3)" as unknown as RgbColorString)).toBe("#010203");
			});

		});

		describe("newAlpha overrides the color's own alpha", () => {

			test(`a plain rgb string gains an alpha digit from newAlpha`, () => {
				expect(rgbToHex("rgb(128,255,0)", 0.5)).toBe("#80ff0080");
			});

			test(`newAlpha replaces an existing rgba alpha`, () => {
				expect(rgbToHex("rgba(128,255,0,0.5)", 1)).toBe("#80ff00ff");
			});

			test(`newAlpha is clamped to the 0-1 range`, () => {
				expect(rgbToHex("rgba(128,255,0,0.5)", -1)).toBe("#80ff0000");
			});

		});

		describe("numeric input", () => {

			test(`rgbToHex(128, 255, 0) → 7-char hex`, () => {
				expect(rgbToHex(128, 255, 0)).toBe("#80ff00");
			});

			test(`rgbToHex(128, 255, 0, 0.5) → 9-char hexa`, () => {
				expect(rgbToHex(128, 255, 0, 0.5)).toBe("#80ff0080");
			});

			test(`channels are rounded and clamped to 0-255 per component`, () => {
				expect(rgbToHex(300, -10, 128)).toBe("#ff0080");
			});

		});

		describe("quirks", () => {

			test(`QUIRK: unparseable input returns undefined although the declared return type is a non-optional HexColorString`, () => {
				expect(rgbToHex("garbage" as unknown as RgbColorString)).toBe(undefined);
			});

			test(`QUIRK: "rgba(...)" without an alpha value fails the a/alpha agreement check → undefined`, () => {
				expect(rgbToHex("rgba(1,2,3)" as unknown as RgbaColorString)).toBe(undefined);
			});

		});

	});
});
