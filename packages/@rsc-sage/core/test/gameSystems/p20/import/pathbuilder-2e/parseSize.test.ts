import { describe, expect, test } from "vitest";
import { parseSize } from "../../../../../build/gameSystems/p20/import/pathbuilder-2e/parseSize.js";
import { SizeType } from "../../../../../build/gameSystems/p20/lib/types.js";

describe("parseSize", () => {

	test("a size letter resolves to its enum entry", () => {
		expect(parseSize("T")).toEqual({ size: SizeType.Tiny, sizeName: "Tiny" });
		expect(parseSize("S")).toEqual({ size: SizeType.Small, sizeName: "Small" });
		expect(parseSize("M")).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
		expect(parseSize("L")).toEqual({ size: SizeType.Large, sizeName: "Large" });
		expect(parseSize("H")).toEqual({ size: SizeType.Huge, sizeName: "Huge" });
	});

	test("matching is case-insensitive (first character uppercased)", () => {
		expect(parseSize("tiny")).toEqual({ size: SizeType.Tiny, sizeName: "Tiny" });
		expect(parseSize("LARGE")).toEqual({ size: SizeType.Large, sizeName: "Large" });
	});

	test("full size words resolve by their first letter", () => {
		expect(parseSize("Medium")).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
		expect(parseSize("Huge")).toEqual({ size: SizeType.Huge, sizeName: "Huge" });
	});

	test("nil and empty input default to Medium", () => {
		expect(parseSize(undefined)).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
		expect(parseSize(null)).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
		expect(parseSize("")).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
	});

	test("QUIRK: the Tiny enum value 0 hits the falsy guard and defaults to Medium", () => {
		expect(parseSize(0)).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
	});

	test("QUIRK: numeric inputs never match — String(3)[0] is '3', which matches no size letter, so Large (3) defaults to Medium", () => {
		expect(parseSize(3)).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
		expect(parseSize(1)).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
	});

	test("QUIRK: any word starting with a size letter matches it — 'Staff' parses as Small", () => {
		expect(parseSize("Staff")).toEqual({ size: SizeType.Small, sizeName: "Small" });
	});

	test("QUIRK: the doc claims numbers (enums) are compared, but only letters ever match", () => {
		// every numeric input falls through to the Medium default
		expect(parseSize(2)).toEqual({ size: SizeType.Medium, sizeName: "Medium" });
	});

	test("objects and arrays coerce to a string and take their first character", () => {
		expect(parseSize(["Large"])).toEqual({ size: SizeType.Large, sizeName: "Large" });
	});

});