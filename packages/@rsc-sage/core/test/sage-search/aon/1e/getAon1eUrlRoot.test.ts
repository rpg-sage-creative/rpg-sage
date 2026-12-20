import { describe, expect, test } from "vitest";
import { getAon1eUrlRoot } from "../../../../build/sage-search/aon/1e/getAon1eUrlRoot.js";

describe("getAon1eUrlRoot", () => {

	test("PF1e resolves to the aonprd root", () => {
		expect(getAon1eUrlRoot("PF1e")).toBe("https://www.aonprd.com/");
	});

	test("SF1e resolves to the aonsrd root", () => {
		expect(getAon1eUrlRoot("SF1e")).toBe("https://www.aonsrd.com/");
	});

	test("QUIRK: any non-PF1e code falls through to the aonsrd root", () => {
		expect(getAon1eUrlRoot("bogus" as "PF1e")).toBe("https://www.aonsrd.com/");
	});

});