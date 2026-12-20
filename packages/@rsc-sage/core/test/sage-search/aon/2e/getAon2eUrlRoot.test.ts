import { describe, expect, test } from "vitest";
import { getAon2eUrlRoot } from "../../../../build/sage-search/aon/2e/getAon2eUrlRoot.js";

describe("getAon2eUrlRoot", () => {

	test("PF2e resolves to the 2e.aonprd root", () => {
		expect(getAon2eUrlRoot("PF2e")).toBe("https://2e.aonprd.com/");
	});

	test("SF2e resolves to the 2e.aonsrd root", () => {
		expect(getAon2eUrlRoot("SF2e")).toBe("https://2e.aonsrd.com/");
	});

	test("QUIRK: any non-PF2e code falls through to the aonsrd root", () => {
		expect(getAon2eUrlRoot("bogus" as "PF2e")).toBe("https://2e.aonsrd.com/");
	});

});