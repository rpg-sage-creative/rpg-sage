import { describe, expect, test } from "vitest";
import { Ability, AbilityNames } from "../../../../build/gameSystems/d20/lib/Ability.js";

describe("Ability", () => {

	describe("names and all()", () => {

		test("names() returns the six abilities in order", () => {
			expect(Ability.names()).toEqual(["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"]);
			expect(Ability.names()).toBe(AbilityNames);
		});

		test("all() returns six Ability instances", () => {
			expect(Ability.all()).toHaveLength(6);
			expect(Ability.all().map(a => a.name)).toEqual([...AbilityNames]);
		});

		test("DESIGN: all() returns the same eager static array every call", () => {
			expect(Ability.all()).toBe(Ability.all());
		});

		test("each instance exposes abbr, abbrKey, key, and mental/physical flags", () => {
			const str = Ability.findByName("Strength")!;
			expect(str.abbr).toBe("Str");
			expect(str.abbrKey).toBe("str");
			expect(str.key).toBe("strength");
			expect(str.isPhysical).toBe(true);
			expect(str.isMental).toBe(false);
			expect(String(str)).toBe("Strength");

			const int = Ability.findByName("Intelligence")!;
			expect(int.isMental).toBe(true);
			expect(int.isPhysical).toBe(false);
		});

		test("every ability's abbr is its first three letters", () => {
			for (const ability of Ability.all()) {
				expect(ability.abbr).toBe(ability.name.slice(0, 3));
			}
		});

	});

	describe("findByName", () => {

		test("resolves by full name, case-insensitively", () => {
			expect(Ability.findByName("Strength")?.name).toBe("Strength");
			expect(Ability.findByName("strength")?.name).toBe("Strength");
			expect(Ability.findByName("STRNGTH")).toBeUndefined();
		});

		test("resolves by 3-letter abbreviation and its lowercase key", () => {
			expect(Ability.findByName("Str")?.name).toBe("Strength");
			expect(Ability.findByName("str")?.name).toBe("Strength");
			expect(Ability.findByName("Cha")?.name).toBe("Charisma");
		});

		test("returns undefined for nil and unknown input", () => {
			expect(Ability.findByName(undefined)).toBeUndefined();
			expect(Ability.findByName("")).toBeUndefined();
			expect(Ability.findByName("bogus")).toBeUndefined();
		});

		test("QUIRK: the non-nil overload claims a defined return but unknown strings still yield undefined at runtime", () => {
			// the first overload types AbilityNameResolvable as non-undefined, but any string passes at runtime
			expect(Ability.findByName("bogus" as unknown as "Strength")).toBeUndefined();
		});

	});

	describe("isMental / isPhysical / isValid", () => {

		test("isMental covers int/wis/cha in any resolvable form", () => {
			expect(Ability.isMental("Intelligence")).toBe(true);
			expect(Ability.isMental("Int")).toBe(true);
			expect(Ability.isMental("int")).toBe(true);
			expect(Ability.isMental("str")).toBe(false);
			expect(Ability.isMental(undefined)).toBe(false);
		});

		test("isPhysical covers str/dex/con in any resolvable form", () => {
			expect(Ability.isPhysical("Constitution")).toBe(true);
			expect(Ability.isPhysical("con")).toBe(true);
			expect(Ability.isPhysical("Int")).toBe(false);
		});

		test("mental and physical are mutually exclusive", () => {
			for (const ability of Ability.all()) {
				expect(Ability.isMental(ability.name)).toBe(!Ability.isPhysical(ability.name));
			}
		});

		test("isValid accepts any resolvable form and rejects the rest", () => {
			expect(Ability.isValid("wis")).toBe(true);
			expect(Ability.isValid("Charisma")).toBe(true);
			expect(Ability.isValid("bogus")).toBe(false);
			expect(Ability.isValid(undefined)).toBe(false);
		});

	});

	describe("scoreToMod", () => {

		test("converts scores to d20 modifiers", () => {
			expect(Ability.scoreToMod(10)).toBe(0);
			expect(Ability.scoreToMod(18)).toBe(4);
			expect(Ability.scoreToMod(9)).toBe(-1);
			expect(Ability.scoreToMod(7)).toBe(-2);
			expect(Ability.scoreToMod(1)).toBe(-5);
		});

		test("floors toward negative infinity for odd low scores", () => {
			expect(Ability.scoreToMod(8)).toBe(-1);
			expect(Ability.scoreToMod(6)).toBe(-2);
		});

		test("nil is modifier 0", () => {
			expect(Ability.scoreToMod(undefined)).toBe(0);
		});

		test("QUIRK: score 0 is modifier 0 — the falsy guard treats 0 as missing (the correct d20 value is -5)", () => {
			expect(Ability.scoreToMod(0)).toBe(0);
		});

		test("QUIRK: NaN is modifier 0 — the falsy guard swallows it", () => {
			expect(Ability.scoreToMod(NaN)).toBe(0);
		});

	});

});