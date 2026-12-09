import { describe, expect, test } from "vitest";
import { SageDate } from "../../build/calendar/SageDate.js";

// a fixed LOCAL date so day-of-week is timezone-independent
const june = () => new SageDate(new Date(2024, 5, 15, 10, 30, 45)); // Saturday June 15 2024

describe("SageDate", () => {

	describe("construction", () => {

		test("no arguments defaults to now (isToday)", () => {
			expect(new SageDate().isToday).toBe(true);
		});

		test("wraps a provided Date", () => {
			const date = new Date(2024, 5, 15);
			expect(new SageDate(date).getTime()).toBe(date.getTime());
		});

		test("three arguments set full year, month and date", () => {
			const date = new SageDate(2000, 5, 15);
			expect([ date.getFullYear(), date.getMonth(), date.getDate() ]).toEqual([ 2000, 5, 15 ]);
		});

		test("DESIGN: two arguments set month and date on today's year", () => {
			const date = new SageDate(1, 20); // setMonth(month, date)
			expect([ date.getMonth(), date.getDate() ]).toEqual([ 1, 20 ]);
		});

		test("a zero date argument is honored as day 0 instead of misrouting to setMonth", () => {
			// new SageDate(2000, 5, 0) sets year 2000; day 0 rolls back to the last day of May
			const date = new SageDate(2000, 5, 0);
			expect(date.getFullYear()).toBe(2000);
			expect([ date.getMonth(), date.getDate() ]).toEqual([ 4, 31 ]);
		});

		test("a zero month argument is honored rather than treated as no arguments", () => {
			// new SageDate(0, 1) is month index 0 (January), day 1 — not today
			const date = new SageDate(0, 1);
			expect([ date.getMonth(), date.getDate() ]).toEqual([ 0, 1 ]);
		});

	});

	describe("calendar getters", () => {

		test("dayType and day resolve the weekday name", () => {
			const date = june();
			expect(date.dayType).toBe(6);
			expect(date.day).toBe("Saturday");
		});

		test("monthType and month resolve the month name", () => {
			const date = june();
			expect(date.monthType).toBe(5);
			expect(date.month).toBe("June");
		});

		test("isToday is false for a past date", () => {
			expect(june().isToday).toBe(false);
		});

	});

	describe("DateLike delegation", () => {

		test("getDate, getMonth and earth year read the wrapped date", () => {
			const date = june();
			expect(date.getDate()).toBe(15);
			expect(date.getMonth()).toBe(5);
			expect(date.getEarthFullYear()).toBe(2024);
		});

		test("time getters delegate to the wrapped date", () => {
			const date = june();
			expect([ date.getHours(), date.getMinutes(), date.getSeconds() ]).toEqual([ 10, 30, 45 ]);
		});

		test("DESIGN: getFullYear adds the static YearDelta; earth getters do not", () => {
			const original = SageDate.YearDelta;
			SageDate.YearDelta = 1000;
			const date = june();
			expect(date.getFullYear()).toBe(3024);
			expect(date.getEarthFullYear()).toBe(2024);
			SageDate.YearDelta = original;
		});

		test("getFullYear equals the earth year when YearDelta is zero", () => {
			expect(june().getFullYear()).toBe(june().getEarthFullYear());
		});

	});

	describe("day arithmetic", () => {

		test("getPrevDay steps back one day, preserving the concrete class", () => {
			const prev = june().getPrevDay();
			expect(prev.getDate()).toBe(14);
			expect(prev).toBeInstanceOf(SageDate);
		});

		test("getNextDay steps forward one day", () => {
			expect(june().getNextDay().getDate()).toBe(16);
		});

		test("getPrevDay and getNextDay preserve the time of day (DST-safe stepping)", () => {
			const date = june();
			const prev = date.getPrevDay();
			const next = date.getNextDay();
			expect([ prev.getHours(), prev.getMinutes(), prev.getSeconds() ]).toEqual([ 10, 30, 45 ]);
			expect([ next.getHours(), next.getMinutes(), next.getSeconds() ]).toEqual([ 10, 30, 45 ]);
		});

	});

	describe("serialization", () => {

		test("toString renders the Sage calendar date with YearDelta applied", () => {
			expect(String(june())).toBe("2024-06-15");
		});

		test("toLongString renders weekday, month, date and Sage year", () => {
			expect(june().toLongString()).toBe("Saturday, June 15, 2024");
		});

		test("toEarthString renders the underlying earth date", () => {
			expect(june().toEarthString()).toBe("2024-06-15");
		});

		test("toLongEarthString renders earth weekday, month and year", () => {
			expect(june().toLongEarthString()).toBe("Saturday, June 15, 2024");
		});

		test("toDate returns the full underlying date, not just the day of month", () => {
			const date = june();
			expect(date.toDate().getTime()).toBe(date.getTime());
		});

	});

	describe("statics", () => {

		test("EarthDays and EarthMonths mirror the date-utils names", () => {
			expect(SageDate.EarthDays).toHaveLength(7);
			expect(SageDate.EarthMonths).toHaveLength(12);
		});

		test("DaysPerMonth is the standard Gregorian month-length table", () => {
			expect(SageDate.DaysPerMonth).toEqual([ 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 ]);
		});

		test("YearDelta defaults to zero", () => {
			expect(SageDate.YearDelta).toBe(0);
		});

	});

});
