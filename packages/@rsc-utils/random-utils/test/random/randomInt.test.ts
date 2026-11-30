import { describe, expect, test } from "vitest";
import { randomInt } from "../../build/index.js";

describe("random", () => {
	describe("randomInt (hot path — caller guarantees safe integers with min <= max)", () => {

		test(`(1, 6) only yields 1..6`, () => {
			for (let i = 0; i < 1000; i++) {
				const value = randomInt(1, 6);
				expect(value).toBeGreaterThanOrEqual(1);
				expect(value).toBeLessThanOrEqual(6);
			}
		});

		test(`equal bounds return that value: (5, 5) → 5`, () => {
			expect(randomInt(5, 5)).toBe(5);
		});

		test(`contract violation — swapped bounds throw RangeError from node:crypto`, () => {
			expect(() => randomInt(6, 1)).toThrow(/greater than the value of "min"/);
		});

		test(`contract violation — fractional max throws TypeError naming the exclusive bound (max + 1)`, () => {
			expect(() => randomInt(1, 1.5)).toThrow(/"max" argument must be a safe integer.*2\.5/);
		});

	});
});
