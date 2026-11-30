import { describe, expect, test } from "vitest";
import { rollDie, MAX_DIE_SIDES } from "../../build/index.js";

// out-of-contract arguments are cast on purpose: these tests pin down what the runtime guards actually do.
const outOfContract = (value: unknown): number => value as number;

describe("random", () => {
	describe("rollDie", () => {

		describe("invalid input resolves to 0 (never throws)", () => {

			test(`string sides → 0`, () => {
				expect(rollDie(outOfContract("6"))).toBe(0);
			});

			test(`null → 0`, () => {
				expect(rollDie(outOfContract(null))).toBe(0);
			});

			test(`undefined → 0`, () => {
				expect(rollDie(outOfContract(undefined))).toBe(0);
			});

		});

		describe("bounds", () => {

			test(`d1 returns 1 without rolling`, () => {
				expect(rollDie(1)).toBe(1);
			});

			test(`sides 0 → 0`, () => {
				expect(rollDie(0)).toBe(0);
			});

			test(`sides -1 → 0`, () => {
				expect(rollDie(-1)).toBe(0);
			});

			test(`sides above MAX_DIE_SIDES → 0`, () => {
				expect(rollDie(MAX_DIE_SIDES + 1)).toBe(0);
			});

		});

		describe("NaN and fractional sides resolve to 0 like other invalid input", () => {

			test(`rollDie(NaN) → 0`, () => {
				expect(rollDie(NaN)).toBe(0);
			});

			test(`rollDie(1.5) → 0`, () => {
				expect(rollDie(1.5)).toBe(0);
			});

		});

		describe("normal rolls", () => {

			test(`d2 only yields 1 or 2 (and both appear)`, () => {
				const seen = new Set<number>();
				for (let i = 0; i < 1000; i++) {
					const roll = rollDie(2);
					expect([1, 2].includes(roll)).toBe(true);
					seen.add(roll);
				}
				expect([...seen].sort()).toEqual([1, 2]);
			});

			test(`d6 only yields 1..6`, () => {
				for (let i = 0; i < 1000; i++) {
					const roll = rollDie(6);
					expect(roll).toBeGreaterThanOrEqual(1);
					expect(roll).toBeLessThanOrEqual(6);
				}
			});

			test(`MAX_DIE_SIDES boundary yields 1..MAX_DIE_SIDES`, () => {
				for (let i = 0; i < 200; i++) {
					const roll = rollDie(MAX_DIE_SIDES);
					expect(roll).toBeGreaterThanOrEqual(1);
					expect(roll).toBeLessThanOrEqual(MAX_DIE_SIDES);
				}
			});

		});

	});
});
