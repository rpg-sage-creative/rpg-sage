import { describe, expect, test } from "vitest";
import { sumDiceParts } from "../../build/dice/sumDiceParts.js";

const part = (sign:string, total:number) => ({ sign, total } as any);

describe("sumDiceParts", () => {

	test("adds additive parts together", () => {
		expect(sumDiceParts([ part("+", 2), part("+", 3) ])).toBe(5);
	});

	test("multiplies adjacent multiplicative parts before summing", () => {
		expect(sumDiceParts([ part("+", 2), part("*", 3) ])).toBe(6); // 2 * 3
	});

	test("multiplication binds tighter than a following addition", () => {
		expect(sumDiceParts([ part("+", 2), part("*", 3), part("+", 4) ])).toBe(10); // (2*3) + 4
	});

	test("division binds tighter than a following addition", () => {
		expect(sumDiceParts([ part("+", 6), part("/", 2), part("+", 1) ])).toBe(4); // (6/2) + 1
	});

	test("an empty list sums to zero", () => {
		expect(sumDiceParts([])).toBe(0);
	});

	test("a single part yields its own total", () => {
		expect(sumDiceParts([ part("+", 7) ])).toBe(7);
	});

	test("QUIRK: a leading multiply folds into the initial zero, contributing nothing", () => {
		expect(sumDiceParts([ part("*", 3), part("+", 2) ])).toBe(2); // (0*3)=0, then +2
	});

	test("a grouping preceding a multiply is summed first, then the product joins the addends", () => {
		expect(sumDiceParts([
			[
				part("+", 5),
				part("+", 2),
			],
			part("*", 4),
			part("-", -3),
			part("-", -5),
			part("/", 2),
		])).toBe(22.5); // (5+2)*4 + (-3) + (-5)/2 = 28 - 3 - 2.5
	});

	test("a grouping between addends is summed first, then divided by the following part", () => {
		expect(sumDiceParts([
			part("+", 5),
			part("+", 2),
			part("*", 4),
			[
				part("-", -3),
				part("-", -5),
			],
			part("/", 2),
		])).toBe(9); // 5 + (2*4) + ((-3)+(-5))/2 = 5 + 8 - 4
	});

	test("nested groupings resolve inside-out before the outer math applies", () => {
		expect(sumDiceParts([
			part("+", 5),
			[
				[
					part("+", 1),
					part("+", 2),
				],
				part("*", 4),
				[
					part("-", -3),
					part("-", -5),
				],
			],
			part("/", 2),
		])).toBe(7); // 5 + (((1+2)*4) + ((-3)+(-5)))/2 = 5 + (12-8)/2
	});

	test("an empty grouping sums to zero and contributes nothing", () => {
		expect(sumDiceParts([ [], part("+", 7) ])).toBe(7); // [] = 0, then +7
	});

	test("sibling groupings each sum independently before joining the addends", () => {
		expect(sumDiceParts([ [part("+", 1), part("+", 2)], [part("+", 3), part("+", 4)] ])).toBe(10); // (1+2) + (3+4)
	});

	test("a grouping between multiplied runs becomes its own addend", () => {
		expect(sumDiceParts([ part("+", 2), part("*", 3), [part("+", 1), part("+", 1)], part("+", 5) ])).toBe(13); // (2*3) + (1+1) + 5
	});

	test("deeply nested groupings resolve inside-out", () => {
		expect(sumDiceParts([ [ [part("+", 1), part("+", 2)], part("*", 3) ], part("+", 4) ])).toBe(13); // ((1+2)*3) + 4
	});

	test("QUIRK: a leading multiply inside a grouping still folds into the initial zero", () => {
		expect(sumDiceParts([ [part("*", 3), part("+", 2)], part("+", 1) ])).toBe(3); // group = (0*3)+2 = 2, then +1
	});

	test("a grouping following a divided run joins as its own addend", () => {
		expect(sumDiceParts([ part("+", 6), part("/", 2), [part("+", 1), part("+", 1)] ])).toBe(5); // (6/2) + (1+1)
	});

});
