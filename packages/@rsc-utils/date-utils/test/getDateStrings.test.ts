import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { DateLike } from "../build/index.js";
import { getDateStrings } from "../build/index.js";

const savedTZ = process.env.TZ;

beforeEach(() => {
	// the no-argument overload reads `new Date()`, so pin UTC to keep it deterministic across hosts
	process.env.TZ = "UTC";
});

afterEach(() => vi.useRealTimers());

afterAll(() => {
	if (savedTZ === undefined) {
		delete process.env.TZ;
	} else {
		process.env.TZ = savedTZ;
	}
});

describe("date", () => {
	describe("getDateStrings", () => {

		test(`new Date(1978, 11, 24, 19, 45) produces the full strings object`, () => {
			const input = new Date(1978, 11, 24, 19, 45);
			expect(getDateStrings(input)).toStrictEqual({
				year: "1978", month: "12", day: "24",
				hours: "19", minutes: "45", seconds: "00", milli: "000",
				date: "1978-12-24", time: "19:45:00.000", dateTime: "1978-12-24 19:45:00.000"
			});
		});

		test(`single-digit components are zero-padded (month/day/hours/minutes pad to 2, milli pads to 3)`, () => {
			const input = new Date(2026, 0, 5, 9, 7, 3, 42);
			expect(getDateStrings(input)).toStrictEqual({
				year: "2026", month: "01", day: "05",
				hours: "09", minutes: "07", seconds: "03", milli: "042",
				date: "2026-01-05", time: "09:07:03.042", dateTime: "2026-01-05 09:07:03.042"
			});
		});

		test(`year 800 is padded up to four digits ("0800")`, () => {
			const input = new Date(800, 0, 1);
			expect(input.getFullYear()).toBe(800);
			expect(getDateStrings(input).year).toBe("0800");
		});

		test(`negative years pad around the sign — QUIRK: year -5 becomes "00-5" and date "00-5-01-01"`, () => {
			const input = new Date(-5, 0, 1);
			expect(input.getFullYear()).toBe(-5);
			const strings = getDateStrings(input);
			expect(strings.year).toBe("00-5");
			expect(strings.date).toBe("00-5-01-01");
		});

		test(`a plain DateLike object works — getTime is part of the type but never called`, () => {
			const dateLike: DateLike = {
				getFullYear: () => 2026,
				getMonth: () => 0,
				getDate: () => 5,
				getHours: () => 9,
				getMinutes: () => 7,
				getSeconds: () => 3,
				getMilliseconds: () => 42,
				getTime: () => {
					throw new Error("getTime should not be called");
				}
			};
			expect(getDateStrings(dateLike).dateTime).toBe("2026-01-05 09:07:03.042");
		});

		describe("no argument", () => {

			test(`getDateStrings() formats the current date (faked to 2026-11-29T20:30:15.123Z under TZ=UTC)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 20, 30, 15, 123) });
				expect(getDateStrings().dateTime).toBe("2026-11-29 20:30:15.123");
			});

		});

	});
});
