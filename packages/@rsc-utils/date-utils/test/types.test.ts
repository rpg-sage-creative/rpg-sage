import { describe, expect, test } from "vitest";
import type { DateLike, DateStrings } from "../build/index.js";
import { getDateStrings } from "../build/index.js";

describe("date", () => {
	describe("types", () => {

		describe("DateLike", () => {

			test(`a real Date structurally satisfies DateLike (compile-time check)`, () => {
				const dateLike: DateLike = new Date(2026, 10, 29);
				expect(dateLike.getFullYear()).toBe(2026);
			});

			test(`a plain object with the DateLike getters satisfies DateLike (compile-time check)`, () => {
				const dateLike: DateLike = {
					getFullYear: () => 2026,
					getMonth: () => 10,
					getDate: () => 29,
					getHours: () => 12,
					getMinutes: () => 30,
					getSeconds: () => 15,
					getMilliseconds: () => 123,
					getTime: () => Date.UTC(2026, 10, 29, 12, 30, 15, 123)
				};
				expect(dateLike.getMonth()).toBe(10);
			});

		});

		describe("DateStrings", () => {

			test(`getDateStrings returns exactly the ten documented keys (compile-time check via annotation)`, () => {
				const strings: DateStrings = getDateStrings(new Date(2026, 10, 29, 12, 30, 15, 123));
				expect(Object.keys(strings)).toStrictEqual([
					"year", "month", "day",
					"hours", "minutes", "seconds", "milli",
					"date", "time", "dateTime"
				]);
			});

			test(`date, time and dateTime are composed from the component strings`, () => {
				const strings: DateStrings = getDateStrings(new Date(2026, 10, 29, 12, 30, 15, 123));
				expect(strings.date).toBe(`${strings.year}-${strings.month}-${strings.day}`);
				expect(strings.time).toBe(`${strings.hours}:${strings.minutes}:${strings.seconds}.${strings.milli}`);
				expect(strings.dateTime).toBe(`${strings.date} ${strings.time}`);
			});

		});

	});
});
