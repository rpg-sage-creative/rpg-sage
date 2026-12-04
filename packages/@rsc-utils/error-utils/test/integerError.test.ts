import { describe, expect, test } from "vitest";
import { integerError } from "../build/index.js";

describe("integerError", () => {

	describe("error type selection", () => {

		test(`an integer value produces a RangeError`, () => {
			expect(integerError({ argKey:`count`, value:9 }).constructor).toBe(RangeError);
		});

		test(`null and undefined values produce TypeErrors`, () => {
			expect(integerError({ argKey:`count`, value:null }).constructor).toBe(TypeError);
			expect(integerError({ argKey:`count`, value:undefined }).constructor).toBe(TypeError);
		});

		test(`a bigint value produces a TypeError (Number.isInteger is false)`, () => {
			expect(integerError({ argKey:`count`, value:9n }).constructor).toBe(TypeError);
			expect(integerError({ argKey:`count`, min:1, max:5, value:9n }).constructor).toBe(TypeError);
		});

		test(`a numeric string produces a TypeError`, () => {
			expect(integerError({ argKey:`count`, value:"9" }).constructor).toBe(TypeError);
			expect(integerError({ argKey:`count`, min:1, max:5, value:"9" }).constructor).toBe(TypeError);
		});

		test(`non-integer numbers produce TypeErrors, not RangeErrors`, () => {
			expect(integerError({ argKey:`count`, value:9.5 }).constructor).toBe(TypeError);
			expect(integerError({ argKey:`count`, value:NaN }).constructor).toBe(TypeError);
		});

		test(`min/max bounds do not change TypeError selection for null`, () => {
			expect(integerError({ argKey:`count`, min:1, max:5, value:null }).constructor).toBe(TypeError);
		});

	});

	describe("integer check", () => {

		test(`unsafe integers pass the integer check and only fail on bounds`, () => {
			const value = Number.MAX_SAFE_INTEGER + 1; // an integer, but not a safe one
			expect(integerError({ argKey:`count`, value }).constructor).toBe(RangeError);
		});

		test(`safe integers pass the check`, () => {
			expect(integerError({ argKey:`count`, value:9 }).constructor).toBe(RangeError);
		});

	});

	describe("mustBe message", () => {

		test(`with both min and max the message describes an inclusive range`, () => {
			const error = integerError({ argKey:`count`, min:1, max:5, value:9 });
			expect(error.message).toBe(`The "count" argument must be an integer between 1 and 5 (inclusive). Received 9`);
		});

		test(`with only max the message describes an upper bound`, () => {
			const error = integerError({ argKey:`count`, max:5, value:9 });
			expect(error.message).toBe(`The "count" argument must be an integer less than or equal to 5. Received 9`);
		});

		test(`with only min the message describes a lower bound`, () => {
			const error = integerError({ argKey:`count`, min:1, value:9 });
			expect(error.message).toBe(`The "count" argument must be an integer greater than or equal to 1. Received 9`);
		});

		test(`with neither bound the message is just "an integer"`, () => {
			const error = integerError({ argKey:`count`, value:9 });
			expect(error.message).toBe(`The "count" argument must be an integer. Received 9`);
		});

		test(`the message never mentions "safe" — that wording belongs to safeIntegerError`, () => {
			expect(integerError({ argKey:`count`, value:9 }).message).not.toContain(`safe`);
		});

		test(`TypeError messages describe the received type, not just the value`, () => {
			const error = integerError({ argKey:`count`, min:1, max:5, value:null });
			expect(error.message).toBe(`The "count" argument must be an integer between 1 and 5 (inclusive). Received null`);
		});

	});

	describe("stack", () => {

		test(`one capture in the inner factory hides integerError, numericError, and rangeError`, () => {
			const error = integerError({ argKey:`count`, value:9 });
			expect(error.stack).not.toContain(`at integerError (`);
			expect(error.stack).not.toContain(`at numericError (`);
			expect(error.stack).not.toContain(`at rangeError (`);
		});

		test(`the TypeError path hides typeError as well`, () => {
			const error = integerError({ argKey:`count`, value:9.5 });
			expect(error.stack).not.toContain(`at integerError (`);
			expect(error.stack).not.toContain(`at numericError (`);
			expect(error.stack).not.toContain(`at typeError (`);
		});

	});

});
