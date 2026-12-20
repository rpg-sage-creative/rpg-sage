import { describe, expect, test } from "vitest";
import { toTrackerBar } from "../../../../../build/sage-lib/sage/model/utils/TrackerBars.js";

describe("toTrackerBar", () => {

	describe("predefined verticalbar (default)", () => {

		test("a value at or below zero renders the min bar", () => {
			expect(toTrackerBar(0, 10)).toBe("▕ ");
			expect(toTrackerBar(-5, 10)).toBe("▕ ");
		});

		test("a value at or above the max renders the max bar", () => {
			expect(toTrackerBar(10, 10)).toBe("▕█");
			expect(toTrackerBar(15, 10)).toBe("▕█");
		});

		test("a mid value renders an increment block", () => {
			expect(toTrackerBar(5, 10)).toBe("▕▄");
		});

		test("a non-finite value or missing max renders the unknown bar", () => {
			expect(toTrackerBar(undefined, 10)).toBe("▕?");
			expect(toTrackerBar(5, undefined)).toBe("▕?");
			expect(toTrackerBar(NaN, 10)).toBe("▕?");
		});

	});

	describe("predefined horizontalbar", () => {

		test("selects the horizontal bar by name", () => {
			expect(toTrackerBar(0, 10, "horizontalbar")).toBe("┆┈┈┈┈┆");
			expect(toTrackerBar(10, 10, "horizontalbar")).toBe("┃━━━━┃");
		});

		test("an unknown bar name falls back to the vertical default", () => {
			expect(toTrackerBar(0, 10, "nosuchbar")).toBe("▕ ");
		});

	});

	describe("custom bar spec", () => {

		test("parses 'min,inc1,inc2,...,max' and picks the increment by percentage", () => {
			// A=min, B/C/D=increments, E=max; value 5/10 = 50% -> middle increment "C"
			expect(toTrackerBar(5, 10, "A,B,C,D,E")).toBe("C");
			expect(toTrackerBar(0, 10, "A,B,C,D,E")).toBe("A");
			expect(toTrackerBar(10, 10, "A,B,C,D,E")).toBe("E");
		});

		test("a spec without enough increments falls back to the vertical default", () => {
			expect(toTrackerBar(5, 10, "A,B")).toBe("▕▄");
		});

		test("a trailing blank before the last value is treated as the unknown marker", () => {
			// "A,B,C,D, ,?" -> min A, increments B/C, max D, unknown "?" (the blank is popped with it)
			expect(toTrackerBar(undefined, 10, "A,B,C,D, ,?")).toBe("?");
			expect(toTrackerBar(0, 10, "A,B,C,D, ,?")).toBe("A");
		});

	});

});