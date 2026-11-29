import { afterEach, afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { getTropicalSeason, Hemisphere, TropicalSeason } from "../build/index.js";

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
	describe("getTropicalSeason", () => {

		describe("northern hemisphere month mapping", () => {

			test(`Jan through Apr are Dry`, () => {
				expect(getTropicalSeason(new Date(2023, 0, 15))).toBe(TropicalSeason.Dry);
				expect(getTropicalSeason(new Date(2023, 1, 15))).toBe(TropicalSeason.Dry);
				expect(getTropicalSeason(new Date(2023, 2, 15))).toBe(TropicalSeason.Dry);
				expect(getTropicalSeason(new Date(2023, 3, 15))).toBe(TropicalSeason.Dry);
			});

			test(`May through Oct are Wet`, () => {
				expect(getTropicalSeason(new Date(2023, 4, 15))).toBe(TropicalSeason.Wet);
				expect(getTropicalSeason(new Date(2023, 5, 15))).toBe(TropicalSeason.Wet);
				expect(getTropicalSeason(new Date(2023, 6, 15))).toBe(TropicalSeason.Wet);
				expect(getTropicalSeason(new Date(2023, 7, 15))).toBe(TropicalSeason.Wet);
				expect(getTropicalSeason(new Date(2023, 8, 15))).toBe(TropicalSeason.Wet);
				expect(getTropicalSeason(new Date(2023, 9, 15))).toBe(TropicalSeason.Wet);
			});

			test(`Nov and Dec are Dry`, () => {
				expect(getTropicalSeason(new Date(2023, 10, 15))).toBe(TropicalSeason.Dry);
				expect(getTropicalSeason(new Date(2023, 11, 15))).toBe(TropicalSeason.Dry);
			});

		});

		describe("hemisphere", () => {

			test(`the hemisphere defaults to Northern — date-only matches explicit Hemisphere.Northern`, () => {
				const june = new Date(2023, 5, 15);
				expect(getTropicalSeason(june)).toBe(getTropicalSeason(june, Hemisphere.Northern));
			});

			test(`Southern returns the opposite season — Jun (northern Wet) is Dry there`, () => {
				expect(getTropicalSeason(new Date(2023, 5, 15), Hemisphere.Southern)).toBe(TropicalSeason.Dry);
			});

			test(`Southern Jan (northern Dry) returns Wet`, () => {
				expect(getTropicalSeason(new Date(2023, 0, 15), Hemisphere.Southern)).toBe(TropicalSeason.Wet);
			});

			test(`argument order does not matter — the implementation finds each arg by type (TYPING GAP: overloads only declare date-then-hemisphere)`, () => {
				const june = new Date(2023, 5, 15);
				expect(getTropicalSeason(Hemisphere.Southern as any, june as any)).toBe(TropicalSeason.Dry);
			});

			test(`QUIRK: the enum key string is accepted too — "Southern" hits the Hemisphere reverse map (faked Nov 29 → Wet instead of the default Dry)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 12) });
				expect(getTropicalSeason("Southern" as unknown as Hemisphere)).toBe(TropicalSeason.Wet);
			});

		});

		describe("no date argument", () => {

			test(`getTropicalSeason() uses the current month (faked to Nov 2026 under TZ=UTC → Dry)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 12) });
				expect(getTropicalSeason()).toBe(TropicalSeason.Dry);
			});

			test(`hemisphere-only also uses the current month (faked Nov 2026, Southern → Wet)`, () => {
				vi.useFakeTimers({ toFake:["Date"], now: Date.UTC(2026, 10, 29, 12) });
				expect(getTropicalSeason(Hemisphere.Southern)).toBe(TropicalSeason.Wet);
			});

		});

	});
});
