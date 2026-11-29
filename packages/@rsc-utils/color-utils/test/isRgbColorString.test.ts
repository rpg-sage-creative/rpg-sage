import { describe, expect, test } from "vitest";
import { isRgbColorString } from "../build/index.js";

describe("color", () => {
	describe("isRgbColorString", () => {

		describe("rejects non-rgb values", () => {

			test(`hex colors are not rgb`, () => {
				expect(isRgbColorString("#fff")).toBe(false);
				expect(isRgbColorString("#ffffff")).toBe(false);
			});

			test(`missing closing paren → false`, () => {
				expect(isRgbColorString("rgb(128,255,0")).toBe(false);
				expect(isRgbColorString("rgb(128,255,0.0,2")).toBe(false);
			});

			test(`empty/nullish inputs are false`, () => {
				expect(isRgbColorString("")).toBe(false);
				expect(isRgbColorString(null)).toBe(false);
				expect(isRgbColorString(undefined)).toBe(false);
			});

		});

		describe("the a-suffix and alpha must agree", () => {

			test(`"rgba(...)" without an alpha value → false`, () => {
				expect(isRgbColorString("rgba(128,255,0)")).toBe(false);
			});

			test(`"rgb(...)" carrying an alpha value → false`, () => {
				expect(isRgbColorString("rgb(128,255,0,0.5)")).toBe(false);
			});

		});

		describe("component ranges are validated", () => {

			test(`green above 255 → false`, () => {
				expect(isRgbColorString("rgb(128,256,0)")).toBe(false);
			});

			test(`channel of 999 matches the digits but fails the range check`, () => {
				expect(isRgbColorString("rgb(999,255,0)")).toBe(false);
			});

			test(`negative channels never match — the pattern has no sign`, () => {
				expect(isRgbColorString("rgb(-1,0,0)")).toBe(false);
			});

			test(`alpha above 1 → false`, () => {
				expect(isRgbColorString("rgb(128,255,0,2)")).toBe(false);
			});

		});

		describe("valid values", () => {

			test(`"rgb(128,255,0)" is true`, () => {
				expect(isRgbColorString("rgb(128,255,0)")).toBe(true);
			});

			test(`"rgba(128,255,0,0.5)" is true`, () => {
				expect(isRgbColorString("rgba(128,255,0,0.5)")).toBe(true);
			});

		});

		describe("withAlpha narrows the test", () => {

			test(`rgb with withAlpha=true → false`, () => {
				expect(isRgbColorString("rgb(1,2,3)", true)).toBe(false);
			});

			test(`rgb with withAlpha=false → true`, () => {
				expect(isRgbColorString("rgb(1,2,3)", false)).toBe(true);
			});

			test(`rgba with withAlpha=true → true`, () => {
				expect(isRgbColorString("rgba(1,2,3,0.5)", true)).toBe(true);
			});

			test(`rgba with withAlpha=false → false`, () => {
				expect(isRgbColorString("rgba(1,2,3,0.5)", false)).toBe(false);
			});

		});

		describe("alpha accepts only the 0.x and 1 forms", () => {

			test(`"0.0" is a valid alpha`, () => {
				expect(isRgbColorString("rgba(1,2,3,0.0)")).toBe(true);
			});

			test(`bare "0" is NOT a valid alpha — the pattern requires 0.x or 1`, () => {
				expect(isRgbColorString("rgba(1,2,3,0)")).toBe(false);
			});

			test(`leading-dot ".5" is not accepted`, () => {
				expect(isRgbColorString("rgba(1,2,3,.5)")).toBe(false);
			});

			test(`integer "1" and its decimal aliases are valid alphas`, () => {
				expect(isRgbColorString("rgba(1,2,3,1)")).toBe(true);
				expect(isRgbColorString("rgba(1,2,3,1.00)")).toBe(true);
			});

		});

		describe("quirks", () => {

			test(`the pattern is UNANCHORED — an rgb color embedded in surrounding text matches`, () => {
				expect(isRgbColorString("x rgb(1,2,3) y")).toBe(true);
			});

			test(`all whitespace is stripped before matching (unlike hex, which only trims)`, () => {
				expect(isRgbColorString("rgb( 1, 2, 3 )")).toBe(true);
			});

			test(`the rgb/rgba prefix is case-insensitive`, () => {
				expect(isRgbColorString("RGB(1,2,3)")).toBe(true);
			});

		});

	});
});
