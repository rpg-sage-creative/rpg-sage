import { describe, expect, test } from "vitest";
import { CharacterSectionTypes, CharacterViewTypes, PathbuilderCharacter, getCharacterSections } from "../../../../build/sage-pf2e/model/pc/PathbuilderCharacter.js";

type CoreArg = ConstructorParameters<typeof PathbuilderCharacter>[0];
// a minimal-but-constructible core — PbcAbilities only reads abilities/class/keyability,
// so this is enough for construction and the synchronous getters/renderers exercised here
const minCore = (over: Record<string, unknown> = {}) => ({
	objectType: "PathbuilderCharacter", name: "Test Hero", class: "Fighter", dualClass: null,
	level: 3, xp: 6, ancestry: "Human", heritage: null, background: "Barkeep",
	gender: "Not set", age: "Not set", deity: "Not set", size: 2, keyability: "str",
	languages: ["Common"], attributes: {}, abilities: { str: 16, dex: 14, con: 12, int: 10, wis: 8, cha: 15 },
	proficiencies: {}, feats: [], specials: [], lores: [], equipment: [], weapons: [],
	money: { pp: 0, gp: 0, sp: 0, cp: 0 }, armor: [], spellCasters: [], formula: [], pets: [], ...over,
}) as unknown as CoreArg;

const hero = (over: Record<string, unknown> = {}) => new PathbuilderCharacter(minCore(over));

