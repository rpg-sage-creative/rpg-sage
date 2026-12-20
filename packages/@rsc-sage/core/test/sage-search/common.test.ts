import { describe, expect, test } from "vitest";
import { GameSystemType } from "@rsc-sage/data";
import { getSearchEngine, parseSearchInfo } from "../../build/sage-search/common.js";

describe("sage-search common", () => {

	describe("parseSearchInfo", () => {

		test("splits + and - terms out and joins the rest into searchText", () => {
			const parsed = parseSearchInfo(["+fire", "-water", "sword"]);
			expect(parsed.plusTypes).toEqual(["fire"]);
			expect(parsed.minusTypes).toEqual(["water"]);
			expect(parsed.searchText).toBe("sword");
		});

		test("QUIRK: the input searchTerms array is mutated in place — + and - terms are removed from it", () => {
			const terms = ["+fire", "-water", "sword"];
			parseSearchInfo(terms);
			expect(terms).toEqual(["sword"]);
		});

		test("rarities are pulled out of the plus/minus types by exact (case-insensitive) match", () => {
			const parsed = parseSearchInfo(["+common", "+uncommon", "blade"], ["Common", "Uncommon"]);
			expect(parsed.plusRarities).toEqual(["common", "uncommon"]);
			expect(parsed.plusTypes).toEqual([]);
		});

		test("a rarity also matches on its first character", () => {
			const parsed = parseSearchInfo(["+c"], ["common", "uncommon"]);
			expect(parsed.plusRarities).toEqual(["c"]);
		});

		test("minus rarities are extracted separately", () => {
			const parsed = parseSearchInfo(["-rare"], ["rare"]);
			expect(parsed.minusRarities).toEqual(["rare"]);
			expect(parsed.minusTypes).toEqual([]);
		});

		test("with no rarities supplied, nothing is extracted as a rarity", () => {
			const parsed = parseSearchInfo(["+fire"]);
			expect(parsed.plusRarities).toEqual([]);
			expect(parsed.plusTypes).toEqual(["fire"]);
		});

	});

	describe("getSearchEngine", () => {

		test("every AoN-supported system maps to Archives of Nethys", () => {
			for (const sys of [GameSystemType.PF1e, GameSystemType.PF2e, GameSystemType.SF1e, GameSystemType.SF2e]) {
				expect(getSearchEngine(sys)?.name).toBe("Archives of Nethys");
			}
		});

		test("each system gets a distinct search function", () => {
			const fns = [GameSystemType.PF1e, GameSystemType.PF2e, GameSystemType.SF1e, GameSystemType.SF2e]
				.map(sys => getSearchEngine(sys)?.search);
			expect(new Set(fns).size).toBe(4);
		});

		test("an unsupported system yields null", () => {
			expect(getSearchEngine(99 as GameSystemType)).toBeNull();
		});

	});

});