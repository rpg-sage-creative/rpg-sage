import { describe, expect, test } from "vitest";
import { gridOffsetToZeroZero } from "../../build/internal/index.js";

describe("gridOffsetToZeroZero", () => {
	test("no offset returns [0, 0]", () => {
		expect(gridOffsetToZeroZero()).toEqual([0, 0]);
	});

	test("the 1,1 origin maps to 0,0", () => {
		expect(gridOffsetToZeroZero([1, 1])).toEqual([0, 0]);
	});

	test("offsets shift down by one", () => {
		expect(gridOffsetToZeroZero([3, 5])).toEqual([2, 4]);
	});

	test("QUIRK: a missing component becomes -1, not 0", () => {
		expect(gridOffsetToZeroZero([undefined as unknown as number, 2])).toEqual([-1, 1]);
	});

	test("QUIRK: offsets below 1 go negative", () => {
		expect(gridOffsetToZeroZero([0, 0])).toEqual([-1, -1]);
	});
});
