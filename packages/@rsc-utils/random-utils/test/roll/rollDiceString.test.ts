import { describe, expect, test } from "vitest";
import { rollDiceString } from "../../build/index.js";

describe("random", () => {
	describe("rollDiceString", () => {

		describe("numeric strings short-circuit before the dice regex (+coercion wins)", () => {

			test(`"7" → 7`, () => {
				expect(rollDiceString("7")).toBe(7);
			});

			test(`"-3" → -3`, () => {
				expect(rollDiceString("-3")).toBe(-3);
			});

			test(`"" → 0 (empty string coerces to a number, so the regex is never reached)`, () => {
				expect(rollDiceString("")).toBe(0);
			});

			test(`"   " → 0 (all spaces are stripped first, leaving "")`, () => {
				expect(rollDiceString("   ")).toBe(0);
			});

			test(`quirk: "1e3" → 1000 via numeric coercion, not parsed as dice`, () => {
				expect(rollDiceString("1e3")).toBe(1000);
			});

		});

		describe("invalid input returns undefined", () => {

			test(`null → undefined (? skips replaceAll, then exec on "undefined" fails to match)`, () => {
				expect(rollDiceString(null as unknown as string)).toBeUndefined();
			});

			test(`undefined → undefined`, () => {
				expect(rollDiceString(undefined as unknown as string)).toBeUndefined();
			});

			test(`"d6" (no count) → undefined`, () => {
				expect(rollDiceString("d6")).toBeUndefined();
			});

			test(`"1d" (no sides) → undefined`, () => {
				expect(rollDiceString("1d")).toBeUndefined();
			});

			test(`"abc" → undefined`, () => {
				expect(rollDiceString("abc")).toBeUndefined();
			});

			test(`"1d6+a" (modifier without digits) → undefined`, () => {
				expect(rollDiceString("1d6+a")).toBeUndefined();
			});

			test(`"1d-6" (negative sides not allowed by the regex) → undefined`, () => {
				expect(rollDiceString("1d-6")).toBeUndefined();
			});

			test(`"Infinity" → undefined (+coerces to Infinity, which is not finite, so it falls through to the dice regex and fails to match)`, () => {
				expect(rollDiceString("Infinity")).toBeUndefined();
			});

		});

		describe("dice strings roll normally", () => {

			test(`"1d6" only yields 1..6`, () => {
				for (let i = 0; i < 1000; i++) {
					const roll = rollDiceString("1d6")!;
					expect(roll).toBeGreaterThanOrEqual(1);
					expect(roll).toBeLessThanOrEqual(6);
				}
			});

			test(`"1D6" also matches — the regex is case-insensitive`, () => {
				for (let i = 0; i < 200; i++) {
					const roll = rollDiceString("1D6")!;
					expect(roll).toBeGreaterThanOrEqual(1);
					expect(roll).toBeLessThanOrEqual(6);
				}
			});

			test(`spaces are stripped anywhere: " 2 d 6 + 3 " yields 5..15`, () => {
				for (let i = 0; i < 400; i++) {
					const roll = rollDiceString(" 2 d 6 + 3 ")!;
					expect(roll).toBeGreaterThanOrEqual(5);
					expect(roll).toBeLessThanOrEqual(15);
				}
			});

			test(`"+2d6" yields 2..12 (leading + is an accepted sign)`, () => {
				for (let i = 0; i < 400; i++) {
					const roll = rollDiceString("+2d6")!;
					expect(roll).toBeGreaterThanOrEqual(2);
					expect(roll).toBeLessThanOrEqual(12);
				}
			});

			test(`"2d6-1" yields 1..11`, () => {
				for (let i = 0; i < 400; i++) {
					const roll = rollDiceString("2d6-1")!;
					expect(roll).toBeGreaterThanOrEqual(1);
					expect(roll).toBeLessThanOrEqual(11);
				}
			});

		});

		describe("sign and modifier", () => {

			test(`"-1d6+3" negates only the dice sum, then adds the modifier: always -3..2`, () => {
				for (let i = 0; i < 400; i++) {
					const roll = rollDiceString("-1d6+3")!;
					expect(roll).toBeGreaterThanOrEqual(-3);
					expect(roll).toBeLessThanOrEqual(2);
				}
			});

		});

		describe("quirk: syntactically valid but out-of-range components silently roll nothing (0, not undefined)", () => {

			test(`"0d6" → 0 (count below range rolls nothing)`, () => {
				expect(rollDiceString("0d6")).toBe(0);
			});

			test(`"999d6" → 0 (count above MAX_DICE_COUNT rolls nothing)`, () => {
				expect(rollDiceString("999d6")).toBe(0);
			});

			test(`"1d9999" → 0 (sides above MAX_DIE_SIDES roll nothing)`, () => {
				expect(rollDiceString("1d9999")).toBe(0);
			});

			test(`"1d0" → 0 (0 sides roll nothing)`, () => {
				expect(rollDiceString("1d0")).toBe(0);
			});

		});

	});
});
