import { describe, expect, test } from "vitest";
import { numericError, type NumericType } from "../build/index.js";

describe("numericError", () => {

	describe("type selection — numeric (default)", () => {

		test(`numbers and bigints are valid types and produce RangeErrors`, () => {
			expect(numericError({ argKey:`count`, value:9 }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, value:9.5 }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, value:9n }).constructor).toBe(RangeError);
		});

		test(`an explicit type:"numeric" behaves like the default`, () => {
			expect(numericError({ argKey:`count`, type:"numeric", value:9 }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, type:"numeric", value:9n }).constructor).toBe(RangeError);
		});

		test(`null and undefined values produce TypeErrors`, () => {
			expect(numericError({ argKey:`count`, value:null }).constructor).toBe(TypeError);
			expect(numericError({ argKey:`count`, value:undefined }).constructor).toBe(TypeError);
		});

		test(`a numeric string produces a TypeError`, () => {
			expect(numericError({ argKey:`count`, value:"9" }).constructor).toBe(TypeError);
			expect(numericError({ argKey:`count`, min:1, max:5, value:"9" }).constructor).toBe(TypeError);
		});

		test(`the default kind is "a numeric"`, () => {
			expect(numericError({ argKey:`count`, value:null }).message).toContain(`must be a numeric`);
		});

	});

	describe("type selection — integer", () => {

		test(`integers produce RangeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"integer", value:9 }).constructor).toBe(RangeError);
		});

		test(`non-integer numbers produce TypeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"integer", value:9.5 }).constructor).toBe(TypeError);
			expect(numericError({ argKey:`count`, type:"integer", value:NaN }).constructor).toBe(TypeError);
		});

		test(`bigints produce TypeErrors (Number.isInteger is false)`, () => {
			expect(numericError({ argKey:`count`, type:"integer", value:9n }).constructor).toBe(TypeError);
		});

		test(`the integer kind is "an integer"`, () => {
			expect(numericError({ argKey:`count`, type:"integer", value:null }).message).toContain(`must be an integer`);
		});

	});

	describe("type selection — number", () => {

		test(`every number is a valid type, even NaN and ±Infinity`, () => {
			expect(numericError({ argKey:`count`, type:"number", value:9 }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, type:"number", value:9.5 }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, type:"number", value:NaN }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, type:"number", value:Infinity }).constructor).toBe(RangeError);
		});

		test(`bigints and strings produce TypeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"number", value:9n }).constructor).toBe(TypeError);
			expect(numericError({ argKey:`count`, type:"number", value:"9" }).constructor).toBe(TypeError);
		});

		test(`the number kind is "a number"`, () => {
			expect(numericError({ argKey:`count`, type:"number", value:null }).message).toContain(`must be a number`);
		});

	});

	describe("type selection — bigint", () => {

		test(`bigints produce RangeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"bigint", value:9n }).constructor).toBe(RangeError);
		});

		test(`numbers (even integral ones) produce TypeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"bigint", value:9 }).constructor).toBe(TypeError);
		});

		test(`the bigint kind is "a bigint"`, () => {
			expect(numericError({ argKey:`count`, type:"bigint", value:null }).message).toContain(`must be a bigint`);
		});

		test(`bigint values interpolate without the n suffix in RangeError messages`, () => {
			const error = numericError({ argKey:`count`, min:1, type:"bigint", value:9n });
			expect(error.message).toBe(`The "count" argument must be a bigint greater than or equal to 1. Received 9`);
		});

		test(`bigint bounds are ignored — min/max must be numbers`, () => {
			const error = numericError({ argKey:`count`, min:1n as any, type:"bigint", value:9n });
			expect(error.message).toBe(`The "count" argument must be a bigint. Received 9`);
		});

	});

	describe("type selection — safeInteger", () => {

		test(`safe integers produce RangeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"safeInteger", value:9 }).constructor).toBe(RangeError);
		});

		test(`unsafe integers produce TypeErrors`, () => {
			const value = Number.MAX_SAFE_INTEGER + 1; // an integer, but not a safe one
			expect(numericError({ argKey:`count`, type:"safeInteger", value }).constructor).toBe(TypeError);
		});

		test(`non-integer numbers produce TypeErrors`, () => {
			expect(numericError({ argKey:`count`, type:"safeInteger", value:9.5 }).constructor).toBe(TypeError);
			expect(numericError({ argKey:`count`, type:"safeInteger", value:NaN }).constructor).toBe(TypeError);
		});

		test(`the safeInteger kind is "a safe integer"`, () => {
			expect(numericError({ argKey:`count`, type:"safeInteger", value:null }).message).toContain(`must be a safe integer`);
		});

	});

	describe("min/max bounds never change the error type", () => {

		test(`valid types get RangeErrors and invalid types TypeErrors, bounds or not`, () => {
			expect(numericError({ argKey:`count`, min:1, max:5, value:9 }).constructor).toBe(RangeError);
			expect(numericError({ argKey:`count`, min:1, max:5, value:null }).constructor).toBe(TypeError);
		});

	});

	describe("mustBe message", () => {

		test(`with both min and max the message describes an inclusive range`, () => {
			const error = numericError({ argKey:`count`, min:1, max:5, value:9 });
			expect(error.message).toBe(`The "count" argument must be a numeric between 1 and 5 (inclusive). Received 9`);
		});

		test(`with only max the message describes an upper bound`, () => {
			const error = numericError({ argKey:`count`, max:5, value:9 });
			expect(error.message).toBe(`The "count" argument must be a numeric less than or equal to 5. Received 9`);
		});

		test(`with only min the message describes a lower bound`, () => {
			const error = numericError({ argKey:`count`, min:1, value:9 });
			expect(error.message).toBe(`The "count" argument must be a numeric greater than or equal to 1. Received 9`);
		});

		test(`with neither bound the message is just the kind`, () => {
			const error = numericError({ argKey:`count`, value:9 });
			expect(error.message).toBe(`The "count" argument must be a numeric. Received 9`);
		});

		test(`TypeError messages describe the received type, not just the value`, () => {
			expect(numericError({ argKey:`count`, type:"integer", value:null }).message).toBe(`The "count" argument must be an integer. Received null`);
			expect(numericError({ argKey:`count`, type:"integer", value:undefined }).message).toBe(`The "count" argument must be an integer. Received undefined`);
			expect(numericError({ argKey:`count`, type:"integer", value:9.5 }).message).toBe(`The "count" argument must be an integer. Received type number (9.5)`);
			expect(numericError({ argKey:`count`, type:"integer", value:9n }).message).toBe(`The "count" argument must be an integer. Received type bigint (9)`);
			expect(numericError({ argKey:`count`, value:"9" }).message).toBe(`The "count" argument must be a numeric. Received type string ('9')`);
		});

		test(`RangeError messages interpolate the value raw, quoting strings`, () => {
			expect(numericError({ argKey:`count`, type:"number", value:NaN }).message).toBe(`The "count" argument must be a number. Received NaN`);
			expect(numericError({ argKey:`count`, type:"number", value:"9" as any }).message).toContain(`Received type string ('9')`);
		});

	});

	describe("stack", () => {

		test(`the RangeError path hides numericError and the inner rangeError frame`, () => {
			const error = numericError({ argKey:`count`, value:9 });
			expect(error.stack).not.toContain(`at numericError (`);
			expect(error.stack).not.toContain(`at rangeError (`);
		});

		test(`the TypeError path hides numericError and the inner typeError frame`, () => {
			const error = numericError({ argKey:`count`, value:null });
			expect(error.stack).not.toContain(`at numericError (`);
			expect(error.stack).not.toContain(`at typeError (`);
		});

		test(`hiddenFn extends the hidden range to the caller's frame`, () => {
			const outerFn = (type: NumericType) => numericError({ argKey:`count`, type, value:null }, outerFn);
			const error = outerFn("integer");
			expect(error.stack).not.toContain(`at numericError (`);
			expect(error.stack).not.toContain(`at typeError (`);
			expect(error.stack).not.toContain(`at outerFn (`);
		});

	});

});
