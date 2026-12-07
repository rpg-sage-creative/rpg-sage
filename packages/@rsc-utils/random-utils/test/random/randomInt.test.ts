import { afterEach, describe, expect, test } from "vitest";
import { randomInt, rollDie, testing } from "../../build/index.js";

const { addRandomIntResults, clearTestInts, remainingTestInts, setRandomIntResults } = testing;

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

		describe("setRandomIntResults test hook (single seam for every roll)", () => {

			test(`queued values are returned in order`, () => {
				setRandomIntResults(4, 2);
				expect([randomInt(1, 6), randomInt(1, 6)]).toEqual([4, 2]);
			});

			test(`real randomness resumes once the queue is exhausted`, () => {
				setRandomIntResults(3);
				expect(randomInt(1, 6)).toBe(3);
				for (let i = 0; i < 100; i++) {
					const value = randomInt(1, 6);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

			test(`a queued value outside min..max throws a crypto-style RangeError from safeIntegerError`, () => {
				setRandomIntResults(9);
				expect(() => randomInt(1, 6)).toThrow(/"testInt" argument must be a safe integer between 1 and 6 \(inclusive\)\. Received 9/);
				expect(() => randomInt(1, 6)).not.toThrow();
			});

			test(`a non-safe-integer argument throws TypeError at call time — NaN, fractional, Infinity, and cast strings`, () => {
				expect(() => setRandomIntResults(NaN)).toThrow(/"testInt" argument must be a safe integer\. Received type number \(NaN\)/);
				expect(() => setRandomIntResults(2.5)).toThrow(TypeError);
				expect(() => setRandomIntResults(Infinity)).toThrow(TypeError);
				expect(() => setRandomIntResults("3" as unknown as number)).toThrow(/Received type string \('3'\)/);
			});

			test(`a rejected set is atomic — the existing queue survives untouched`, () => {
				setRandomIntResults(4);
				expect(() => setRandomIntResults(NaN)).toThrow(TypeError);
				expect(randomInt(1, 6)).toBe(4);
			});

			test(`addRandomIntResults appends to the queue — FIFO across set then add`, () => {
				setRandomIntResults(1);
				addRandomIntResults(2, 3);
				expect([randomInt(1, 6), randomInt(1, 6), randomInt(1, 6)]).toEqual([1, 2, 3]);
			});

			test(`a rejected add is atomic — the existing queue survives untouched`, () => {
				setRandomIntResults(4);
				expect(() => addRandomIntResults(NaN)).toThrow(TypeError);
				expect(randomInt(1, 6)).toBe(4);
			});

			test(`remainingTestInts snapshots the unconsumed queue — drained assertions catch positional drift`, () => {
				setRandomIntResults(1, 2);
				expect(remainingTestInts()).toEqual([1, 2]);
				randomInt(1, 6);
				expect(remainingTestInts()).toEqual([2]);
				clearTestInts();
				expect(remainingTestInts()).toEqual([]);
			});

			test(`calling with no arguments resets to real rolls`, () => {
				setRandomIntResults(5);
				setRandomIntResults();
				for (let i = 0; i < 100; i++) {
					const value = randomInt(1, 6);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

			test(`clearTestInts empties the queue and resumes real rolls`, () => {
				setRandomIntResults(5);
				clearTestInts();
				expect(remainingTestInts()).toEqual([]);
				for (let i = 0; i < 100; i++) {
					const value = randomInt(1, 6);
					expect(value).toBeGreaterThanOrEqual(1);
					expect(value).toBeLessThanOrEqual(6);
				}
			});

			test(`the queue feeds every roll in the package — including rollDie`, () => {
				setRandomIntResults(2, 5);
				expect(rollDie(6)).toBe(2);
				expect(randomInt(1, 6)).toBe(5);
			});

		});

	});
});

afterEach(() => clearTestInts());
