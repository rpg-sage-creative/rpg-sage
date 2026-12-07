import { afterEach, describe, expect, test } from "vitest";
import { randomInt, safeRandomInt, testing } from "../../build/index.js";

const { clearTestInts, remainingTestInts, setRandomIntResults } = testing;

describe("random", () => {
	describe("safeRandomInt", () => {

		describe("returns 0 for invalid input instead of throwing", () => {

			test(`undefined bounds → 0`, () => {
				expect(safeRandomInt(undefined as unknown as number, undefined as unknown as number)).toBe(0);
			});

			test(`null bounds → 0`, () => {
				expect(safeRandomInt(null as unknown as number, null as unknown as number)).toBe(0);
			});

			test(`numeric-looking strings ("0", "0") → 0 — no coercion happens at all`, () => {
				expect(safeRandomInt("0" as unknown as number, "0" as unknown as number)).toBe(0);
			});

			test(`booleans → 0 (Number.isSafeInteger rejects them; false/true are not coerced to 0/1)`, () => {
				expect(safeRandomInt(false as unknown as number, true as unknown as number)).toBe(0);
			});

			test(`NaN and fractional bounds → 0`, () => {
				expect(safeRandomInt(NaN, NaN)).toBe(0);
				expect(safeRandomInt(1.5, 6)).toBe(0);
			});

			test(`BigInt bounds → 0 (Number.isSafeInteger returns false instead of throwing like Math.min would)`, () => {
				expect(safeRandomInt(0n as unknown as number, 0)).toBe(0);
			});

			test(`quirk: a MAX_SAFE_INTEGER bound → 0 — crypto's exclusive upper bound cannot represent MAX_SAFE + 1`, () => {
				expect(safeRandomInt(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)).toBe(0);
				expect(safeRandomInt(0, Number.MAX_SAFE_INTEGER)).toBe(0);
			});

		});

		describe("valid input", () => {

			test(`equal bounds return that value without rolling: (5, 5) → 5 and (-3, -3) → -3`, () => {
				expect(safeRandomInt(5, 5)).toBe(5);
				expect(safeRandomInt(-3, -3)).toBe(-3);
			});

			test(`safeRandomInt(1, 6) only yields 1..6`, () => {
				for (let i = 0; i < 1000; i++) {
					const value = safeRandomInt(1, 6);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

			test(`swapped bounds are normalized: (6, 1) also yields 1..6`, () => {
				for (let i = 0; i < 1000; i++) {
					const value = safeRandomInt(6, 1);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

		});

		describe("setRandomIntResults test hook (delegates through the randomInt seam)", () => {

			test(`queued values are returned in order`, () => {
				setRandomIntResults(4, 2);
				expect([safeRandomInt(1, 6), safeRandomInt(1, 6)]).toEqual([4, 2]);
			});

			test(`real randomness resumes once the queue is exhausted`, () => {
				setRandomIntResults(3);
				expect(safeRandomInt(1, 6)).toBe(3);
				for (let i = 0; i < 100; i++) {
					const value = safeRandomInt(1, 6);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

			test(`a queued value outside min..max throws a crypto-style RangeError from safeIntegerError`, () => {
				setRandomIntResults(9);
				expect(() => safeRandomInt(1, 6)).toThrow(RangeError);
				expect(() => safeRandomInt(1, 6)).not.toThrow();
			});

			test(`swapped bounds are normalized before the seam sees them`, () => {
				setRandomIntResults(4);
				expect(safeRandomInt(6, 1)).toBe(4);
			});

			test(`equal bounds return without consuming a queued value`, () => {
				setRandomIntResults(4);
				expect(safeRandomInt(5, 5)).toBe(5);
				expect(randomInt(1, 6)).toBe(4);
			});

			test(`quirk: nested degenerate calls shift the queue — safeRandomInt(1, safeRandomInt(1,3)) consumes one value, so the next call gets 3 instead of its intended 4`, () => {
				setRandomIntResults(1, 3, 4);
				const inner = safeRandomInt(1, 3); // pops 1
				expect(safeRandomInt(1, inner)).toBe(1); // (1,1) — degenerate, no pop
				expect(safeRandomInt(1, 4)).toBe(3); // drift: intended 4, gets the leftover 3
				expect(remainingTestInts()).toEqual([4]); // the drained assertion catches what the values alone hide
			});

			test(`calling with no arguments resets to real rolls`, () => {
				setRandomIntResults(5);
				setRandomIntResults();
				for (let i = 0; i < 100; i++) {
					const value = safeRandomInt(1, 6);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

		});

	});
});

afterEach(() => clearTestInts());
