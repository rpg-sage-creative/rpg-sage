import { describe, expect, test } from "vitest";
import { matchBasicDice, matchesBasicDice } from "../../build/dice/matchBasicDice.js";

describe("matchBasicDice", () => {

	test("extracts a single bracketed basic dice expression", () => {
		expect(matchBasicDice("[1d20]")).toEqual([ "[1d20]" ]);
	});

	test("extracts every basic dice expression from a sentence", () => {
		expect(matchBasicDice("roll [1d20]+3 and [2d6]")).toEqual([ "[1d20]", "[2d6]" ]);
	});

	test("DESIGN: a bare dN (no count) matches via the word break", () => {
		expect(matchBasicDice("[d20]")).toEqual([ "[d20]" ]);
	});

	test("text without brackets yields no matches", () => {
		expect(matchBasicDice("no dice")).toEqual([]);
	});

	test("QUIRK: 'add20' is not matched despite containing d20", () => {
		expect(matchBasicDice("add20")).toEqual([]);
	});

	test("nil yields an empty array", () => {
		expect(matchBasicDice(undefined)).toEqual([]);
	});

});

describe("matchesBasicDice", () => {

	test("a bracketed basic dice string qualifies", () => {
		expect(matchesBasicDice("[1d20]")).toBe(true);
	});

	test("plain text does not qualify", () => {
		expect(matchesBasicDice("plain")).toBe(false);
	});

	test("nil does not qualify", () => {
		expect(matchesBasicDice(undefined)).toBe(false);
	});

});
