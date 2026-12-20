import { describe, expect, test } from "vitest";
import { SearchScore } from "@rsc-utils/search-utils";
import { GameSearchInfo } from "../../../../build/sage-search/GameSearchInfo.js";
import { Aon1eSearchBase } from "../../../../build/sage-search/aon/1e/Aon1eSearchBase.js";
import { Aon1eSearchResults } from "../../../../build/sage-search/aon/1e/Aon1eSearchResults.js";

const link = (over: Record<string, unknown> = {}) => ({
	cat: "Magic Items - Wondrous Items", label: "Bead of Force",
	url: "https://www.aonprd.com/MagicItemsDisplay.aspx?ItemName=Bead",
	partial: false, exact: false, objectType: "Aon1eSearchResultsLink" as const, ...over,
});

const mk = (gameSystem: "PF1e" | "SF1e", links: ReturnType<typeof link>[]) => {
	const results = new Aon1eSearchResults(new GameSearchInfo(gameSystem, "fire"));
	links.forEach(l => results.add(new SearchScore(new Aon1eSearchBase(gameSystem, l))));
	return results;
};

describe("Aon1eSearchResults", () => {

	test("QUIRK: theOne and theMatch are hard-coded to undefined — even a single result never collapses (#37)", () => {
		const single = mk("PF1e", [link()]);
		expect(single.theOne).toBeUndefined();
		expect(single.theMatch).toBeUndefined();
	});

	test("getMenuLength caps at 10 — one fewer than the base SearchResults' 11", () => {
		expect(mk("PF1e", [link(), link({ label: "B", url: "https://x.com/2" })]).getMenuLength()).toBe(2);
		expect(mk("PF1e", Array.from({ length: 13 }, (_, i) => link({ label: `L${i}`, url: `https://x.com/${i}` }))).getMenuLength()).toBe(10);
	});

	test("the PF1e title names Pathfinder 1e", () => {
		expect(mk("PF1e", [link()]).toMenuRenderableContent().toString()).toContain("<b>Pathfinder 1e Search Results for: `fire`</b>");
	});

	test("the SF1e title names Starfinder 1e", () => {
		expect(mk("SF1e", [link()]).toMenuRenderableContent().toString()).toContain("<b>Starfinder 1e Search Results for: `fire`</b>");
	});

	test("an empty PF1e result adds the slow-search NOTE and a direct link", () => {
		const out = mk("PF1e", []).toMenuRenderableContent().toString();
		expect(out).toContain("not found!");
		expect(out).toContain("> NOTE: AoN Searches for Pathfinder 1e have been too slow");
		expect(out).toContain("Search Archives of Nethys Directly");
	});

	test("an empty SF1e result omits the PF1e-only NOTE", () => {
		const out = mk("SF1e", []).toMenuRenderableContent().toString();
		expect(out).not.toContain("> NOTE:");
		expect(out).toContain("Search Archives of Nethys Directly");
	});

	test("a non-empty result renders 'First N Matches' plus one toSearchResult line per score", () => {
		const out = mk("PF1e", [link(), link({ label: "Other", url: "https://x.com/2" })]).toMenuRenderableContent().toString();
		expect(out).toContain("<b>First 2 Matches</b> (of 2)");
		expect(out).toContain("[aon] Bead of Force - Wondrous Items");
		expect(out).toContain("View Results on Archives of Nethys");
	});

	test("QUIRK: an index argument always throws — actionableSearchables is never populated", () => {
		expect(() => mk("PF1e", [link()]).toMenuRenderableContent(0)).toThrow(TypeError);
	});

});