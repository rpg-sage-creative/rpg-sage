import { describe, expect, test } from "vitest";
import { Day, DayNight, Hemisphere, Month, Season, TemperateSeason, TropicalSeason } from "../build/index.js";

describe("date", () => {
	describe("enums", () => {

		describe("Day", () => {

			test(`Day is 0-indexed to match DateLike.getDay()`, () => {
				expect(Day.Sunday).toBe(0);
				expect(Day.Monday).toBe(1);
				expect(Day.Tuesday).toBe(2);
				expect(Day.Wednesday).toBe(3);
				expect(Day.Thursday).toBe(4);
				expect(Day.Friday).toBe(5);
				expect(Day.Saturday).toBe(6);
			});

			test(`Day reverse-maps numbers back to names`, () => {
				expect(Day[0]).toBe("Sunday");
				expect(Day[6]).toBe("Saturday");
			});

		});

		describe("DayNight", () => {

			test(`DayNight.Day is 0 and DayNight.Night is 1, with reverse mapping`, () => {
				expect(DayNight.Day).toBe(0);
				expect(DayNight.Night).toBe(1);
				expect(DayNight[0]).toBe("Day");
				expect(DayNight[1]).toBe("Night");
			});

		});

		describe("Hemisphere", () => {

			test(`Hemisphere.Northern is 0 and Hemisphere.Southern is 1, with reverse mapping`, () => {
				expect(Hemisphere.Northern).toBe(0);
				expect(Hemisphere.Southern).toBe(1);
				expect(Hemisphere[0]).toBe("Northern");
				expect(Hemisphere[1]).toBe("Southern");
			});

		});

		describe("Month", () => {

			test(`Month is 0-indexed to match DateLike.getMonth()`, () => {
				expect(Month.January).toBe(0);
				expect(Month.February).toBe(1);
				expect(Month.March).toBe(2);
				expect(Month.April).toBe(3);
				expect(Month.May).toBe(4);
				expect(Month.June).toBe(5);
				expect(Month.July).toBe(6);
				expect(Month.August).toBe(7);
				expect(Month.September).toBe(8);
				expect(Month.October).toBe(9);
				expect(Month.November).toBe(10);
				expect(Month.December).toBe(11);
			});

			test(`Month reverse-maps numbers back to names`, () => {
				expect(Month[0]).toBe("January");
				expect(Month[11]).toBe("December");
			});

		});

		describe("Season", () => {

			test(`Season starts at 1 (no zero value) and runs Winter through Dry`, () => {
				expect(Season.Winter).toBe(1);
				expect(Season.Spring).toBe(2);
				expect(Season.Summer).toBe(3);
				expect(Season.Fall).toBe(4);
				expect(Season.Wet).toBe(5);
				expect(Season.Dry).toBe(6);
			});

			test(`Season reverse-maps numbers back to names`, () => {
				expect(Season[1]).toBe("Winter");
				expect(Season[6]).toBe("Dry");
			});

		});

		describe("TemperateSeason", () => {

			test(`TemperateSeason values 1-4 match the matching Season members (enum compatibility)`, () => {
				expect(TemperateSeason.Winter).toBe(Season.Winter);
				expect(TemperateSeason.Spring).toBe(Season.Spring);
				expect(TemperateSeason.Summer).toBe(Season.Summer);
				expect(TemperateSeason.Fall).toBe(Season.Fall);
			});

			test(`TemperateSeason reverse-maps numbers back to names`, () => {
				expect(TemperateSeason[1]).toBe("Winter");
				expect(TemperateSeason[4]).toBe("Fall");
			});

		});

		describe("TropicalSeason", () => {

			test(`TropicalSeason values 5 and 6 match the matching Season members (enum compatibility)`, () => {
				expect(TropicalSeason.Wet).toBe(Season.Wet);
				expect(TropicalSeason.Dry).toBe(Season.Dry);
			});

			test(`TropicalSeason reverse-maps numbers back to names`, () => {
				expect(TropicalSeason[5]).toBe("Wet");
				expect(TropicalSeason[6]).toBe("Dry");
			});

		});

	});
});
