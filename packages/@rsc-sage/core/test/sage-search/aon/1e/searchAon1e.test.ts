import { describe, expect, test } from "vitest";
import { searchAon1e } from "../../../../build/sage-search/aon/1e/searchAon1e.js";
import type { ParsedSearchInfo } from "../../../../build/sage-search/common.js";

const parsed = (searchText: string): ParsedSearchInfo => ({ searchText, searchTerms: [], plusTypes: [], minusTypes: [], plusRarities: [], minusRarities: [] });

describe("searchAon1e", () => {

	test("QUIRK: PF1e is stubbed to an empty result set with NO network call — the link fetch is skipped entirely for PF1e", async () => {
		const results = await searchAon1e("PF1e", parsed("fire"), false);
		expect(results.isEmpty).toBe(true);
		expect(results.count).toBe(0);
	});

	test("the PF1e stub still builds a usable GameSearchInfo-backed result", async () => {
		const results = await searchAon1e("PF1e", parsed("goblin"), true);
		expect(results.searchInfo.gameSystem).toBe("PF1e");
		expect(results.term).toBe("goblin");
	});

	// SF1e fetches from AoN over the network — integration-only, not asserted here.

});