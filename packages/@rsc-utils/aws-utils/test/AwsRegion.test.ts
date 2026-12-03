import { describe, expect, test } from "vitest";
import { isAwsRegion } from "../build/index.js";

describe("isAwsRegion", () => {

	describe("true for listed regions", () => {

		test(`first and last entries of the region list`, () => {
			expect(isAwsRegion("us-east-1")).toBe(true);
			expect(isAwsRegion("mx-central-1")).toBe(true);
		});

		test(`a middle entry`, () => {
			expect(isAwsRegion("eu-west-2")).toBe(true);
		});

	});

	describe("false for everything else", () => {

		test(`QUIRK: "local" is not a listed region — DdbRepo.DdbClientConfig casts around the type to use it`, () => {
			expect(isAwsRegion("local")).toBe(false);
		});

		test(`unknown, empty, and case-mismatched strings`, () => {
			expect(isAwsRegion("us-east-0")).toBe(false);
			expect(isAwsRegion("")).toBe(false);
			expect(isAwsRegion("US-EAST-1")).toBe(false);
		});

		test(`non-string values`, () => {
			expect(isAwsRegion(undefined)).toBe(false);
			expect(isAwsRegion(null)).toBe(false);
			expect(isAwsRegion(1)).toBe(false);
			expect(isAwsRegion({})).toBe(false);
			expect(isAwsRegion(["us-east-1"])).toBe(false);
		});

	});

});
