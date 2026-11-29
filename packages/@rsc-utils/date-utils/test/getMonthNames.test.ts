import { describe, expect, test } from "vitest";
import { getMonthNames } from "../build/index.js";

describe("date", () => {
	describe("getMonthNames", () => {

		test(`returns the twelve month names in Month enum order (January first)`, () => {
			expect(getMonthNames()).toStrictEqual([
				"January", "February", "March", "April", "May", "June",
				"July", "August", "September", "October", "November", "December"
			]);
		});

		test(`returns a fresh array on every call — mutating one result does not affect the next`, () => {
			const names = getMonthNames();
			expect(names).not.toBe(getMonthNames());
			names[0] = "February";
			expect(getMonthNames()[0]).toBe("January");
		});

	});
});
