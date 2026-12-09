import { describe, expect, test } from "vitest";
import { SDate } from "../../../../../build/systems/p20/sf2e/calendar/SDate.js";

const sdate = () => new SDate(new Date(2024, 5, 15)); // Saturday, month index 5, day 15

describe("SDate", () => {

	test("day resolves the Absalom Station weekday name", () => {
		expect(sdate().day).toBe("Seventhday"); // Saturday -> index 6
	});

	test("month reuses the Golarion month names", () => {
		expect(sdate().month).toBe("Sarenith");
	});

	test("DESIGN: YearDelta -1700 subtracts from the earth year", () => {
		const date = sdate();
		expect(date.getFullYear()).toBe(324); // 2024 - 1700
		expect(date.getEarthFullYear()).toBe(2024);
	});

	test("toString zero-pads the small Sage year", () => {
		expect(String(sdate())).toBe("0324-06-15");
	});

	test("dayType and monthType return numeric indices", () => {
		const date = sdate();
		expect(date.dayType).toBe(6);
		expect(date.monthType).toBe(5);
	});

	test("static Days carry the station weekday names", () => {
		expect(SDate.Days[0]).toBe("Firstday");
		expect(SDate.Days).toHaveLength(7);
	});

	test("YearDelta is -1700", () => {
		expect(SDate.YearDelta).toBe(-1700);
	});

	test("getNextDay preserves the SDate subclass", () => {
		expect(sdate().getNextDay()).toBeInstanceOf(SDate);
	});

});
