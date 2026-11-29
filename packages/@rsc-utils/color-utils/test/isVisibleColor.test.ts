import { describe, expect, test } from "vitest";
import type { HexColorString } from "../build/index.js";
import { isVisibleColor } from "../build/index.js";

describe("color", () => {
	describe("isVisibleColor", () => {

		describe("hex colors", () => {

			test(`"#fff" (opaque shorthand) is visible`, () => {
				expect(isVisibleColor("#fff")).toBe(true);
			});

			test(`"#ffff" expands to opaque alpha "ff" and is visible`, () => {
				expect(isVisibleColor("#ffff")).toBe(true);
			});

			test(`"#aabbcc" (no alpha) is visible`, () => {
				expect(isVisibleColor("#aabbcc")).toBe(true);
			});

			test(`"#aabbccdd" (alpha 0.87) is visible`, () => {
				expect(isVisibleColor("#aabbccdd")).toBe(true);
			});

			test(`"#fff0" expands to alpha "00" and is invisible — the shorthand zero doubles too`, () => {
				expect(isVisibleColor("#fff0")).toBe(false);
			});

			test(`"#aabbcc00" (explicit transparent) is invisible`, () => {
				expect(isVisibleColor("#aabbcc00")).toBe(false);
			});

		});

		describe("rgb colors", () => {

			test(`"rgb(128,255,0)" (no alpha) is visible`, () => {
				expect(isVisibleColor("rgb(128,255,0)")).toBe(true);
			});

			test(`"rgba(128,255,0,0.5)" is visible`, () => {
				expect(isVisibleColor("rgba(128,255,0,0.5)")).toBe(true);
			});

			test(`"rgba(128,255,0,0.0)" parses with alpha 0 and is invisible`, () => {
				expect(isVisibleColor("rgba(128,255,0,0.0)")).toBe(false);
			});

			test(`"rgba(128,255,0,0)" is false — but because bare "0" never parses as alpha, not because it is transparent`, () => {
				expect(isVisibleColor("rgba(128,255,0,0)")).toBe(false);
			});

		});

		describe("invalid inputs are invisible", () => {

			test(`nullish inputs are false`, () => {
				expect(isVisibleColor(null)).toBe(false);
				expect(isVisibleColor(undefined)).toBe(false);
			});

			test(`empty/garbage are false — casts required because the parameter only accepts ColorString shapes`, () => {
				expect(isVisibleColor("" as unknown as HexColorString)).toBe(false);
				expect(isVisibleColor("garbage" as unknown as HexColorString)).toBe(false);
			});

		});

	});
});
