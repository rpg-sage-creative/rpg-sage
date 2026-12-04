import { describe, expect, test } from "vitest";
import { calculateValidClip } from "../../build/internal/index.js";

const natural = {naturalHeight:20, naturalWidth:10};

describe("calculateValidClip", () => {
	test("no clip returns the full natural region", () => {
		expect(calculateValidClip({}, natural)).toEqual([0, 0, 10, 20]);
	});

	test("x is clamped to naturalWidth - 1, leaving at least one column", () => {
		expect(calculateValidClip({clipX:100}, natural)).toEqual([9, 0, 1, 20]);
	});

	test("negative clipX measures from the right edge", () => {
		expect(calculateValidClip({clipX:-3}, natural)).toEqual([7, 0, 3, 20]);
	});

	test("negative clipWidth clips that many pixels off the end", () => {
		expect(calculateValidClip({clipWidth:-4, clipX:2}, natural)).toEqual([2, 0, 4, 20]);
	});

	test("clipWidth is clamped to the remaining width", () => {
		expect(calculateValidClip({clipWidth:999}, natural)).toEqual([0, 0, 10, 20]);
	});

	test("negative clipY measures from the bottom edge", () => {
		expect(calculateValidClip({clipY:-5}, natural)).toEqual([0, 15, 10, 5]);
	});

	test("y is clamped to naturalHeight - 1", () => {
		expect(calculateValidClip({clipY:999}, natural)).toEqual([0, 19, 10, 1]);
	});

	test("zero clipWidth means full width, not zero width", () => {
		expect(calculateValidClip({clipHeight:0, clipWidth:0}, natural)).toEqual([0, 0, 10, 20]);
	});
});
