import { describe, expect, test } from "vitest";
import { PdfJsonParserE20, filterValuesWithKeys } from "../../../build/sage-e20/common/parse.js";

// PdfJsonFieldManager accepts a plain Field[] at runtime (the inherited ctor is typed for PdfJson)
type Field = { name: string; pageIndex?: number; value?: string; checked?: boolean };
const txt = (name: string, value: string): Field => ({ name, pageIndex: 0, value });
const chk = (name: string): Field => ({ name, pageIndex: 0, checked: true });
const parser = (fields: Field[]) => new PdfJsonParserE20(fields as never);

// parseSkill is protected — expose it through a subclass for direct testing
class ExposedParser extends PdfJsonParserE20 {
	public skill(name: string, prefix: string) { return this.parseSkill(name, prefix); }
}
const skillParser = (fields: Field[]) => new ExposedParser(fields as never);

describe("sage-e20 common/parse", () => {

	describe("filterValuesWithKeys", () => {

		test("drops entries whose every key is blank and keeps those with a non-blank value", () => {
			expect(filterValuesWithKeys([{ a: "" }, { b: "x" }, { c: undefined }, {}])).toEqual([{ b: "x" }]);
		});

		test("keeps every entry that has at least one non-blank key", () => {
			expect(filterValuesWithKeys([{ a: "1" }, { b: "" }])).toEqual([{ a: "1" }]);
		});

		test("an empty input yields an empty list", () => {
			expect(filterValuesWithKeys([])).toEqual([]);
		});

	});

	describe("parseArmor", () => {

		test("maps the A_T_/A_Desc_/A_Eff_/A_Traits_ fields across three slots and filters empties", () => {
			const armor = parser([txt("A_T_1", "Leather"), txt("A_Desc_1", "studded"), txt("A_Traits_2", "flexible")]).parseArmor();
			expect(armor).toEqual([
				{ name: "Leather", description: "studded" },
				{ traits: "flexible" },
			]);
		});

		test("no armor fields yields an empty list", () => {
			expect(parser([]).parseArmor()).toEqual([]);
		});

	});

	describe("parseAttacks", () => {

		test("maps the Att_ fields across five slots and filters empties", () => {
			const attacks = parser([txt("Att_1", "Fist"), txt("Att_Name_2", "Kick"), txt("Att_Rng_3", "close")]).parseAttacks();
			expect(attacks).toEqual([{ attack: "Fist" }, { name: "Kick" }, { range: "close" }]);
		});

	});

	describe("parseDamage", () => {

		test("counts the checked d1-d20 fields", () => {
			expect(parser([chk("d1"), chk("d5"), chk("d20")]).parseDamage()).toBe(3);
		});

		test("no checked fields yields 0", () => {
			expect(parser([]).parseDamage()).toBe(0);
		});

		test("QUIRK: the d15 field id is corrected to '4d' when 'd15' is absent", () => {
			expect(parser([chk("4d")]).parseDamage()).toBe(1);
		});

		test("QUIRK: the d16 field id is corrected to '5d16' when 'd16' is absent", () => {
			expect(parser([chk("5d16")]).parseDamage()).toBe(1);
		});

		test("QUIRK: the d18 field id is corrected to '18' when 'd18' is absent", () => {
			expect(parser([chk("18")]).parseDamage()).toBe(1);
		});

		test("a real d15 field takes precedence over the '4d' correction", () => {
			expect(parser([chk("d15")]).parseDamage()).toBe(1);
		});

	});

	describe("parseWeapons", () => {

		test("maps the Wea_/W_Rng_/W_Traits_ fields for a basic weapon", () => {
			expect(parser([txt("Wea1", "Longsword"), txt("W_Rng_1", "5 ft"), txt("W_Traits_1", "versatile")]).parseWeapons())
				.toEqual([{ name: "Longsword", range: "5 ft", traits: "versatile" }]);
		});

		test("QUIRK: slot 2 falls back to the misnamed W_Traits_7 field", () => {
			const weapons = parser([txt("Wea1", "Sword"), txt("Wea2", "Axe"), txt("W_Traits_7", "misnamed")]).parseWeapons();
			expect(weapons[1].traits).toBe("misnamed");
		});

		test("QUIRK: slot 3 falls back to the misnamed W_Rng_7 field — read into HANDS, not range", () => {
			const weapons = parser([txt("Wea1", "A"), txt("Wea2", "B"), txt("Wea3", "C"), txt("W_Rng_7", "two hands")]).parseWeapons();
			expect(weapons[2].hands).toBe("two hands");
		});

		test("no weapon fields yields an empty list", () => {
			expect(parser([]).parseWeapons()).toEqual([]);
		});

	});

	describe("parseSkill", () => {

		test("the checked field index selects the die from the d2-d12 ladder", () => {
			expect(skillParser([chk("Ath3")]).skill("Athletics", "Ath").die).toBe("d6");
			expect(skillParser([chk("Ath1")]).skill("Athletics", "Ath").die).toBe("d2");
		});

		test("the highest checked index wins when several are set", () => {
			expect(skillParser([chk("Ath2"), chk("Ath4")]).skill("Athletics", "Ath").die).toBe("d8");
		});

		test("QUIRK: Conditioning records a bonus instead of a die", () => {
			const skill = skillParser([chk("Cond2")]).skill("Conditioning", "Cond");
			expect(skill.bonus).toBe(2);
			expect(skill.die).toBeUndefined();
		});

		test("specializations are collected for the first three rungs", () => {
			const skill = skillParser([txt("Ath_Sp_1", "Lightning Blows"), chk("Ath_Spec_1")]).skill("Athletics", "Ath");
			expect(skill.specializations).toEqual([{ name: "Lightning Blows", checked: true }]);
		});

		test("an unchecked skill carries only its name", () => {
			expect(skillParser([]).skill("Athletics", "Ath")).toEqual({ name: "Athletics" });
		});

	});

	describe("parseSkills", () => {

		test("Strength yields the five Strength-pair skills in order", () => {
			expect(parser([]).parseSkills("Strength").map(s => s.name)).toEqual(["Athletics", "Brawn", "Conditioning", "Intimidation", "Might"]);
		});

	});

	describe("parseStat", () => {

		test("the Str prefix reads armor and omits bonus", () => {
			const stat = parser([txt("Strength", "16"), txt("Toughness", "+2"), txt("Str_Arm", "2")]).parseStat("Strength", "Toughness", "Str");
			expect(stat).toMatchObject({ ability: "16", abilityName: "Strength", defense: "+2", defenseName: "Toughness", armor: "2" });
			expect(stat.bonus).toBeUndefined();
		});

		test("a non-Str prefix reads bonus and omits armor", () => {
			const stat = parser([txt("Speed", "12"), txt("Evasion", "+1"), txt("Spd_Bon", "+3")]).parseStat("Speed", "Evasion", "Spd");
			expect(stat).toMatchObject({ ability: "12", bonus: "+3" });
			expect(stat.armor).toBeUndefined();
		});

		test("the stat carries its ability's parsed skills", () => {
			const stat = parser([]).parseStat("Strength", "Toughness", "Str");
			expect(stat.skills.map(s => s.name)).toContain("Athletics");
		});

	});

});