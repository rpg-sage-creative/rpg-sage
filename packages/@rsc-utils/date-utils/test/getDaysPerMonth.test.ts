import { describe, expect, test } from "vitest";
import { getDaysPerMonth } from "../build/index.js";

describe("date", () => {
	describe("getDaysPerMonth", () => {

		test(`no argument returns the twelve common-year month lengths in order`, () => {
			expect(getDaysPerMonth()).toStrictEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
		});

		test(`without a year, February is always 28 — the default stays common-year`, () => {
			expect(getDaysPerMonth()[1]).toBe(28);
		});

		describe("leap years", () => {

			test(`year 2024 (divisible by 4) has February at 29`, () => {
				expect(getDaysPerMonth(2024)[1]).toBe(29);
			});

			test(`year 2000 (century divisible by 400) has February at 29`, () => {
				expect(getDaysPerMonth(2000)[1]).toBe(29);
			});

			test(`year 1900 (century not divisible by 400) keeps February at 28`, () => {
				expect(getDaysPerMonth(1900)[1]).toBe(28);
			});

			test(`a Date argument uses its full year — Jun 15 2024 gives February 29`, () => {
				expect(getDaysPerMonth(new Date(2024, 5, 15))[1]).toBe(29);
			});

			test(`a Date in a common year keeps February at 28`, () => {
				expect(getDaysPerMonth(new Date(2023, 5, 15))[1]).toBe(28);
			});

			test(`only February changes — every other month is identical for a leap year`, () => {
				const leapYear = getDaysPerMonth(2024);
				expect(leapYear.filter((_, index) => index !== 1)).toStrictEqual([31, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
			});

		});

		test(`returns a fresh array on every call — mutating one result does not affect the next`, () => {
			const days = getDaysPerMonth();
			expect(days).not.toBe(getDaysPerMonth());
			days[0] = 99;
			expect(getDaysPerMonth()[0]).toBe(31);
		});

	});
});
