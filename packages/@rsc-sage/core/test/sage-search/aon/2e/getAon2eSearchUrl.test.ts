import { describe, expect, test } from "vitest";
import { getAon2eSearchUrl } from "../../../../build/sage-search/aon/2e/getAon2eSearchUrl.js";

describe("getAon2eSearchUrl", () => {

	test("PF2e searches the aon elasticsearch index", () => {
		expect(getAon2eSearchUrl("PF2e")).toBe("https://elasticsearch.aonprd.com/aon/_search");
	});

	test("SF2e searches the aonsf elasticsearch index", () => {
		expect(getAon2eSearchUrl("SF2e")).toBe("https://elasticsearch.aonprd.com/aonsf/_search");
	});

	test("QUIRK: any non-PF2e code falls through to the aonsf index", () => {
		expect(getAon2eSearchUrl("bogus" as "PF2e")).toBe("https://elasticsearch.aonprd.com/aonsf/_search");
	});

});