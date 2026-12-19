import { describe, expect, test } from "vitest";
import { SavingThrow, SavingThrowNames } from "../../../../build/gameSystems/d20/lib/SavingThrow.js";

describe("SavingThrow", () => {

	describe("names and all()", () => {

		test("names() returns the three saves in order", () => {
			expect(SavingThrow.names()).toEqual(["Fortitude", "Reflex", "Will"]);
			expect(SavingThrow.names()).toBe(SavingThrowNames);
		});

		test("all() lazily builds and caches the three instances", () => {
			expect(SavingThrow.all()).toHaveLength(3);
			expect(SavingThrow.all().map(s => s.name)).toEqual([...SavingThrowNames]);
			expect(SavingThrow.all()).toBe(SavingThrow.all());
		});

		test("each save maps to its governing ability", () => {
			const byName = Object.fromEntries(SavingThrow.all().map(s => [s.name, s.ability?.name]));
			expect(byName).toEqual({ Fortitude: "Constitution", Reflex: "Dexterity", Will: "Wisdom" });
		});

		test("QUIRK: abbr is 4 characters for Fort/Will despite the '3 letter abbreviation' doc", () => {
			const fort = SavingThrow.findByName("Fortitude")!;
			const ref = SavingThrow.findByName("Reflex")!;
			const will = SavingThrow.findByName("Will")!;
			expect(fort.abbr).toBe("Fort");
			expect(ref.abbr).toBe("Ref");
			expect(will.abbr).toBe("Will");
		});

		test("abbrKey and key are lowercased", () => {
			const ref = SavingThrow.findByName("Reflex")!;
			expect(ref.abbrKey).toBe("ref");
			expect(ref.key).toBe("reflex");
			expect(String(ref)).toBe("Reflex");
		});

	});

	describe("findByName / isValid", () => {

		test("resolves by full name and abbreviation, case-insensitively", () => {
			expect(SavingThrow.findByName("Fortitude")?.name).toBe("Fortitude");
			expect(SavingThrow.findByName("fort")?.name).toBe("Fortitude");
			expect(SavingThrow.findByName("REFLEX")?.name).toBe("Reflex");
			expect(SavingThrow.findByName("will")?.name).toBe("Will");
		});

		test("returns undefined for nil and unknown input", () => {
			expect(SavingThrow.findByName(undefined)).toBeUndefined();
			expect(SavingThrow.findByName("bogus")).toBeUndefined();
		});

		test("isValid accepts resolvable forms only", () => {
			expect(SavingThrow.isValid("will")).toBe(true);
			expect(SavingThrow.isValid("Fort")).toBe(true);
			expect(SavingThrow.isValid("bogus")).toBe(false);
		});

	});

	describe("modToDc", () => {

		test("adds 10 to the modifier", () => {
			expect(SavingThrow.modToDc(5)).toBe(15);
			expect(SavingThrow.modToDc(-2)).toBe(8);
		});

		test("nil modifier defaults to DC 10", () => {
			expect(SavingThrow.modToDc(undefined)).toBe(10);
		});

		test("QUIRK: modifier 0 is treated as nil by ?? but still yields DC 10", () => {
			expect(SavingThrow.modToDc(0)).toBe(10);
		});

	});

	describe("parse", () => {

		test("parses full names and abbreviations", () => {
			expect(SavingThrow.parse("reflex")?.name).toBe("Reflex");
			expect(SavingThrow.parse("fortitude")?.name).toBe("Fortitude");
			expect(SavingThrow.parse("will")?.name).toBe("Will");
			expect(SavingThrow.parse("Fort")?.name).toBe("Fortitude");
		});

		test("is case-insensitive", () => {
			expect(SavingThrow.parse("WILL")?.name).toBe("Will");
		});

		test("returns undefined for nil and unmatched input", () => {
			expect(SavingThrow.parse(undefined)).toBeUndefined();
			expect(SavingThrow.parse("bogus")).toBeUndefined();
		});

		test("QUIRK: the parse regex has no word boundaries — 'prefer' parses as Reflex", () => {
			expect(SavingThrow.parse("prefer")?.name).toBe("Reflex");
		});

		test("QUIRK: 'fortitude' inside a longer word still matches the first alternative found", () => {
			// /will|ref(lex)?|fort(itude)?/i — alternation order decides, not position
			expect(SavingThrow.parse("willpower")?.name).toBe("Will");
		});

	});

});