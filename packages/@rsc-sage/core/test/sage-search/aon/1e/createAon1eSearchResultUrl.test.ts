import { describe, expect, test } from "vitest";
import { createAon1eSearchResultUrl } from "../../../../build/sage-search/aon/1e/createAon1eSearchResultUrl.js";

// createAon1eSearchResultUrl only reads link.url — the rest of Aon1eSearchResultsLink is irrelevant here
type LinkArg = Parameters<typeof createAon1eSearchResultUrl>[1];
const link = (url: string) => ({ url }) as unknown as LinkArg;

describe("createAon1eSearchResultUrl", () => {

	test("an absolute link already carrying the root is normalized to it once", () => {
		const url = "https://www.aonprd.com/MonsterDisplay.aspx?ItemName=Goblin";
		expect(createAon1eSearchResultUrl("PF1e", link(url))).toBe(url);
	});

	test("a relative link is prefixed with the root", () => {
		expect(createAon1eSearchResultUrl("PF1e", link("MonsterDisplay.aspx?ItemName=Goblin")))
			.toBe("https://www.aonprd.com/MonsterDisplay.aspx?ItemName=Goblin");
	});

	test("whitespace in the link is encoded as %20", () => {
		expect(createAon1eSearchResultUrl("PF1e", link("Monster Display.aspx")))
			.toBe("https://www.aonprd.com/Monster%20Display.aspx");
	});

	test("SF1e links resolve under the aonsrd root", () => {
		expect(createAon1eSearchResultUrl("SF1e", link("Starship.aspx")))
			.toBe("https://www.aonsrd.com/Starship.aspx");
	});

});