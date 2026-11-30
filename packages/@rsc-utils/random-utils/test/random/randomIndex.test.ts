import { describe, expect, test } from "vitest";
import { randomIndex } from "../../build/index.js";

describe("random", () => {
	describe("randomIndex (hot path — caller guarantees a safe integer itemCount >= 1)", () => {

		test(`itemCount 1 always yields index 0`, () => {
			for (let i = 0; i < 200; i++) {
				expect(randomIndex(1)).toBe(0);
			}
		});

		test(`itemCount 6 only yields integer indexes 0..5`, () => {
			for (let i = 0; i < 400; i++) {
				const index = randomIndex(6);
				expect(Number.isInteger(index)).toBe(true);
				expect(index).toBeGreaterThanOrEqual(0);
				expect(index).toBeLessThanOrEqual(5);
			}
		});

		test(`contract violation — itemCount 0 throws RangeError from node:crypto`, () => {
			expect(() => randomIndex(0)).toThrow(/greater than the value of "min"/);
		});

		test(`contract violation — negative itemCount throws the same way`, () => {
			expect(() => randomIndex(-3)).toThrow(RangeError);
		});

	});
});
