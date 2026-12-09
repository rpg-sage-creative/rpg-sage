import { describe, expect, test } from "vitest";
import { GDate } from "../../../../../build/systems/p20/pf2e/calendar/GDate.js";

// fixed LOCAL date: Saturday, index month 5 (Sarenith), day 15
const gdate = () => new GDate(new Date(2024, 5, 15));

describe("GDate", () => {

	test("day resolves the Golarion weekday name", () => {
		expect(gdate().day).toBe("Starday"); // Saturday -> index 6
	});

	test("month resolves the Golarion month name", () => {
		expect(gdate().month).toBe("Sarenith"); // index 5
	});

	test("dayType and monthType return the numeric indices", () => {
		const date = gdate();
		expect(date.dayType).toBe(6);
		expect(date.monthType).toBe(5);
	});

	test("DESIGN: YearDelta 2700 shifts the Sage year above the earth year", () => {
		const date = gdate();
		expect(date.getFullYear()).toBe(4724);
		expect(date.getEarthFullYear()).toBe(2024);
	});

	test("toString uses the shifted year", () => {
		expect(String(gdate())).toBe("4724-06-15");
	});

	test("toLongString uses Golarion day and month names", () => {
		expect(gdate().toLongString()).toBe("Starday, Sarenith 15, 4724");
	});

	test("temperateSeason maps the month to a season", () => {
		expect(new GDate(new Date(2024, 5, 15)).temperateSeason).toBe("Summer");
		expect(new GDate(new Date(2024, 11, 15)).temperateSeason).toBe("Winter");
	});

	test("tropicalSeason maps the month to a wet/dry season", () => {
		expect(gdate().tropicalSeason).toBe("Wet");
	});

	test("static Days and Months expose the Golarion calendars", () => {
		expect(GDate.Days).toHaveLength(7);
		expect(GDate.Months[0]).toBe("Abadius");
	});

	test("YearDelta is 2700", () => {
		expect(GDate.YearDelta).toBe(2700);
	});

	test("getPrevDay preserves the GDate subclass", () => {
		expect(gdate().getPrevDay()).toBeInstanceOf(GDate);
	});

});
