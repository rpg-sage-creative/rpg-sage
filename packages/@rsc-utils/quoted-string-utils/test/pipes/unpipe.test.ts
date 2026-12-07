import { describe, expect, test } from "vitest";
import { unpipe } from "../../build/index.js";

describe("unpipe", () => {

	test("removes a single pipe pair and flags the original as piped", () => {
		expect(unpipe("||hi||")).toEqual({ value:"||hi||", hasPipes:true, unpiped:"hi", startPad:"", endPad:"" });
	});

	test("preserves surrounding padding in the result", () => {
		const results = unpipe("  ||hi||  ");
		expect(results.startPad).toBe("  ");
		expect(results.endPad).toBe("  ");
		expect(results.unpiped).toBe("hi");
	});

	test("leading-only padding leaves endPad empty", () => {
		expect(unpipe("  ||hi||")).toEqual({ value:"  ||hi||", hasPipes:true, unpiped:"hi", startPad:"  ", endPad:"" });
	});

	test("leaves plain content untouched with hasPipes false", () => {
		expect(unpipe("plain")).toEqual({ value:"plain", hasPipes:false, unpiped:"plain", startPad:"", endPad:"" });
	});

	test("null is returned verbatim across all fields", () => {
		expect(unpipe(null)).toEqual({ value:null, hasPipes:false, unpiped:null, startPad:"", endPad:"" });
	});

	test("undefined is returned verbatim across all fields", () => {
		expect(unpipe(undefined)).toEqual({ value:undefined, hasPipes:false, unpiped:undefined, startPad:"", endPad:"" });
	});

	test("empty string short-circuits to the nil shape", () => {
		expect(unpipe("")).toEqual({ value:"", hasPipes:false, unpiped:"", startPad:"", endPad:"" });
	});

	test("removes every pipe pair in one string", () => {
		expect(unpipe("||a|| and ||b||")).toEqual({ value:"||a|| and ||b||", hasPipes:true, unpiped:"a and b", startPad:"", endPad:"" });
	});

	test("strips nested pipes through repeated passes", () => {
		expect(unpipe("||a ||b|| c||")).toEqual({ value:"||a ||b|| c||", hasPipes:true, unpiped:"a b c", startPad:"", endPad:"" });
	});

	test("QUIRK: empty pipes have no content to match, so hasPipes stays false", () => {
		expect(unpipe("||||")).toEqual({ value:"||||", hasPipes:false, unpiped:"||||", startPad:"", endPad:"" });
	});

	test("QUIRK: fully escaped pipes are never treated as pipes", () => {
		const value = "\\|\\|hi\\|\\|";
		expect(unpipe(value)).toEqual({ value, hasPipes:false, unpiped:value, startPad:"", endPad:"" });
	});

	test("QUIRK: an escaped closing pair voids the whole pipe match", () => {
		const value = "||hi\\|\\|";
		expect(unpipe(value)).toEqual({ value, hasPipes:false, unpiped:value, startPad:"", endPad:"" });
	});

	test("QUIRK: a five-pipe wrapper leaves one pipe on each side", () => {
		expect(unpipe("|||||hi|||||").unpiped).toBe("|hi|");
	});

});
