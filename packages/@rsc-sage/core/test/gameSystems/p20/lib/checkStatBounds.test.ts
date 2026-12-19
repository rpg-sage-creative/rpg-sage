import { describe, expect, test } from "vitest";
import { checkStatBounds } from "../../../../build/gameSystems/p20/lib/checkStatBounds.js";

type CharParam = Parameters<typeof checkStatBounds>[0];
type PairParam = Parameters<typeof checkStatBounds>[1];

// the function only reads character.getKey("hitPoints")
const char = { getKey: (key: string) => key === "hitPoints" ? "hp" : key } as unknown as CharParam;
const pair = (key: string, value: string | null): PairParam => ({ key, value });

describe("checkStatBounds", () => {

	describe("hit points", () => {

		test("a positive hp value is left alone (undefined signals 'use the original')", () => {
			expect(checkStatBounds(char, pair("hp", "3"))).toBeUndefined();
		});

		test("a negative hp value is clamped to 0", () => {
			expect(checkStatBounds(char, pair("hp", "-5"))).toBe("0");
		});

		test("the hp key is matched case-insensitively", () => {
			expect(checkStatBounds(char, pair("HP", "-5"))).toBe("0");
		});

		test("pipes are preserved when clamping", () => {
			expect(checkStatBounds(char, pair("hp", "||-2||"))).toBe("||0||");
		});

		test("QUIRK: a non-numeric hp value is treated as zero-or-less and clamped to 0", () => {
			expect(checkStatBounds(char, pair("hp", "abc"))).toBe("0");
		});

		test("the max-hp check is not implemented — any positive value passes through", () => {
			expect(checkStatBounds(char, pair("hp", "9999"))).toBeUndefined();
		});

	});

	describe("temporary hit points", () => {

		test("hp.tmp at zero is cleared to an empty string", () => {
			expect(checkStatBounds(char, pair("hp.tmp", "0"))).toBe("");
		});

		test("all four temp-key spellings are recognized", () => {
			// the stub's getKey maps hitPoints -> hp, so the tmp variants derive from "hp"
			for (const key of ["tmphp", "temphp", "hp.tmp", "hp.temp"]) {
				expect(checkStatBounds(char, pair(key, "-1"))).toBe("");
			}
		});

		test("a positive temp hp value is left alone", () => {
			expect(checkStatBounds(char, pair("hp.tmp", "5"))).toBeUndefined();
		});

		test("QUIRK: a non-numeric temp value is treated as zero-or-less and cleared", () => {
			expect(checkStatBounds(char, pair("hp.tmp", "abc"))).toBe("");
		});

	});

	describe("valued conditions", () => {

		test("a valued condition at zero is cleared to an empty string", () => {
			expect(checkStatBounds(char, pair("frightened", "0"))).toBe("");
		});

		test("a negative valued condition is cleared", () => {
			expect(checkStatBounds(char, pair("frightened", "-1"))).toBe("");
		});

		test("a positive valued condition is left alone", () => {
			expect(checkStatBounds(char, pair("frightened", "2"))).toBeUndefined();
		});

		test("the misspelling 'stupified' is treated as a valued condition", () => {
			expect(checkStatBounds(char, pair("stupified", "0"))).toBe("");
		});

	});

	describe("toggled conditions", () => {

		test("a toggled condition is normalized to 1 when on", () => {
			expect(checkStatBounds(char, pair("blinded", "1"))).toBe("1");
		});

		test("a toggled condition at zero is cleared", () => {
			expect(checkStatBounds(char, pair("blinded", "0"))).toBe("");
		});

		test("QUIRK: any positive value normalizes to 1, not the original number", () => {
			expect(checkStatBounds(char, pair("blinded", "7"))).toBe("1");
		});

		test("a non-numeric toggled value is cleared", () => {
			expect(checkStatBounds(char, pair("blinded", "abc"))).toBe("");
		});

	});

	describe("unruled keys", () => {

		test("keys with no bound rule return undefined", () => {
			expect(checkStatBounds(char, pair("ac", "5"))).toBeUndefined();
			expect(checkStatBounds(char, pair("classDC", "-3"))).toBeUndefined();
		});

		test("an empty key returns undefined", () => {
			expect(checkStatBounds(char, pair("", "5"))).toBeUndefined();
		});

	});

	describe("pipeInfo passthrough", () => {

		const pipeInfo = (hasPipes: boolean, unpiped: string) => ({ hasPipes, unpiped, startPad: "", endPad: "", value: unpiped });

		test("a supplied pipeInfo skips re-unpiping the value", () => {
			expect(checkStatBounds(char, pair("hp", "ignored"), pipeInfo(true, "-2"))).toBe("||0||");
		});

		test("pipeInfo without pipes clamps to a bare 0", () => {
			expect(checkStatBounds(char, pair("hp", "ignored"), pipeInfo(false, "-2"))).toBe("0");
		});

		test("a positive unpiped value in pipeInfo is left alone", () => {
			expect(checkStatBounds(char, pair("hp", "ignored"), pipeInfo(false, "5"))).toBeUndefined();
		});

	});

});