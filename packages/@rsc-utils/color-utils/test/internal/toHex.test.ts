import { describe, expect, test } from "vitest";
import { alphaToHex, numberToHex } from "../../build/internal/toHex.js";

// both mappings are monotonic (clamp/scale/round), so boundaries and rounding edges prove them — see TESTS-PROGRESS.md
describe("color", () => {
	describe("toHex", () => {

		describe("alphaToHex", () => {

			describe("boundaries", () => {

				test(`alpha 0 → "00"`, () => {
					expect(alphaToHex(0)).toBe("00");
				});

				test(`alpha 1 → "ff"`, () => {
					expect(alphaToHex(1)).toBe("ff");
				});

				test(`no argument defaults to opaque: alphaToHex() → "ff"`, () => {
					expect(alphaToHex()).toBe("ff");
				});

				test(`smallest positive step 1/255 → "01"`, () => {
					expect(alphaToHex(1 / 255)).toBe("01");
				});

				test(`largest sub-opaque step 254/255 → "fe"`, () => {
					expect(alphaToHex(254 / 255)).toBe("fe");
				});

			});

			describe("out-of-range values clamp", () => {

				test(`-0.1 clamps to "00"`, () => {
					expect(alphaToHex(-0.1)).toBe("00");
				});

				test(`-0.5 clamps to "00"`, () => {
					expect(alphaToHex(-0.5)).toBe("00");
				});

				test(`1.1 clamps to "ff"`, () => {
					expect(alphaToHex(1.1)).toBe("ff");
				});

				test(`1.5 clamps to "ff"`, () => {
					expect(alphaToHex(1.5)).toBe("ff");
				});

			});

			describe("rounding at the half step", () => {

				test(`0.5 lands on 127.5 and rounds up to "80"`, () => {
					expect(alphaToHex(0.5)).toBe("80");
				});

				test(`0.499 → 127.245 → "7f"`, () => {
					expect(alphaToHex(0.499)).toBe("7f");
				});

				test(`just below the half step (127/255) rounds down to "7f"`, () => {
					expect(alphaToHex(127 / 255)).toBe("7f");
				});

				test(`just above the half step (128/255) rounds up to "80"`, () => {
					expect(alphaToHex(128 / 255)).toBe("80");
				});

			});

		});

		describe("numberToHex", () => {

			describe("boundaries", () => {

				test(`0 → "00"`, () => {
					expect(numberToHex(0)).toBe("00");
				});

				test(`1 → "01"`, () => {
					expect(numberToHex(1)).toBe("01");
				});

				test(`254 → "fe"`, () => {
					expect(numberToHex(254)).toBe("fe");
				});

				test(`255 → "ff"`, () => {
					expect(numberToHex(255)).toBe("ff");
				});

			});

			describe("out-of-range values clamp", () => {

				test(`-1 clamps to "00"`, () => {
					expect(numberToHex(-1)).toBe("00");
				});

				test(`-5 clamps to "00"`, () => {
					expect(numberToHex(-5)).toBe("00");
				});

				test(`256 clamps to "ff"`, () => {
					expect(numberToHex(256)).toBe("ff");
				});

				test(`300 clamps to "ff"`, () => {
					expect(numberToHex(300)).toBe("ff");
				});

			});

			describe("fractional values round before clamping", () => {

				test(`127.5 rounds up to 128 → "80"`, () => {
					expect(numberToHex(127.5)).toBe("80");
				});

				test(`128.5 rounds up to 129 → "81"`, () => {
					expect(numberToHex(128.5)).toBe("81");
				});

				test(`0.4 rounds down to 0 → "00"`, () => {
					expect(numberToHex(0.4)).toBe("00");
				});

				test(`254.6 rounds up past the top and stays "ff"`, () => {
					expect(numberToHex(254.6)).toBe("ff");
				});

			});

		});

	});
});
