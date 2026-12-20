import { describe, expect, test } from "vitest";
import { SearchInfo, SearchScore } from "@rsc-utils/search-utils";
import { UNICODE_A_TO_Z, UNICODE_ZERO_TO_TEN, SearchResults } from "../../build/sage-search/SearchResults.js";

// stub searchables — only the fields SearchResults, theMatch, and menu rendering actually read
type StubOpts = { match?: boolean; category?: string; result?: string };
const mkSearchable = (name: string, opts: StubOpts = {}) => ({
	name,
	searchResultCategory: opts.category ?? "",
	toSearchResult: () => opts.result ?? name,
	toRenderableContent: () => ({ marker: name }),
	matches: () => opts.match ?? false,
});

type ScoreOpts = { objectType?: string; hits?: number; compScore?: number };
const mkResults = (searchText: string, searchables: ReturnType<typeof mkSearchable>[], opts: ScoreOpts = {}) => {
	const results = new SearchResults(new SearchInfo(searchText, ""), opts.objectType);
	const scores = searchables.map(s => {
		const score = new SearchScore(s as never, opts.compScore);
		if (opts.hits) { score.add({ term: searchText, plus: false, minus: false }, opts.hits); }
		return score;
	});
	results.add(...(scores as never[]));
	return results;
};

const html = (results: SearchResults) => results.toMenuRenderableContent().toString();

describe("SearchResults unicode constants", () => {

	test("UNICODE_ZERO_TO_TEN covers digits 0-9 plus the keycap ten", () => {
		expect(UNICODE_ZERO_TO_TEN).toHaveLength(11);
		expect(UNICODE_ZERO_TO_TEN[0]).toBe("0⃣");
		expect(UNICODE_ZERO_TO_TEN[9]).toBe("9⃣");
		expect(UNICODE_ZERO_TO_TEN[10]).toBe("🔟");
	});

	test("UNICODE_A_TO_Z covers the 26 regional-indicator letters", () => {
		expect(UNICODE_A_TO_Z).toHaveLength(26);
		expect(UNICODE_A_TO_Z[0]).toBe("🇦");
		expect(UNICODE_A_TO_Z[25]).toBe("🇿");
	});

	test("the menu emoji arrays are distinct", () => {
		expect(UNICODE_ZERO_TO_TEN).not.toEqual(UNICODE_A_TO_Z);
	});

});

describe("SearchResults", () => {

	describe("basics", () => {

		test("term reflects the search text", () => {
			expect(mkResults("fire", []).term).toBe("fire");
		});

		test("count and isEmpty track the scores", () => {
			const empty = mkResults("fire", []);
			expect(empty.count).toBe(0);
			expect(empty.isEmpty).toBe(true);
			const single = mkResults("fire", [mkSearchable("Fireball")]);
			expect(single.count).toBe(1);
			expect(single.isEmpty).toBe(false);
		});

		test("theOne is the single searchable, or undefined when there are several", () => {
			expect(mkResults("fire", [mkSearchable("Fireball")]).theOne?.name).toBe("Fireball");
			expect(mkResults("fire", [mkSearchable("A"), mkSearchable("B")]).theOne).toBeUndefined();
		});

	});

	describe("theMatch", () => {

		test("QUIRK: returns a match only when EXACTLY one searchable matches — zero or several yield undefined", () => {
			expect(mkResults("fire", [mkSearchable("Fireball", { match: true })]).theMatch?.name).toBe("Fireball");
			expect(mkResults("fire", [mkSearchable("A"), mkSearchable("B")]).theMatch).toBeUndefined();
			expect(mkResults("fire", [mkSearchable("A", { match: true }), mkSearchable("B", { match: true })]).theMatch).toBeUndefined();
		});

	});

	describe("searchable accessors", () => {

		test("QUIRK: the base prepSearchables leaves actionableSearchables empty and sageSearchables equal to searchables", () => {
			const results = mkResults("fire", [mkSearchable("Fireball"), mkSearchable("Water")]);
			expect(results.actionableSearchables).toEqual([]);
			expect(results.sageSearchables.map(s => s?.name)).toEqual(["Fireball", "Water"]);
		});

		test("getMenuLength caps at the 11 menu emoji", () => {
			expect(mkResults("fire", [mkSearchable("A"), mkSearchable("B")]).getMenuLength()).toBe(2);
			expect(mkResults("fire", Array.from({ length: 15 }, (_, i) => mkSearchable(`S${i}`))).getMenuLength()).toBe(11);
		});

		test("QUIRK: getMenuUnicodeArray is always empty for the base class — it slices by actionableSearchables, which is []", () => {
			expect(mkResults("fire", [mkSearchable("A"), mkSearchable("B")]).getMenuUnicodeArray()).toEqual([]);
		});

	});

	describe("toMenuRenderableContent", () => {

		test("an empty result renders the not-found title and apology", () => {
			const out = html(mkResults("fire", []));
			expect(out).toContain("not found!");
			expect(out).toContain("Sorry, your search returned no results!");
		});

		test("a single result delegates to the searchable's own renderable content", () => {
			const results = mkResults("fire", [mkSearchable("Fireball")]);
			expect((results.toMenuRenderableContent() as unknown as { marker: string }).marker).toBe("Fireball");
		});

		test("multiple results render a Top Matches header and one line item per score", () => {
			const out = html(mkResults("fire", [mkSearchable("Fireball"), mkSearchable("Water")]));
			expect(out).toContain("<b>Top Matches</b> (of 2)");
			expect(out).toContain("[spacer] <b>(0)</b> Fireball");
			expect(out).toContain("[spacer] <b>(0)</b> Water");
		});

		test("a score with hits shows its hit count", () => {
			const out = html(mkResults("fire", [mkSearchable("Fireball"), mkSearchable("Water")], { hits: 2 }));
			expect(out).toContain("[spacer] <b>(2)</b> Fireball");
		});

		test("a compScore switches to the 'Did you mean' header and drops hit counts", () => {
			const out = html(mkResults("fire", [mkSearchable("A"), mkSearchable("B")], { compScore: 5 }));
			expect(out).toContain("not found!");
			expect(out).toContain("<i>Did you mean ...</i>");
			expect(out).toContain("[spacer] A");
			expect(out).not.toContain("<b>(0)</b>");
		});

		test("QUIRK: an index argument always throws for the base class — actionableSearchables is empty, so [index] is undefined", () => {
			const results = mkResults("fire", [mkSearchable("A"), mkSearchable("B")]);
			expect(() => results.toMenuRenderableContent(0)).toThrow(TypeError);
		});

	});

	describe("createRenderable title", () => {

		test("the objectType prefixes and the keyTerm suffixes the search label", () => {
			const results = mkResults("fire", [mkSearchable("A"), mkSearchable("B")], { objectType: "Spell" });
			results.searchInfo.keyTerm = "fire";
			expect(html(results)).toContain("<b>Spell Search Results for: `fire \\fire`</b>");
		});

		test("without an objectType or keyTerm the label is bare", () => {
			expect(html(mkResults("fire", [mkSearchable("A"), mkSearchable("B")]))).toContain("<b>Search Results for: `fire`</b>");
		});

	});

});