import { beforeEach, describe, expect, test } from "vitest";
import { testing } from "@rsc-utils/random-utils";
import { ClimateType } from "../../../build/sage-pf2e/weather/weather.js";
import { rollOnTable, rollTemperatureVariation } from "../../../build/sage-pf2e/weather/tables.js";

const { clearTestInts, setRandomIntResults } = testing;

describe("weather tables", () => {

	beforeEach(() => {
		clearTestInts();
	});

	describe("rollOnTable", () => {

		test("a seeded roll returns the table row that brackets it", () => {
			setRandomIntResults(25);
			const item = rollOnTable("WindStrength");
			expect(item).not.toBeNull();
			expect(item!.min).toBeLessThanOrEqual(25);
			expect(25).toBeLessThanOrEqual(item!.max);
		});

		test("the same seed yields the same row (deterministic through the seam)", () => {
			setRandomIntResults(25);
			const first = rollOnTable("WindStrength");
			setRandomIntResults(25);
			const second = rollOnTable("WindStrength");
			expect(first).toEqual(second);
		});

		test("the returned row is a clone — repeated rolls are distinct objects", () => {
			setRandomIntResults(25, 25);
			const first = rollOnTable("WindStrength");
			const second = rollOnTable("WindStrength");
			expect(first).not.toBe(second);
		});

		test("an unknown table warns and returns null", () => {
			expect(rollOnTable("NoSuchTable")).toBeNull();
		});

	});

	describe("rollTemperatureVariation", () => {

		test("cold regions roll from the cold variation table", () => {
			setRandomIntResults(50);
			const item = rollTemperatureVariation(ClimateType.Cold);
			expect(item).toMatchObject({ variation: "-1d10", duration: "1d6+2" }); // the 41-60 band
			expect(item.min).toBeLessThanOrEqual(50);
			expect(50).toBeLessThanOrEqual(item.max);
		});

		test("temperate regions roll from the temperate variation table", () => {
			setRandomIntResults(10);
			const item = rollTemperatureVariation(ClimateType.Temperate);
			expect(item.min).toBeLessThanOrEqual(10);
			expect(10).toBeLessThanOrEqual(item.max);
			expect(item.variation).toBeDefined();
		});

		test("an unknown climate resolves to a missing table and returns null", () => {
			expect(rollTemperatureVariation(99 as ClimateType)).toBeNull();
		});

	});

});