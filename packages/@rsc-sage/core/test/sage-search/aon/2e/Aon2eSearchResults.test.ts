import { describe, expect, test } from "vitest";
import { GameSearchInfo } from "../../../../build/sage-search/GameSearchInfo.js";
import { Aon2eSearchResults } from "../../../../build/sage-search/aon/2e/Aon2eSearchResults.js";

// Aon2eSearchResults' constructor runs AonBase.searchRecursive over each Elasticsearch hit;
// with empty hits that path is never reached, so the structural surface is testable without _source fixtures.
// Non-empty result rendering (scoreToLineItem / toAonLink) needs real AonBase data — deferred.
type ResponseData = ConstructorParameters<typeof Aon2eSearchResults>[1];
const emptyResponse = (totalValue?: number) => ({ hits: { hits: [], total: { value: totalValue ?? 0 } } }) as unknown as ResponseData;

const mk = (gameSystem: "PF2e" | "SF2e", response: ResponseData) => new Aon2eSearchResults(new GameSearchInfo(gameSystem, "fire"), response);

describe("Aon2eSearchResults (empty-result surface)", () => {

	test("an empty hit list yields an empty result set", () => {
		const results = mk("PF2e", emptyResponse());
		expect(results.isEmpty).toBe(true);
		expect(results.count).toBe(0);
	});

	test("totalHits reports the Elasticsearch total even when nothing is loaded", () => {
		expect(mk("PF2e", emptyResponse(42)).totalHits).toBe(42);
	});

	test("totalHits falls back to the loaded score count when no total is given", () => {
		expect(mk("PF2e", emptyResponse(0)).totalHits).toBe(0);
	});

	test("the PF2e title names Pathfinder 2e and marks the empty result not-found", () => {
		expect(mk("PF2e", emptyResponse()).toMenuRenderableContent().toString())
			.toContain("<b>Pathfinder 2e Search Results for: `fire`</b> not found!");
	});

	test("the SF2e title names Starfinder 2e", () => {
		expect(mk("SF2e", emptyResponse()).toMenuRenderableContent().toString())
			.toContain("<b>Starfinder 2e Search Results for: `fire`</b>");
	});

	test("an empty result offers the direct AoN search link", () => {
		expect(mk("PF2e", emptyResponse()).toMenuRenderableContent().toString())
			.toContain("Search Archives of Nethys Directly");
	});

	test("QUIRK: prepSearchables is overridden to return empty sage/actionable lists — the old Sage-data lookup is commented out", () => {
		const results = mk("PF2e", emptyResponse());
		expect(results.sageSearchables).toEqual([]);
		expect(results.actionableSearchables).toEqual([]);
	});

	test("QUIRK: an index argument always throws — actionableSearchables is empty", () => {
		expect(() => mk("PF2e", emptyResponse()).toMenuRenderableContent(0)).toThrow(TypeError);
	});

});