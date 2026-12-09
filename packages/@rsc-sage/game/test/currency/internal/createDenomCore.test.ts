import { describe, expect, test } from "vitest";
import { createDenomCore } from "../../../build/currency/internal/createDenomCore.js";

describe("createDenomCore", () => {

	test("builds a core with every denomination zeroed", () => {
		expect(createDenomCore([ "cp","gp" ])).toEqual({ cp:0, gp:0 });
	});

	test("an empty key list yields an empty core", () => {
		expect(createDenomCore([])).toEqual({});
	});

	test("preserves the declared key order", () => {
		expect(Object.keys(createDenomCore([ "gp","cp","sp" ]))).toEqual([ "gp","cp","sp" ]);
	});

});
