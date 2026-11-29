import { describe, expect, test } from "vitest";
import { MILLISECONDS_PER_DAY } from "../build/index.js";

describe("date", () => {
	describe("consts", () => {

		test(`MILLISECONDS_PER_DAY is 86_400_000`, () => {
			expect(MILLISECONDS_PER_DAY).toBe(86400000);
		});

		test(`MILLISECONDS_PER_DAY equals 24 * 60 * 60 * 1000 (the |0 int32 coercion keeps the value intact)`, () => {
			expect(MILLISECONDS_PER_DAY).toBe(24 * 60 * 60 * 1000);
		});

	});
});
