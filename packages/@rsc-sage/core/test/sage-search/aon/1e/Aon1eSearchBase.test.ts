import { describe, expect, test } from "vitest";
import { StringMatcher } from "@rsc-utils/string-utils";
import { GameSearchInfo } from "../../../../build/sage-search/GameSearchInfo.js";
import { Aon1eSearchBase } from "../../../../build/sage-search/aon/1e/Aon1eSearchBase.js";

const link = (over: Record<string, unknown> = {}) => ({
	cat: "Magic Items - Wondrous Items",
	label: "Bead of Force",
	url: "https://www.aonprd.com/MagicItemsDisplay.aspx?ItemName=Bead",
	partial: false, exact: false, objectType: "Aon1eSearchResultsLink" as const,
	...over,
});

describe("Aon1eSearchBase", () => {

	describe("name accessors", () => {

		test("name is the core label; nameLower/nameClean are normalized", () => {
			const base = new Aon1eSearchBase("PF1e", link());
			expect(base.name).toBe("Bead of Force");
			expect(base.nameLower).toBe("bead of force");
			expect(base.nameClean).toBe("bead of force");
		});

		test("searchResultCategory is the core cat", () => {
			expect(new Aon1eSearchBase("PF1e", link({ cat: "Tech" })).searchResultCategory).toBe("Tech");
		});

		test("QUIRK: matches compares normalized match values for EQUALITY — not a substring check, so 'bead' does NOT match 'Bead of Force'", () => {
			const base = new Aon1eSearchBase("PF1e", link());
			expect(base.matches(StringMatcher.from("Bead of Force"))).toBe(true);
			expect(base.matches(StringMatcher.from("bead of force"))).toBe(true); // case/whitespace normalized
			expect(base.matches(StringMatcher.from("bead"))).toBe(false); // contained, but matchValue differs
		});

	});

	describe("toSearchResult", () => {

		test("renders the [aon] label with category and link", () => {
			const base = new Aon1eSearchBase("PF1e", link());
			expect(base.toSearchResult()).toBe(`[aon] Bead of Force - Wondrous Items <a href="https://www.aonprd.com/MagicItemsDisplay.aspx?ItemName=Bead">(link)</a>`);
		});

		test("QUIRK: 'Magic Items - Wondrous Items' is shortened to 'Wondrous Items' (a PF1e-only replacement)", () => {
			const base = new Aon1eSearchBase("PF1e", link({ cat: "Magic Items - Wondrous Items" }));
			expect(base.toSearchResult()).toContain("- Wondrous Items <a");
		});

		test("other categories pass through unchanged", () => {
			const base = new Aon1eSearchBase("SF1e", link({ cat: "Tech" }));
			expect(base.toSearchResult()).toContain("- Tech <a");
		});

	});

	describe("toRenderableContent", () => {

		test("titles with the name and category, then appends the link", () => {
			const out = new Aon1eSearchBase("PF1e", link()).toRenderableContent().toString();
			expect(out).toContain("<b>Bead of Force</b> (Magic Items - Wondrous Items)");
			expect(out).toContain(`<a href="https://www.aonprd.com/MagicItemsDisplay.aspx?ItemName=Bead">Bead of Force</a>`);
		});

	});

	describe("search", () => {

		test("scores the searchable against its name", () => {
			const base = new Aon1eSearchBase("PF1e", link());
			const score = base.search(new GameSearchInfo("PF1e", "bead"));
			expect(score.searchable).toBe(base);
		});

		test("searchRecursive returns a single-element array", () => {
			const base = new Aon1eSearchBase("PF1e", link());
			expect(base.searchRecursive(new GameSearchInfo("PF1e", "bead"))).toHaveLength(1);
		});

	});

});