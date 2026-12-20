import { describe, expect, test } from "vitest";
import { parseTrackerDots, toTrackerDots } from "../../../../../build/sage-lib/sage/model/utils/TrackerDots.js";

describe("toTrackerDots", () => {

	test("a statKey shape suffix selects the dot glyphs", () => {
		expect(toTrackerDots({ statKey: "luck.dots", value: 2, maxValue: 3 })).toBe("●●○");
		expect(toTrackerDots({ statKey: "hp.hearts", value: 1, maxValue: 2 })).toBe("♥♡");
	});

	test("without a max, only the filled dots render", () => {
		expect(toTrackerDots({ statKey: "luck.dots", value: 2 })).toBe("●●");
	});

	test("a non-finite value renders the unknown marker", () => {
		expect(toTrackerDots({ statKey: "luck.dots" })).toBe("?");
	});

	test("a negative value is clamped to zero (all off)", () => {
		expect(toTrackerDots({ statKey: "luck.dots", value: -3, maxValue: 2 })).toBe("○○");
	});

	test("a value above the max fills every dot", () => {
		expect(toTrackerDots({ statKey: "luck.dots", value: 9, maxValue: 2 })).toBe("●●");
	});

});

describe("parseTrackerDots", () => {

	test("a known shape key yields its dot values and the stripped statKey", () => {
		expect(parseTrackerDots("luck.dots")).toEqual({ dotsValues: "○,●,?", statKey: "luck" });
	});

	test("an unknown shape key yields undefined", () => {
		expect(parseTrackerDots("nope.nothingshape")).toBeUndefined();
	});

});