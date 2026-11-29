import { afterEach, afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { getTemperateSeason, Hemisphere, TemperateSeason } from "../build/index.js";

const savedTZ = process.env.TZ;

beforeEach(() => {
	// the no-argument and hemisphere-only overloads read `new Date()`, so pin UTC to keep them deterministic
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
	describe("getTemperateSeason", () => {

		describe("northern hemisphere month mapping", () => {

			test(`Jan, Feb and Dec are Winter (meteorological: winter is the December-to-February bookend)`, () => {
				expect(getTemperateSeason(new Date(2023, 0, 15))).toBe(TemperateSeason.Winter);
				expect(getTemperateSeason(new Date(2023, 1, 15))).toBe(TemperateSeason.Winter);
				expect(getTemperateSeason(new Date(2023, 11, 15))).toBe(TemperateSeason.Winter);
			});

			test(`Mar, Apr and May are Spring`, () => {
				expect(getTemperateSeason(new Date(2023, 2, 15))).toBe(TemperateSeason.Spring);
				expect(getTemperateSeason(new Date(2023, 3, 15))).toBe(TemperateSeason.Spring);
				expect(getTemperateSeason(new Date(2023, 4, 15))).toBe(TemperateSeason.Spring);
			});

			test(`Jun, Jul and Aug are Summer`, () => {
				expect(getTemperateSeason(new Date(2023, 5, 15))).toBe(TemperateSeason.Summer);
				expect(getTemperateSeason(new Date(2023, 6, 15))).toBe(TemperateSeason.Summer);
				expect(getTemperateSeason(new Date(2023, 7, 15))).toBe(TemperateSeason.Summer);
			});

			test(`Sep, Oct and Nov are Fall`, () => {
				expect(getTemperateSeason(new Date(2023, 8, 15))).toBe(TemperateSeason.Fall);
				expect(getTemperateSeason(new Date(2023, 9, 15))).toBe(TemperateSeason.Fall);
				expect(getTemperateSeason(new Date(2023, 10, 15))).toBe(TemperateSeason.Fall);
			});

		});

		describe("hemisphere", () => {

			test(`the hemisphere defaults to Northern — date-only matches explicit Hemisphere.Northern`, () => {
				const june = new Date(2023, 5, 15);
				expect(getTemperateSeason(june)).toBe(getTemperateSeason(june, Hemisphere.Northern));
			});

			test(`Southern returns the opposite season — Jun is Winter there`, () => {
				expect(getTemperateSeason(new Date(2023, 5, 15), Hemisphere.Southern)).toBe(TemperateSeason.Winter);
			});

			test(`Southern Nov (northern Fall) returns Spring`, () => {
				expect(getTemperateSeason(new Date(2023, 10, 20), Hemisphere.Southern)).toBe(TemperateSeason.Spring);
			});

			test(`Southern Jan (northern Winter) returns Summer`, () => {
				expect(getTemperateSeason(new Date(2023, 0, 15), Hemisphere.Southern)).toBe(TemperateSeason.Summer);
			});

			test(`argument order does not matter — the implementation finds each arg by type (TYPING GAP: overloads only declare date-then-hemisphere)`, () => {
				const june = new Date(2023, 5, 15);
				expect(getTemperateSeason(Hemisphere.Southern as any, june as any)).toBe(TemperateSeason.Winter);
			});

			test(`QUIRK: the enum key string is accepted too — "Southern" hits the Hemisphere reverse map (faked Nov 29 → Spring instead of the default Fall)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 12) });
				expect(getTemperateSeason("Southern" as unknown as Hemisphere)).toBe(TemperateSeason.Spring);
			});

		});

		describe("no date argument", () => {

			test(`getTemperateSeason() uses the current month (faked to Nov 2026 under TZ=UTC → Fall)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 12) });
				expect(getTemperateSeason()).toBe(TemperateSeason.Fall);
			});

			test(`hemisphere-only also uses the current month (faked Nov 2026, Southern → Spring)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 12) });
				expect(getTemperateSeason(Hemisphere.Southern)).toBe(TemperateSeason.Spring);
			});

		});

	});
});
