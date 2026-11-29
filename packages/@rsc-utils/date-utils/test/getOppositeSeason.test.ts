import { describe, expect, test } from "vitest";
import { getOppositeSeason, Season, TemperateSeason, TropicalSeason } from "../build/index.js";

describe("date", () => {
	describe("getOppositeSeason", () => {

		describe("temperate pairs", () => {

			test(`Winter returns Summer`, () => {
				expect(getOppositeSeason(Season.Winter)).toBe(Season.Summer);
			});

			test(`Spring returns Fall`, () => {
				expect(getOppositeSeason(Season.Spring)).toBe(Season.Fall);
			});

			test(`Summer returns Winter`, () => {
				expect(getOppositeSeason(Season.Summer)).toBe(Season.Winter);
			});

			test(`Fall returns Spring`, () => {
				expect(getOppositeSeason(Season.Fall)).toBe(Season.Spring);
			});

		});

		describe("tropical pair", () => {

			test(`Wet returns Dry`, () => {
				expect(getOppositeSeason(Season.Wet)).toBe(Season.Dry);
			});

			test(`Dry returns Wet`, () => {
				expect(getOppositeSeason(Season.Dry)).toBe(Season.Wet);
			});

		});

		describe("sub-enums", () => {

			test(`TemperateSeason.Spring returns Season.Fall (value 4) — the enums share values so the swap stays in range`, () => {
				expect(getOppositeSeason(TemperateSeason.Spring)).toBe(Season.Fall);
			});

			test(`TropicalSeason.Wet returns TropicalSeason.Dry`, () => {
				expect(getOppositeSeason(TropicalSeason.Wet)).toBe(TropicalSeason.Dry);
			});

		});

		describe("invalid values", () => {

			test(`0 (below Season.Winter) returns undefined`, () => {
				const season: number = 0;
				expect(getOppositeSeason(season)).toBeUndefined();
			});

			test(`7 (above Season.Dry) returns undefined`, () => {
				const season: number = 7;
				expect(getOppositeSeason(season)).toBeUndefined();
			});

			test(`NaN returns undefined`, () => {
				expect(getOppositeSeason(Number.NaN)).toBeUndefined();
			});

		});

		test(`the swap is an involution — every valid season round-trips back to itself`, () => {
			for (const season of [Season.Winter, Season.Spring, Season.Summer, Season.Fall, Season.Wet, Season.Dry]) {
				expect(getOppositeSeason(getOppositeSeason(season))).toBe(season);
			}
		});

	});
});
