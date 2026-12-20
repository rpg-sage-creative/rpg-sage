import { describe, expect, test } from "vitest";
import type { SearchResults } from "../../build/sage-search/SearchResults.js";
import { sortSearchResults } from "../../build/sage-search/sortSearchResults.js";

// sortSearchResults only reads searchInfo.searchText and scores[].searchable.{name,matches},
// then reassigns .scores — a stub exercises the ordering without search-utils fixtures
type StubScore = { searchable: { name: string; matches: () => boolean } };
const score = (name: string, nameMatch = false): StubScore => ({ searchable: { name, matches: () => nameMatch } });
const stub = (searchText: string, scores: StubScore[]) => ({ searchInfo: { searchText }, scores }) as unknown as SearchResults;
const names = (results: SearchResults) => (results.scores as unknown as StubScore[]).map(s => s.searchable.name);

describe("sortSearchResults", () => {

	test("orders name matches first, then whole-word, then partial, then the rest", () => {
		const results = stub("fire", [
			score("Water"),
			score("Fireburst"),        // partial only (\bfire\b fails — no boundary before "b")
			score("Ring of Fire"),     // whole word
			score("Fireball", true),   // name match
		]);
		sortSearchResults(results);
		expect(names(results)).toEqual(["Fireball", "Ring of Fire", "Fireburst", "Water"]);
	});

	test("QUIRK: reassigns .scores to a new reordered array — the original array reference is left untouched", () => {
		const results = stub("fire", [score("Water"), score("Fireball", true)]);
		const before = results.scores;
		sortSearchResults(results);
		expect(results.scores).not.toBe(before); // a fresh concat array
		expect(names(results)).toEqual(["Fireball", "Water"]);
		expect((before as unknown as StubScore[]).map(s => s.searchable.name)).toEqual(["Water", "Fireball"]);
	});

	test("a whole-word match beats a partial one even when the partial appears first", () => {
		const results = stub("fire", [score("Fireburst"), score("Ring of Fire")]);
		sortSearchResults(results);
		expect(names(results)).toEqual(["Ring of Fire", "Fireburst"]);
	});

	test("when nothing matches, the order is left untouched", () => {
		const results = stub("fire", [score("Water"), score("Earth")]);
		sortSearchResults(results);
		expect(names(results)).toEqual(["Water", "Earth"]);
	});

	test("name matches keep their relative order among themselves", () => {
		const results = stub("fire", [score("Fireball", true), score("Flame", true)]);
		sortSearchResults(results);
		expect(names(results)).toEqual(["Fireball", "Flame"]);
	});

	test("the search text is matched case-insensitively as a whole word", () => {
		const results = stub("FIRE", [score("ring of fire"), score("water")]);
		sortSearchResults(results);
		expect(names(results)).toEqual(["ring of fire", "water"]);
	});

});