describe("PathbuilderCharacter", () => {

	describe("getCharacterSections (pure)", () => {

		test("each view maps to its section list", () => {
			expect(getCharacterSections("All")).toEqual(["All"]);
			expect(getCharacterSections("Combat")).toContain("Attacks");
			expect(getCharacterSections("Equipment")).toContain("Equipment");
			expect(getCharacterSections("Feats")).toContain("Feats");
			expect(getCharacterSections("Formulas")).toContain("Formulas");
			expect(getCharacterSections("Pets")).toContain("Pets");
			expect(getCharacterSections("Spells")).toContain("SpellsKnown");
		});

		test("every Combat view shares the common leading sections", () => {
			for (const view of ["Combat", "Equipment", "Feats", "Formulas", "Pets", "Spells"] as const) {
				expect(getCharacterSections(view)?.slice(0, 4)).toEqual(["Traits", "Perception", "Languages", "Skills"]);
			}
		});

		test("nil and unknown views return null", () => {
			expect(getCharacterSections(undefined)).toBeNull();
			expect(getCharacterSections("bogus" as "All")).toBeNull();
		});

		test("the section/view type constants are exported and complete", () => {
			expect(CharacterSectionTypes).toContain("All");
			expect(CharacterViewTypes).toEqual(["All", "Combat", "Equipment", "Feats", "Formulas", "Pets", "Spells"]);
		});

	});

	describe("gameSystem detection", () => {

		test("a PF2e class resolves to PF2e", () => {
			expect(hero().gameSystem).toBe("PF2e");
		});

		test("an SF2e class resolves to SF2e", () => {
			expect(hero({ class: "Operative" }).gameSystem).toBe("SF2e");
		});

		test("computers or piloting proficiency forces SF2e regardless of class", () => {
			expect(hero({ proficiencies: { computers: 1 } }).gameSystem).toBe("SF2e");
			expect(hero({ proficiencies: { piloting: 1 } }).gameSystem).toBe("SF2e");
		});

		test("a dual class of an SF2e class resolves to SF2e", () => {
			expect(hero({ dualClass: "Soldier" }).gameSystem).toBe("SF2e");
		});

		test("QUIRK: a missing class throws TypeError — the getter calls core.class.toLowerCase() unguarded (#48)", () => {
			const noClass = minCore();
			delete (noClass as unknown as Record<string, unknown>).class;
			expect(() => new PathbuilderCharacter(noClass).gameSystem).toThrow(TypeError);
		});

	});

	describe("constructor", () => {

		test("QUIRK: custom flags are written INTO the core object, not stored separately (#48)", () => {
			const core = minCore();
			new PathbuilderCharacter(core, { activeExploration: "Avoid Notice" } as never);
			expect((core as unknown as Record<string, unknown>).activeExploration).toBe("Avoid Notice");
		});

		test("importedFrom is always Pathbuilder", () => {
			expect(hero().importedFrom).toBe("Pathbuilder");
		});

	});

	describe("toHtmlName", () => {

		test("renders name - class level", () => {
			expect(hero().toHtmlName()).toBe("Test Hero - Fighter 3");
		});

		test("a dual class is appended with a slash", () => {
			expect(hero({ dualClass: "Rogue" }).toHtmlName()).toBe("Test Hero - Fighter/Rogue 3");
		});

	});

	describe("toHtml sections", () => {

		test("the Stats section renders ability modifiers", () => {
			expect(hero().toHtml(["Stats"])).toContain("<b>Str</b> +3");
			expect(hero().toHtml(["Stats"])).toContain("<b>Dex</b> +2");
		});

		test("the Traits section renders size and ancestry", () => {
			expect(hero().toHtml(["Traits"])).toContain("[Medium]");
			expect(hero().toHtml(["Traits"])).toContain("[Human]");
		});

		test("the Languages section lists languages", () => {
			expect(hero().toHtml(["Languages"])).toContain("Common");
		});

		test("the Perception section renders the perception modifier", () => {
			expect(hero().toHtml(["Perception"])).toContain("Perception");
		});

		test("a section with no data renders only the name header", () => {
			expect(hero().toHtml(["Feats"])).toBe("<b><u>Test Hero - Fighter 3</u></b>");
		});

		test("the All view renders the full sheet starting with the name header", () => {
			expect(hero().toHtml()).toContain("<b><u>Test Hero - Fighter 3</u></b>");
		});

	});

	describe("getStat", () => {

		test("resolves an ability key to its StatResults", () => {
			expect(hero().getStat("str")).toMatchObject({ isDefined: true, key: "Strength", keyLower: "str", value: 3 });
		});

	});

	describe("derived getters", () => {

		test("perceptionMod combines level, proficiency, and wisdom", () => {
			expect(hero().perceptionMod).toBe(-1); // level 3 trained-ish + wis 8 (-1)
		});

		test("trainedLevelMod and getLevelMod reflect the level", () => {
			expect(hero().trainedLevelMod).toBe(3);
			expect(hero().getLevelMod(true)).toBe(3);
			expect(hero().getLevelMod(4)).toBe(3);
		});

		test("untrainedProficiencyMod and resilientBonus default to 0", () => {
			expect(hero().untrainedProficiencyMod).toBe(0);
			expect(hero().resilientBonus).toBe(0);
		});

		test("getInitSkill defaults to Perception without an active exploration", () => {
			expect(hero().getInitSkill()).toBe("Perception");
		});

		test("exportJsonId is undefined when absent", () => {
			expect(hero().exportJsonId).toBeUndefined();
		});

		test("maxFp is 0 without focus points or spellcasters", () => {
			expect(hero().maxFp).toBe(0);
		});

		test("maxHp computes from ancestry/class hp plus the con-modified per-level term", () => {
			const withHp = hero({ attributes: { ancestryhp: 8, classhp: 10, bonushp: 0, bonushpPerLevel: 0 } });
			// 8 + 0 + (10 + 0 + conMod(12)=+1) * level 3 = 41
			expect(withHp.maxHp).toBe(41);
		});

		test("perceptionSpecials filters vision/scent senses", () => {
			const seer = hero({ specials: ["Low-Light Vision", "Darkvision", "Scent", "Power Attack"] });
			expect(seer.perceptionSpecials).toEqual(["Darkvision", "Scent"]); // Low-Light Vision dropped because Darkvision is present
		});

		test("Low-Light Vision survives when Darkvision is absent", () => {
			expect(hero({ specials: ["Low-Light Vision"] }).perceptionSpecials).toEqual(["Low-Light Vision"]);
		});

	});

	describe("getValidSections / getValidViews", () => {

		test("a minimal character reports the sections it can fill", () => {
			expect(hero().getValidSections()).toEqual(["Traits", "Perception", "Languages", "Skills", "Stats", "Speed"]);
		});

		test("a minimal character has no valid views", () => {
			expect(hero().getValidViews()).toEqual([]);
		});

	});

	describe("hasFeat / hasSpecial", () => {

		test("matches populated feats and specials", () => {
			const char = hero({ feats: [["Power Attack", "desc"]], specials: ["Trap Warden"] });
			expect(char.hasFeat("Power Attack")).toBe(true);
			expect(char.hasSpecial("Trap Warden")).toBe(true);
		});

		test("returns false for absent entries", () => {
			const char = hero({ feats: [["Power Attack", "desc"]] });
			expect(char.hasFeat("Missing")).toBe(false);
			expect(char.hasSpecial("Missing")).toBe(false);
		});

	});

	describe("createCheck", () => {

		test("Perception builds a check with the derived DC", () => {
			const check = hero().createCheck("Perception");
			expect(check?.subject).toBe("Perception");
			expect(check?.dc).toBe(9); // 10 + perceptionMod(-1)
		});

		test("a known skill builds a check", () => {
			expect(hero().createCheck("Athletics")?.subject).toBe("Athletics");
		});

		test("an unknown key yields undefined", () => {
			expect(hero().createCheck("bogus")).toBeUndefined();
		});

	});

});