import { describe, expect, test } from "vitest";
import { getDayNames } from "../build/index.js";

describe("date", () => {
	describe("getDayNames", () => {

		test(`returns the seven day names in Day enum order (Sunday first)`, () => {
			expect(getDayNames()).toStrictEqual(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
		});

		test(`returns a fresh array on every call — mutating one result does not affect the next`, () => {
			const names = getDayNames();
			expect(names).not.toBe(getDayNames());
			names[0] = "Monday";
			expect(getDayNames()[0]).toBe("Sunday");
		});

	});
});
