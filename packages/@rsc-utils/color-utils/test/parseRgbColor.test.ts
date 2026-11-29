import { describe, expect, test } from "vitest";
import { parseRgbColor } from "../build/index.js";

describe("color", () => {
	describe("parseRgbColor", () => {

		describe("rgb without alpha", () => {

			test(`"rgb(128,255,0)" returns the components — QUIRK: an "alpha" key exists with value undefined`, () => {
				expect(parseRgbColor("rgb(128,255,0)")).toStrictEqual({ red: 128, green: 255, blue: 0, alpha: undefined });
			});

			test(`includeAlpha=false omits the alpha key entirely`, () => {
				expect(parseRgbColor("rgb(128,255,0)", false)).toStrictEqual({ red: 128, green: 255, blue: 0 });
			});

			test(`includeAlpha=true defaults a missing alpha to 1`, () => {
				expect(parseRgbColor("rgb(128,255,0)", true)).toStrictEqual({ red: 128, green: 255, blue: 0, alpha: 1 });
			});

		});

		describe("rgba with alpha", () => {

			test(`"rgba(128,255,0,0.5)" returns the parsed alpha`, () => {
				expect(parseRgbColor("rgba(128,255,0,0.5)")).toStrictEqual({ red: 128, green: 255, blue: 0, alpha: 0.5 });
			});

			test(`includeAlpha=false drops the alpha`, () => {
				expect(parseRgbColor("rgba(1,2,3,0.5)", false)).toStrictEqual({ red: 1, green: 2, blue: 3 });
			});

			test(`integer "1" parses as alpha 1 with or without includeAlpha`, () => {
				expect(parseRgbColor("rgba(1,2,3,1)")).toStrictEqual({ red: 1, green: 2, blue: 3, alpha: 1 });
				expect(parseRgbColor("rgba(1,2,3,1)", true)).toStrictEqual({ red: 1, green: 2, blue: 3, alpha: 1 });
			});

		});

		describe("alpha is rounded to two decimals", () => {

			test(`0.567 rounds to 0.57`, () => {
				expect(parseRgbColor("rgba(1,2,3,0.567)")?.alpha).toBe(0.57);
			});

			test(`QUIRK: 0.004 rounds down to exactly 0 — indistinguishable from transparent`, () => {
				expect(parseRgbColor("rgba(1,2,3,0.004)")?.alpha).toBe(0);
			});

			test(`QUIRK: 0.999 rounds up to exactly 1 — indistinguishable from opaque`, () => {
				expect(parseRgbColor("rgba(1,2,3,0.999)")?.alpha).toBe(1);
			});

		});

		describe("invalid values return undefined", () => {

			test(`empty/nullish inputs are undefined`, () => {
				expect(parseRgbColor("")).toBe(undefined);
				expect(parseRgbColor(null)).toBe(undefined);
				expect(parseRgbColor(undefined)).toBe(undefined);
			});

			test(`garbage and hex colors are undefined`, () => {
				expect(parseRgbColor("garbage")).toBe(undefined);
				expect(parseRgbColor("#ffffff")).toBe(undefined);
			});

			test(`the alpha format rules apply — bare "0" never parses`, () => {
				expect(parseRgbColor("rgba(1,2,3,0)")).toBe(undefined);
			});

			test(`out-of-range channels are rejected after matching`, () => {
				expect(parseRgbColor("rgb(999,255,0)")).toBe(undefined);
			});

		});

		describe("quirks", () => {

			test(`the pattern is UNANCHORED — an rgb color embedded in surrounding text parses`, () => {
				expect(parseRgbColor("x rgb(1,2,3) y")).toStrictEqual({ red: 1, green: 2, blue: 3, alpha: undefined });
			});

			test(`all whitespace is stripped before matching`, () => {
				expect(parseRgbColor("rgb( 1, 2, 3 )")).toStrictEqual({ red: 1, green: 2, blue: 3, alpha: undefined });
			});

			test(`the prefix is case-insensitive`, () => {
				expect(parseRgbColor("RGB(1,2,3)")?.red).toBe(1);
			});

		});

	});
});
