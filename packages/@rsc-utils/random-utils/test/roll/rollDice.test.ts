import { describe, expect, test } from "vitest";
import { rollDice, MAX_DICE_COUNT, MAX_DIE_SIDES } from "../../build/index.js";

// out-of-contract arguments are cast on purpose: these tests pin down what the runtime guards actually do.
const outOfContract = (value: unknown): number => value as number;

describe("random", () => {
	describe("rollDice", () => {

		describe("invalid types resolve to [] (never throws)", () => {

			test(`string count → []`, () => {
				expect(rollDice(outOfContract("3"), 6)).toEqual([]);
			});

			test(`string sides → []`, () => {
				expect(rollDice(3, outOfContract("6"))).toEqual([]);
			});

			test(`null count → []`, () => {
				expect(rollDice(outOfContract(null), 6)).toEqual([]);
			});

			test(`undefined sides → []`, () => {
				expect(rollDice(3, outOfContract(undefined))).toEqual([]);
			});

		});

		describe("out-of-range arguments return []", () => {

			test(`count -1 → []`, () => {
				expect(rollDice(-1, 6)).toEqual([]);
			});

			test(`count 0 → []`, () => {
				expect(rollDice(0, 6)).toEqual([]);
			});

			test(`count above MAX_DICE_COUNT → []`, () => {
				expect(rollDice(MAX_DICE_COUNT + 1, 6)).toEqual([]);
			});

			test(`sides 0 → [] (falsy check)`, () => {
				expect(rollDice(2, 0)).toEqual([]);
			});

			test(`sides -1 → []`, () => {
				expect(rollDice(2, -1)).toEqual([]);
			});

			test(`sides above MAX_DIE_SIDES → []`, () => {
				expect(rollDice(2, MAX_DIE_SIDES + 1)).toEqual([]);
			});

		});

		describe("invalid numbers resolve to [] like invalid types", () => {

			test(`NaN count → [] (no longer RangeError from new Array(count))`, () => {
				expect(rollDice(NaN, 6)).toEqual([]);
			});

			test(`fractional sides with a zero count → []`, () => {
				expect(rollDice(0, 1.5)).toEqual([]);
			});

			test(`fractional sides with a valid count → []`, () => {
				expect(rollDice(1, 1.5)).toEqual([]);
			});

		});

		describe("d1 shortcut", () => {

			test(`sides === 1 returns count entries of 1 (fixed from the old single-entry [count] collapse)`, () => {
				expect(rollDice(3, 1)).toEqual([1, 1, 1]);
			});

		});

		describe("normal rolls", () => {

			test(`rollDice(3, 6) returns exactly 3 values in 1..6`, () => {
				for (let i = 0; i < 1000; i++) {
					const rolls = rollDice(3, 6);
					expect(rolls.length).toBe(3);
					rolls.forEach(roll => {
						expect(roll).toBeGreaterThanOrEqual(1);
						expect(roll).toBeLessThanOrEqual(6);
					});
				}
			});

			test(`MAX_DICE_COUNT boundary returns exactly MAX_DICE_COUNT values`, () => {
				for (let i = 0; i < 50; i++) {
					expect(rollDice(MAX_DICE_COUNT, 6).length).toBe(MAX_DICE_COUNT);
				}
			});

			test(`MAX_DIE_SIDES boundary rolls stay in 1..MAX_DIE_SIDES`, () => {
				for (let i = 0; i < 50; i++) {
					const rolls = rollDice(2, MAX_DIE_SIDES);
					expect(rolls.length).toBe(2);
					rolls.forEach(roll => {
						expect(roll).toBeGreaterThanOrEqual(1);
						expect(roll).toBeLessThanOrEqual(MAX_DIE_SIDES);
					});
				}
			});

		});

	});
});
