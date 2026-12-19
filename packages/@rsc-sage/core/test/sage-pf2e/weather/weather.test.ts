import { beforeEach, describe, expect, test } from "vitest";
import { Season } from "@rsc-utils/date-utils";
import { testing } from "@rsc-utils/random-utils";
import {
	ClimateType,
	ElevationType,
	PrecipitationFrequencyType,
	PrecipitationIntensityType,
	getBasePrecipitationFrequency,
	getBasePrecipitationIntensity,
	getBaseTemp,
	testForPrecipitation,
} from "../../../build/sage-pf2e/weather/weather.js";

const { clearTestInts, setRandomIntResults } = testing;

describe("weather helpers", () => {

	describe("getBaseTemp", () => {

		test("reads the baseline table for climate and season with no elevation change", () => {
			expect(getBaseTemp(ClimateType.Temperate, Season.Summer, ElevationType.Lowland)).toBe(80);
		});

		test("sea level adds 10 degrees", () => {
			expect(getBaseTemp(ClimateType.Cold, Season.Winter, ElevationType.SeaLevel)).toBe(30); // 20 + 10
		});

		test("highland subtracts 10 degrees", () => {
			expect(getBaseTemp(ClimateType.Tropical, Season.Summer, ElevationType.Highland)).toBe(85); // 95 - 10
		});

		test("QUIRK: the polar-distance adjustments are commented out — only elevation changes the baseline", () => {
			// the source notes "-20 within 250 miles / -10 within 500 miles of the poles" but never applies them
			expect(getBaseTemp(ClimateType.Cold, Season.Winter, ElevationType.Lowland)).toBe(20);
		});

	});

	describe("getBasePrecipitationFrequency", () => {

		test("spring/fall are Common in tropical lands and Intermittent elsewhere", () => {
			expect(getBasePrecipitationFrequency(ClimateType.Tropical, Season.Spring, ElevationType.Lowland)).toBe(PrecipitationFrequencyType.Common);
			expect(getBasePrecipitationFrequency(ClimateType.Cold, Season.Spring, ElevationType.Lowland)).toBe(PrecipitationFrequencyType.Intermittent);
		});

		test("summer flips the tropical/other relationship", () => {
			expect(getBasePrecipitationFrequency(ClimateType.Tropical, Season.Summer, ElevationType.Lowland)).toBe(PrecipitationFrequencyType.Intermittent);
			expect(getBasePrecipitationFrequency(ClimateType.Temperate, Season.Summer, ElevationType.Lowland)).toBe(PrecipitationFrequencyType.Common);
		});

		test("winter is always Rare", () => {
			expect(getBasePrecipitationFrequency(ClimateType.Cold, Season.Winter, ElevationType.Lowland)).toBe(PrecipitationFrequencyType.Rare);
		});

		test("highland steps the frequency down one", () => {
			expect(getBasePrecipitationFrequency(ClimateType.Temperate, Season.Summer, ElevationType.Highland)).toBe(PrecipitationFrequencyType.Intermittent);
		});

		test("winter highland steps Rare down to Drought", () => {
			expect(getBasePrecipitationFrequency(ClimateType.Cold, Season.Winter, ElevationType.Highland)).toBe(PrecipitationFrequencyType.Drought); // Rare(1) - 1
		});

		test("QUIRK: an unrecognized season logs an error and leaves the frequency at Drought(0)", () => {
			expect(getBasePrecipitationFrequency(ClimateType.Cold, "bogus" as unknown as Season, ElevationType.Lowland)).toBe(PrecipitationFrequencyType.Drought);
		});

	});

	describe("getBasePrecipitationIntensity", () => {

		test("sea level starts at Heavy, lowland at Medium", () => {
			expect(getBasePrecipitationIntensity(ClimateType.Temperate, Season.Summer, ElevationType.SeaLevel)).toBe(PrecipitationIntensityType.Heavy);
			expect(getBasePrecipitationIntensity(ClimateType.Temperate, Season.Summer, ElevationType.Lowland)).toBe(PrecipitationIntensityType.Medium);
		});

		test("cold steps down, tropical steps up", () => {
			expect(getBasePrecipitationIntensity(ClimateType.Cold, Season.Summer, ElevationType.Lowland)).toBe(PrecipitationIntensityType.Light); // Medium - 1
			expect(getBasePrecipitationIntensity(ClimateType.Tropical, Season.Summer, ElevationType.Lowland)).toBe(PrecipitationIntensityType.Heavy); // Medium + 1
		});

		test("tropical sea level reaches Torrential", () => {
			expect(getBasePrecipitationIntensity(ClimateType.Tropical, Season.Summer, ElevationType.SeaLevel)).toBe(PrecipitationIntensityType.Torrential); // Heavy + 1
		});

		test("cold sea level lands back at Medium (Heavy - 1)", () => {
			expect(getBasePrecipitationIntensity(ClimateType.Cold, Season.Summer, ElevationType.SeaLevel)).toBe(PrecipitationIntensityType.Medium);
		});

		test("QUIRK: the season parameter is ignored (named '_')", () => {
			expect(getBasePrecipitationIntensity(ClimateType.Temperate, Season.Winter, ElevationType.Lowland))
				.toBe(getBasePrecipitationIntensity(ClimateType.Temperate, Season.Summer, ElevationType.Lowland));
		});

	});

	describe("testForPrecipitation", () => {

		beforeEach(() => {
			clearTestInts();
		});

		test("each frequency has its own d100 threshold", () => {
			setRandomIntResults(3);
			expect(testForPrecipitation(PrecipitationFrequencyType.Drought)).toBe(true); // 3 <= 5
			setRandomIntResults(6);
			expect(testForPrecipitation(PrecipitationFrequencyType.Drought)).toBe(false); // 6 > 5
			setRandomIntResults(60);
			expect(testForPrecipitation(PrecipitationFrequencyType.Common)).toBe(true); // 60 <= 60
			setRandomIntResults(95);
			expect(testForPrecipitation(PrecipitationFrequencyType.Constant)).toBe(true); // 95 <= 95
			setRandomIntResults(96);
			expect(testForPrecipitation(PrecipitationFrequencyType.Constant)).toBe(false); // 96 > 95
		});

		test("QUIRK: an unrecognized frequency logs an error and returns false", () => {
			setRandomIntResults(50);
			expect(testForPrecipitation(99 as PrecipitationFrequencyType)).toBe(false);
		});

	});

});