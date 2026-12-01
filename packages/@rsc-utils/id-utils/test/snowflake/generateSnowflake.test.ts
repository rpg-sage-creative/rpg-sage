import { describe, expect, test } from "vitest";
import { generateSnowflake, snowflakeToDate } from "../../build/index.js";

const ts = 1700000000000;

describe("snowflake", () => {
	describe("generateSnowflake", () => {

		describe("deterministic generation with ts + seq", () => {

			test(`generateSnowflake({ ts, seq: 5 }) matches the Discord bit layout exactly`, () => {
				const expected = ((BigInt(ts) - 1420070400000n) << 22n) | (1n << 12n) | 5n;
				expect(generateSnowflake({ ts, seq: 5 })).toBe(expected.toString());
			});

			test(`the same { ts, seq } generates the same snowflake twice`, () => {
				expect(generateSnowflake({ ts, seq: 5 })).toBe(generateSnowflake({ ts, seq: 5 }));
			});

		});

		describe("timestamp accepts number, bigint, and Date", () => {

			test(`snowflakeToDate of a number ts round-trips exactly`, () => {
				expect(snowflakeToDate(generateSnowflake({ ts })).toISOString()).toBe(new Date(ts).toISOString());
			});

			test(`snowflakeToDate of a bigint ts round-trips exactly`, () => {
				expect(snowflakeToDate(generateSnowflake({ ts: BigInt(ts) })).toISOString()).toBe(new Date(ts).toISOString());
			});

			test(`snowflakeToDate of a Date ts round-trips exactly`, () => {
				expect(snowflakeToDate(generateSnowflake({ ts: new Date(ts) })).toISOString()).toBe(new Date(ts).toISOString());
			});

		});

		describe("increment (seq)", () => {

			test(`seq 0 is honored (nullish check), keeping the increment bits zero`, () => {
				const expected = ((BigInt(ts) - 1420070400000n) << 22n) | (1n << 12n);
				expect(generateSnowflake({ ts, seq: 0 })).toBe(expected.toString());
			});

			test(`bigint and number seq produce identical snowflakes`, () => {
				expect(generateSnowflake({ ts, seq: 5n })).toBe(generateSnowflake({ ts, seq: 5 }));
			});

			test(`without seq, consecutive calls with the same ts still differ (instance counter)`, () => {
				expect(generateSnowflake({ ts })).not.toBe(generateSnowflake({ ts }));
			});

		});

		describe("invalid seq and ts fall back instead of throwing", () => {

			test(`fractional, NaN, and Infinity seq fall through to the instance counter`, () => {
				for (const seq of [5.5, -1.5, NaN, Infinity]) {
					const snowflake = generateSnowflake({ ts, seq });
					expect(snowflake).toMatch(/^\d{16,}$/);
					// counter semantics: the next call differs even with identical args
					expect(snowflake).not.toBe(generateSnowflake({ ts, seq }));
				}
			});

			test(`integer seq converts exactly and wraps into the 12-bit increment`, () => {
				// 4096 & 0xFFF === 0 — same snowflake as seq 0; large integers (>= 2^53) convert without precision loss
				expect(generateSnowflake({ ts, seq: 4096 })).toBe(generateSnowflake({ ts, seq: 0 }));
				expect(generateSnowflake({ ts, seq: 2 ** 53 })).toBe(generateSnowflake({ ts, seq: 2 ** 53 }));
			});

			test(`a non-integer or non-finite ts (NaN, Infinity, 1.5) falls back to the current time`, () => {
				for (const bad of [NaN, Infinity, 1.5]) {
					const before = Date.now();
					const generated = snowflakeToDate(generateSnowflake({ ts: bad })).getTime();
					expect(generated).toBeGreaterThanOrEqual(before);
					expect(generated).toBeLessThanOrEqual(Date.now());
				}
			});

			test(`an invalid Date falls back to the current time instead of reaching BigInt(NaN)`, () => {
				const before = Date.now();
				const generated = snowflakeToDate(generateSnowflake({ ts: new Date(NaN), seq: 1 })).getTime();
				expect(generated).toBeGreaterThanOrEqual(before);
				expect(generated).toBeLessThanOrEqual(Date.now());
			});

		});

		describe("bare generation", () => {

			test(`generateSnowflake() returns a valid snowflake`, () => {
				const before = Date.now();
				const snowflake = generateSnowflake();
				const after = Date.now();
				expect(snowflake).toMatch(/^\d{16,}$/);
				const generated = snowflakeToDate(snowflake).getTime();
				expect(generated).toBeGreaterThanOrEqual(before);
				expect(generated).toBeLessThanOrEqual(after);
			});

			test(`empty args behave like bare generation (generator defaults, not an options object)`, () => {
				const empty = generateSnowflake({});
				expect(empty).toMatch(/^\d{16,}$/);
				// counter semantics: identical empty-args calls still differ
				expect(empty).not.toBe(generateSnowflake({}));
			});

		});

	});
});
