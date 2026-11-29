import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { Color, intializeNamedColors } from "../build/index.js";

// allows the tests to load data file when in mono repo
function resolvePath(relPath: string) {
	if (resolve(".").includes("/rpg-sage")) {
		return resolve(join("packages/@rsc-utils/color-utils", relPath));
	}
	return resolve(relPath);
}

// every fixture entry flows through the same code path, so individual tests cover each quirk class
// and one table-wide test proves the full 147-entry load — see TESTS-PROGRESS.md
describe("color", () => {
	describe("intializeNamedColors", () => {

		test(`Color.isName is false before named colors are initialized`, () => {
			expect(Color.isName("red")).toBe(false);
			expect(Color.from("red")).toBe(undefined);
		});

		test(`a missing data file is swallowed — init returns 0 and loads nothing`, () => {
			expect(intializeNamedColors(resolvePath("./data/does-not-exist.json"))).toBe(0);
			expect(Color.isName("red")).toBe(false);
		});

		test(`intializeNamedColors(dataFile) returns the map size: 147 lowercase names + 138 distinct hexa keys = 285`, () => {
			// QUIRK: the docstring says "the number of colors added", but every entry adds a name key AND (first color for a hex) a hexa key.
			expect(intializeNamedColors(resolvePath("./data/namedColors.json"))).toBe(285);
		});

		test(`a second call short-circuits — returns 0 without reading any file`, () => {
			expect(Color.isName("red")).toBe(true); // guard: map is populated, so 0 can only come from the early return
			// the bogus path would miss on disk; the already-populated map makes it irrelevant
			expect(intializeNamedColors("/does/not/exist.json")).toBe(0);
		});

		describe("name lookups", () => {

			test(`Color.from("AliceBlue").hex resolves a plain name`, () => {
				expect(Color.from("AliceBlue")?.hex).toBe("#f0f8ff");
			});

			test(`the fixture name "Darkorange" is stored lowercase and resolves from mixed case`, () => {
				expect(Color.from("DarkOrange")?.hex).toBe("#ff8c00");
			});

			test(`Color.isName matches after initialization, case-insensitively`, () => {
				expect(Color.isName("red")).toBe(true);
				expect(Color.isName("Red")).toBe(true);
			});

			test(`Color.isName rejects strings that are not names`, () => {
				expect(Color.isName("notacolor")).toBe(false);
			});

		});

		describe("names attached to colors", () => {

			test(`Color.from("#f0f8ff").names includes "AliceBlue"`, () => {
				expect(Color.from("#f0f8ff")?.names).toContain("AliceBlue");
			});

			test(`unnamed colors keep an empty names array`, () => {
				expect(Color.from("#80ff00")?.names).toStrictEqual([]);
			});

			test(`Color.from("aqua").names equals ["Aqua","Cyan"] — both spellings share one hex`, () => {
				expect(Color.from("aqua")?.names).toStrictEqual(["Aqua", "Cyan"]);
				expect(Color.from("cyan")?.names).toStrictEqual(["Aqua", "Cyan"]);
			});

			test(`Color.from("gray").names equals ["Gray","Grey"]`, () => {
				expect(Color.from("gray")?.names).toStrictEqual(["Gray", "Grey"]);
				expect(Color.from("grey")?.hex).toBe("#808080");
			});

		});

		describe("quirks", () => {

			test(`name lookup lowercases the input — Color.from("AQUA") resolves`, () => {
				expect(Color.from("AQUA")?.names).toStrictEqual(["Aqua", "Cyan"]);
			});

			test(`uppercase hex also resolves names because named colors are keyed by lowercase hexa`, () => {
				expect(Color.from("#00FFFF")?.names).toStrictEqual(["Aqua", "Cyan"]);
			});

			test(`QUIRK: colors sharing a hex return the SAME mutable ColorData — aqua and cyan alias one object`, () => {
				const aqua = Color.from("aqua");
				expect(aqua?.hex).toBe("#00ffff"); // guard against both sides being undefined
				expect(aqua?.data).toBe(Color.from("cyan")?.data);
				expect(aqua?.names).toBe(Color.from("cyan")?.names);
			});

			test(`QUIRK: the shared names array is one reference — mutating it via "gray" would mutate "grey" too`, () => {
				const gray = Color.from("gray");
				expect(gray?.names).toStrictEqual(["Gray", "Grey"]); // guard against both sides being undefined
				expect(gray?.names).toBe(Color.from("grey")?.names);
			});

			test(`QUIRK: lighten/darken that clamp onto a named hex inherit its name and shared data`, () => {
				const white = Color.from("#ffffff");
				expect(white?.lighten().names).toStrictEqual(["White"]);
				expect(Color.from("black")?.darken().names).toStrictEqual(["Black"]);
			});

			test(`QUIRK: darken(0) on a named color returns the identical shared data object`, () => {
				const white = Color.from("white");
				if (!white) throw new Error("named colors should be initialized by earlier tests in this file");
				expect(white.hex).toBe("#ffffff");
				expect(white.darken(0).data).toBe(white.data);
			});

		});

		test(`every fixture entry round-trips: name resolves to its hex and the hex carries the name back`, () => {
			const filePath = resolvePath("./data/namedColors.json");
			const fixture = JSON.parse(readFileSync(filePath).toString()) as { name: string; hex: string }[];
			expect(fixture.length).toBe(147);

			for (const { name, hex } of fixture) {
				expect(Color.from(name)?.hex, `${name} should resolve to ${hex}`).toBe(hex.toLowerCase());
				expect(Color.from(hex)?.names?.includes(name), `hex ${hex} should carry the name ${name}`).toBe(true);
			}
		});

	});
});
