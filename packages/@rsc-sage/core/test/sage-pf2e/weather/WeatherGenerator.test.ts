import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ClimateType, ElevationType } from "../../../build/sage-pf2e/weather/weather.js";
import { WeatherGenerator } from "../../../build/sage-pf2e/weather/WeatherGenerator.js";

// pin the clock so GDate defaults and the getHours()-driven "current" temp are deterministic
const FIXED_NOW = new Date(2000, 0, 1, 12, 0, 0);
const NOW_HOUR = FIXED_NOW.getHours();

const generator = () => new WeatherGenerator(ClimateType.Temperate, ElevationType.Lowland);

describe("WeatherGenerator", () => {

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(FIXED_NOW);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	describe("construction", () => {

		test("stores climate and elevation, defaults desert to false, and dates from now", () => {
			const gen = generator();
			expect(gen.climate).toBe(ClimateType.Temperate);
			expect(gen.elevation).toBe(ElevationType.Lowland);
			expect(gen.desert).toBe(false);
			expect(gen.date).toBeDefined();
		});

		test("an explicit date is kept", () => {
			const gen = generator();
			const other = new WeatherGenerator(ClimateType.Cold, ElevationType.Highland, gen.date);
			expect(other.date).toBe(gen.date);
		});

	});

	describe("createExport", () => {

		test("a single day exports a header plus 24 hourly rows", () => {
			const out = WeatherGenerator.createExport(generator().createToday());
			expect(out.split("\n")).toHaveLength(25); // 1 header + 24 hours
		});

		test("the TSV header lists the day and hour columns", () => {
			const header = WeatherGenerator.createExport(generator().createToday()).split("\n")[0];
			for (const column of ["Elevation", "Climate", "Desert", "High", "Low", "Cloud Cover", "Hour", "Temp F", "Wind Speed"]) {
				expect(header).toContain(column);
			}
			expect(header.split("\t").length).toBeGreaterThan(15);
		});

		test("multiple days produce one header and 24 rows per day", () => {
			const out = WeatherGenerator.createExport(generator().createNextWeek());
			expect(out.split("\n")).toHaveLength(1 + 7 * 24);
		});

		test("CSV output quotes a description containing a comma", () => {
			const day = generator().createToday();
			day.description = "has, comma";
			expect(WeatherGenerator.createExport(day, ",")).toContain('"has, comma"');
		});

		test("a pipe delimiter is honored", () => {
			const header = WeatherGenerator.createExport(generator().createToday(), "|").split("\n")[0];
			expect(header).toContain("|");
			expect(header.split("|").length).toBeGreaterThan(15);
		});

		test("an array of days exports like a multi-day run", () => {
			const gen = generator();
			expect(WeatherGenerator.createExport([gen.createToday(), gen.createToday()]).split("\n")).toHaveLength(1 + 2 * 24);
		});

	});

	describe("generation shapes", () => {

		test("createToday yields one day with 24 hourly results", () => {
			const day = generator().createToday();
			expect(day.hours).toHaveLength(24);
			expect(typeof day.high).toBe("number");
			expect(typeof day.low).toBe("number");
			expect(day.date).toBeDefined();
		});

		test("createNextWeek yields seven 24-hour days with advancing dates", () => {
			const days = generator().createNextWeek();
			expect(days).toHaveLength(7);
			expect(days.every(day => day.hours.length === 24)).toBe(true);
			for (let i = 1; i < days.length; i++) {
				expect(days[i].date.toDate().getTime()).toBeGreaterThan(days[i - 1].date.toDate().getTime());
			}
		});

		test("createNextMonth yields 31 days and createNextYear yields 366", () => {
			expect(generator().createNextMonth()).toHaveLength(31);
			expect(generator().createNextYear()).toHaveLength(366);
		});

		test("every generated day carries genProps echoing the generator", () => {
			const day = generator().createToday();
			expect(day.genProps).toMatchObject({ climate: ClimateType.Temperate, elevation: ElevationType.Lowland, desert: false });
		});

	});

	describe("createMonth / createYear trimming", () => {

		test("createMonth returns only days within a single month type", () => {
			const days = generator().createMonth();
			expect(days.length).toBeGreaterThan(0);
			expect(days.every(day => day.date.monthType === days[0].date.monthType)).toBe(true);
		});

		test("createYear returns only days within a single year", () => {
			const days = generator().createYear();
			expect(days.length).toBeGreaterThan(360);
			expect(days.every(day => day.date.getFullYear() === days[0].date.getFullYear())).toBe(true);
		});

	});

	describe("current temperature (getHours dependency)", () => {

		test("a multi-day run sets each day's current from the pinned hour's temp", () => {
			const days = generator().createNextWeek();
			for (const day of days) {
				expect(day.current).toBe(Math.round(day.hours[NOW_HOUR].temp));
			}
		});

		test("QUIRK: createToday's current is batch-size dependent — normalizeHourlyResults runs on the full randomWeather batch before generateDays slices to one day, so a single-day request keeps 0 only when the batch was exactly one day", () => {
			// not asserted to a fixed value: the temp-duration roll decides whether day 0 was paired
			const current = generator().createToday().current;
			expect(typeof current).toBe("number");
		});

	});

});