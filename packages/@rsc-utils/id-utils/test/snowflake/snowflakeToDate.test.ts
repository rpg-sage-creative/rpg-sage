import { describe, expect, test } from "vitest";
import { generateSnowflake, snowflakeToDate } from "../../build/index.js";

const ts = 1700000000000;

describe("snowflake", () => {
	describe("snowflakeToDate", () => {

		test(`round-trips the timestamp of a generated snowflake exactly`, () => {
			expect(snowflakeToDate(generateSnowflake({ ts, seq: 5 })).toISOString()).toBe("2023-11-14T22:13:20.000Z");
		});

		test(`a custom epoch shifts the result by that epoch (epoch 0 lands in 1978)`, () => {
			expect(snowflakeToDate(generateSnowflake({ ts, seq: 5 }), 0).toISOString()).toBe("1978-11-14T22:13:20.000Z");
		});

		test(`a bare generateSnowflake() maps to the current time`, () => {
			const before = Date.now();
			const date = snowflakeToDate(generateSnowflake());
			const after = Date.now();
			expect(date.getTime()).toBeGreaterThanOrEqual(before);
			expect(date.getTime()).toBeLessThanOrEqual(after);
		});

		test(`later timestamps produce later dates`, () => {
			const dates = [0, 1, 5].map(offset => snowflakeToDate(generateSnowflake({ ts: ts + offset * 7, seq: 1 })));
			expect(dates[0].getTime()).toBeLessThan(dates[1].getTime());
			expect(dates[1].getTime()).toBeLessThan(dates[2].getTime());
		});

		test(`lexicographic sort of same-length snowflakes matches date order`, () => {
			const byDate = [0, 1, 5].map(offset => generateSnowflake({ ts: ts + offset * 7, seq: 1 }));
			expect(byDate.every(s => s.length === byDate[0]!.length)).toBe(true);
			expect([...byDate].sort()).toEqual(byDate);
		});

	});
});
