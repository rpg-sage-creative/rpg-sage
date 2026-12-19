import { describe, expect, test } from "vitest";
import { Proficiency } from "../../../../build/gameSystems/p20/lib/Proficiency.js";

describe("Proficiency", () => {

	describe("names and all()", () => {

		test("names() returns the five proficiency levels in order", () => {
			expect(Proficiency.names()).toEqual(["Untrained", "Trained", "Expert", "Master", "Legendary"]);
		});

		test("all() lazily builds and caches the five instances", () => {
			expect(Proficiency.all()).toHaveLength(5);
			expect(Proficiency.all()).toBe(Proficiency.all());
		});

		test("modifiers step by 2 from Untrained", () => {
			const mods = Object.fromEntries(Proficiency.all().map(p => [p.name, p.modifier]));
			expect(mods).toEqual({ Untrained: 0, Trained: 2, Expert: 4, Master: 6, Legendary: 8 });
		});

		test("QUIRK: abbr is a SINGLE character despite the '3 letter abbreviation' doc", () => {
			expect(Proficiency.findByName("Untrained")!.abbr).toBe("U");
			expect(Proficiency.findByName("Legendary")!.abbr).toBe("L");
		});

		test("key and abbrKey are lowercased", () => {
			const expert = Proficiency.findByName("Expert")!;
			expect(expert.key).toBe("expert");
			expect(expert.abbrKey).toBe("e");
			expect(String(expert)).toBe("Expert");
		});

	});

	describe("findByName", () => {

		test("resolves full names and abbreviations, case-insensitively", () => {
			expect(Proficiency.findByName("Expert")?.name).toBe("Expert");
			expect(Proficiency.findByName("expert")?.name).toBe("Expert");
			expect(Proficiency.findByName("E")?.name).toBe("Expert");
		});

		test("QUIRK: matching is by FIRST CHARACTER ONLY — 'Troll' resolves to Trained", () => {
			expect(Proficiency.findByName("Troll")?.name).toBe("Trained");
			expect(Proficiency.findByName("e")?.name).toBe("Expert");
		});

		test("returns undefined for nil and unmatched first characters", () => {
			expect(Proficiency.findByName(undefined)).toBeUndefined();
			expect(Proficiency.findByName("bogus")).toBeUndefined();
		});

		test("isValid accepts any string starting with a proficiency letter", () => {
			expect(Proficiency.isValid("master")).toBe(true);
			expect(Proficiency.isValid("M")).toBe(true);
			expect(Proficiency.isValid("bogus")).toBe(false);
		});

	});

	describe("findByModifier", () => {

		test("resolves even modifiers to their proficiency", () => {
			expect(Proficiency.findByModifier(2)?.name).toBe("Trained");
			expect(Proficiency.findByModifier(4)?.name).toBe("Expert");
			expect(Proficiency.findByModifier(6)?.name).toBe("Master");
			expect(Proficiency.findByModifier(8)?.name).toBe("Legendary");
		});

		test("QUIRK: modifier 0 returns undefined — the falsy guard skips Untrained, whose own modifier is 0", () => {
			expect(Proficiency.findByModifier(0)).toBeUndefined();
		});

		test("modifier -2 maps to Untrained (the penalized-untrained convention)", () => {
			expect(Proficiency.findByModifier(-2)?.name).toBe("Untrained");
		});

		test("QUIRK: odd modifiers return undefined — the index lookup lands between entries", () => {
			expect(Proficiency.findByModifier(3)).toBeUndefined();
			expect(Proficiency.findByModifier(-1)).toBeUndefined();
		});

		test("out-of-range even modifiers return undefined", () => {
			expect(Proficiency.findByModifier(10)).toBeUndefined();
		});

	});

	describe("toMod", () => {

		test("converts proficiency names to modifiers", () => {
			expect(Proficiency.toMod("Untrained")).toBe(0);
			expect(Proficiency.toMod("Trained")).toBe(2);
			expect(Proficiency.toMod("Legendary")).toBe(8);
		});

		test("accepts abbreviations and lowercase keys", () => {
			expect(Proficiency.toMod("E")).toBe(4);
			expect(Proficiency.toMod("master")).toBe(6);
		});

		test("the untrainedPenalty flag turns Untrained into -2", () => {
			expect(Proficiency.toMod("Untrained", true)).toBe(-2);
			expect(Proficiency.toMod("U", true)).toBe(-2);
		});

		test("the untrainedPenalty flag does not affect trained levels", () => {
			expect(Proficiency.toMod("Trained", true)).toBe(2);
		});

		test("QUIRK: an unknown proficiency silently returns 0 (same as Untrained) — the signature has no nil/unknown rung", () => {
			expect(Proficiency.toMod("bogus" as unknown as "Untrained")).toBe(0);
		});

	});

});