import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import * as randomUtils from "../../build/index.js";
import { randomInt, rollDie, safeRandomInt } from "../../build/index.js";

// TYPING GAP: setRandomIntResults is @internal, so stripInternal drops it from the emitted .d.ts — but the runtime export remains.
const { setRandomIntResults } = randomUtils as unknown as { setRandomIntResults: (...values: number[]) => void };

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

		describe("setRandomIntResults test hook (feeds safeRandomInt only)", () => {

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

			test(`a queued value outside min..max throws RangeError "Invalid Test Int"`, () => {
				setRandomIntResults(9);
				expect(() => safeRandomInt(1, 6)).toThrow(RangeError);
				expect(() => safeRandomInt(1, 6)).not.toThrow();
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

			test(`quirk: the queue only feeds safeRandomInt — randomInt and rollDie ignore it`, () => {
				setRandomIntResults(42);
				for (let i = 0; i < 100; i++) {
					const viaRandomInt = randomInt(1, 6);
					expect(viaRandomInt).toBeGreaterThanOrEqual(1);
					expect(viaRandomInt).toBeLessThanOrEqual(6);
					const viaDie = rollDie(6);
					expect(viaDie).toBeGreaterThanOrEqual(1);
					expect(viaDie).toBeLessThanOrEqual(6);
				}
			});

		});

	});
});

// the hook logs each pop via console.info (@todo proper logging in src) — keep test output clean.
const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

afterEach(() => setRandomIntResults());
afterAll(() => infoSpy.mockRestore());
