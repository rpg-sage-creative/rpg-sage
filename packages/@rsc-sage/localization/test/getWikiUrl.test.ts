import { describe, expect, test } from "vitest";
import { getWikiUrl, hasWikiUrl } from "../build/index.js";

describe("getWikiUrl", () => {

	test("known keys return their wiki urls", () => {
		expect(getWikiUrl("MACROS")).toBe(`https://github.com/rpg-sage-creative/rpg-sage/wiki/Dice-Macros`);
		expect(getWikiUrl("COLOR_MANAGEMENT")).toBe(`https://github.com/rpg-sage-creative/rpg-sage/wiki/Color-Management`);
	});

	test("import and reimport share the character-management anchor", () => {
		const anchor = `#importing-characters`;
		expect(getWikiUrl("IMPORT_CHARACTERS")).toBe(`https://github.com/rpg-sage-creative/rpg-sage/wiki/Character-Management${anchor}`);
		expect(getWikiUrl("REIMPORT_CHARACTERS")).toBe(getWikiUrl("IMPORT_CHARACTERS"));
	});

	test("QUIRK unknown keys return undefined at runtime", () => {
		// the WikiUrlKey type guards compile-time callers only; dynamic lookups get undefined, not a throw.
		expect(getWikiUrl("NOPE" as any)).toBeUndefined();
	});

	test("hasWikiUrl guards dynamic keys", () => {
		expect(hasWikiUrl("MACROS")).toBe(true);
		expect(hasWikiUrl("NOPE")).toBe(false);
		const dynamic: string = "MACROS";
		if (hasWikiUrl(dynamic)) {
			expect(getWikiUrl(dynamic)).toContain(`/wiki/`);
		}
	});

});
