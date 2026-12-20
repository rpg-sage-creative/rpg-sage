import { describe, expect, test } from "vitest";
import { createAon1eSearchUrl } from "../../../../build/sage-search/aon/1e/createAon1eSearchUrl.js";

describe("createAon1eSearchUrl", () => {

	test("builds the Search.aspx query URL under the PF1e root", () => {
		expect(createAon1eSearchUrl("PF1e", "goblin")).toBe("https://www.aonprd.com/Search.aspx?Query=goblin");
	});

	test("whitespace is encoded as %20", () => {
		expect(createAon1eSearchUrl("PF1e", "fire ball")).toBe("https://www.aonprd.com/Search.aspx?Query=fire%20ball");
	});

	test("SF1e uses the aonsrd root", () => {
		expect(createAon1eSearchUrl("SF1e", "starship")).toBe("https://www.aonsrd.com/Search.aspx?Query=starship");
	});

});