import { describe, expect, test } from "vitest";
import { trimWithPadding } from "../build/index.js";

describe("trimWithPadding", () => {

	describe("falsy input short-circuits to the nil shape", () => {

		test(`trimWithPadding(null) returns trimmed:null with empty pads`, () => {
			expect(trimWithPadding(null)).toEqual({ endPad:"", trimmed:null, startPad:"" });
		});

		test(`trimWithPadding(undefined) returns trimmed:undefined with empty pads`, () => {
			expect(trimWithPadding(undefined)).toEqual({ endPad:"", trimmed:undefined, startPad:"" });
		});

		test(`trimWithPadding("") returns trimmed:"" with empty pads`, () => {
			expect(trimWithPadding("")).toEqual({ endPad:"", trimmed:"", startPad:"" });
		});

	});

	describe("padding is captured around the trimmed value", () => {

		test(`trimWithPadding("hi") has no padding`, () => {
			expect(trimWithPadding("hi")).toEqual({ endPad:"", trimmed:"hi", startPad:"" });
		});

		test(`trimWithPadding("  hi  ") captures both pads`, () => {
			expect(trimWithPadding("  hi  ")).toEqual({ endPad:"  ", trimmed:"hi", startPad:"  " });
		});

		test(`start-only padding leaves endPad empty`, () => {
			expect(trimWithPadding("  hi")).toEqual({ endPad:"", trimmed:"hi", startPad:"  " });
		});

		test(`end-only padding leaves startPad empty`, () => {
			expect(trimWithPadding("hi  ")).toEqual({ endPad:"  ", trimmed:"hi", startPad:"" });
		});

		test(`mixed whitespace pads are captured verbatim`, () => {
			expect(trimWithPadding("\t hi\n")).toEqual({ endPad:"\n", trimmed:"hi", startPad:"\t " });
		});

		test(`QUIRK: whitespace-only input attributes all of it to startPad`, () => {
			expect(trimWithPadding("   ")).toEqual({ endPad:"", trimmed:"", startPad:"   " });
		});

	});

});
