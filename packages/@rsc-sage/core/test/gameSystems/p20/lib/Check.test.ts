import { describe, expect, test } from "vitest";
import { Check, type TCheckPlayerCharacter } from "../../../../build/gameSystems/p20/lib/Check.js";
import { Skill } from "../../../../build/gameSystems/p20/lib/Skill.js";

type PcParam = TCheckPlayerCharacter;
type CharParam = Parameters<typeof Check.forSkill>[0];

const pcStub = (overrides: Partial<Record<"getProficiencyMod" | "getLevelMod" | "getMods", (...args: never[]) => unknown>> = {}): PcParam => ({
	abilities: { getAbilityScoreModifier: (ability: string) => ability === "Dexterity" ? 3 : 0 },
	getProficiencyMod: (subject: string) => subject === "Stealth" ? 6 : 0,
	getProficiency: (subject: string) => ({ name: subject === "Stealth" ? "Expert" : "Untrained" }),
	getLevelMod: (arg: boolean | number) => typeof arg === "number" && arg > 0 ? 4 : 0,
	getMods: () => 0,
	...overrides,
}) as unknown as PcParam;

describe("Check (p20)", () => {

	describe("construction and basics", () => {

		test("defaults baseValue to 10 and stores the subject", () => {
			const check = new Check(pcStub(), "Stealth");
			expect(check.subject).toBe("Stealth");
			expect(check.baseValue).toBe(10);
		});

		test("a fresh check has modifier 0 and dc equal to baseValue", () => {
			const check = new Check(pcStub(), "Test");
			expect(check.modifier).toBe(0);
			expect(check.dc).toBe(10);
		});

		test("dc is baseValue plus the total modifier", () => {
			const check = new Check(pcStub(), "Test");
			check.addUntypedModifier("src", 5);
			expect(check.dc).toBe(15);
		});

	});

	describe("addModifier and typed buckets", () => {

		test("addModifier defaults to the Untyped type", () => {
			const check = new Check(pcStub(), "Test");
			check.addModifier("src", 5);
			expect(check.modifiers[0]).toEqual({ bonus: 5, penalty: 0, source: "src", type: "Untyped" });
		});

		test("addModifier splits positive values into bonus and negatives into penalty", () => {
			const check = new Check(pcStub(), "Test");
			check.addModifier("good", 3);
			check.addModifier("bad", -2);
			expect(check.modifiers[0].bonus).toBe(3);
			expect(check.modifiers[1].penalty).toBe(-2);
		});

		test("untyped bonuses and penalties both sum into the modifier", () => {
			const check = new Check(pcStub(), "Test");
			check.addUntypedModifier("good", 3);
			check.addUntypedModifier("bad", -2);
			expect(check.modifier).toBe(1);
		});

		test("circumstance modifiers take the best-of per type, not the sum", () => {
			const check = new Check(pcStub(), "Test");
			check.addCircumstanceModifier("first", 2);
			check.addCircumstanceModifier("second", 5);
			expect(check.circumstanceBonus.bonus).toBe(5);
			expect(check.modifier).toBe(5);
		});

		test("status penalties take the worst-of per type", () => {
			const check = new Check(pcStub(), "Test");
			check.addStatusModifier("mild", -1);
			check.addStatusModifier("severe", -4);
			expect(check.statusPenalty.penalty).toBe(-4);
			expect(check.modifier).toBe(-4);
		});

		test("item bonuses are tracked separately from circumstance", () => {
			const check = new Check(pcStub(), "Test");
			check.addItemModifier("potency", 1);
			check.addCircumstanceModifier("help", 2);
			expect(check.itemBonus.bonus).toBe(1);
			expect(check.circumstanceBonus.bonus).toBe(2);
			expect(check.modifier).toBe(3);
		});

		test("minimum floors the modifier", () => {
			const check = new Check(pcStub(), "Test");
			check.minimum = 15;
			expect(check.modifier).toBe(15);
		});

	});

	describe("ability modifier", () => {

		test("setAbility reads the pc's ability score modifier", () => {
			const check = new Check(pcStub(), "Test");
			check.setAbility("Dexterity");
			expect(check.abilityModifier).toEqual({ ability: "Dexterity", modifier: 3, modifierCap: undefined, modifierCapSource: undefined });
			expect(check.modifier).toBe(3);
		});

		test("a modifier cap clamps the ability contribution", () => {
			const check = new Check(pcStub(), "Test");
			check.setAbility("Dexterity", 1, "cap");
			expect(check.modifier).toBe(1);
		});

		test("setAbility(undefined) is a no-op", () => {
			const check = new Check(pcStub(), "Test");
			check.setAbility(undefined);
			expect(check.abilityModifier).toBeUndefined();
		});

	});

	describe("addProficiency", () => {

		test("pulls the proficiency modifier and name from the pc, and sets level from getLevelMod", () => {
			const check = new Check(pcStub(), "Stealth");
			check.addProficiency("Stealth");
			expect(check.proficiencyModifier).toEqual({ modifier: 6, proficiency: "Expert", subject: "Stealth" });
			expect(check.level).toBe(4);
			expect(check.modifier).toBe(10); // level 4 + prof 6
		});

		test("explicit modifier and proficiency arguments are used as-is", () => {
			const check = new Check(pcStub(), "Test");
			check.addProficiency("Test", 2, "Trained");
			expect(check.proficiencyModifier).toEqual({ modifier: 2, proficiency: "Trained", subject: "Test" });
		});

		test("QUIRK: multiple proficiencies reduce to the WORST (lowest) modifier", () => {
			const check = new Check(pcStub(), "Test");
			check.addProficiency("Stealth", 6, "Expert");
			check.addProficiency("Other", 0, "Untrained");
			expect(check.proficiencyModifier?.modifier).toBe(0);
		});

		test("QUIRK: level is overwritten by the LAST addProficiency call, not accumulated", () => {
			const check = new Check(pcStub(), "Test");
			check.addProficiency("Stealth", 6, "Expert"); // level -> 4
			check.addProficiency("Other", 0, "Untrained"); // level -> getLevelMod(0) -> 0
			expect(check.level).toBe(0);
		});

	});

	describe("forSkill", () => {

		test("builds a check for the skill with proficiency, ability, and level", () => {
			const check = Check.forSkill(pcStub() as unknown as CharParam, Skill.findByName("stealth")!);
			expect(check?.subject).toBe("Stealth");
			expect(check?.proficiencyModifier).toEqual({ modifier: 6, proficiency: "Expert", subject: "Stealth" });
			expect(check?.level).toBe(4);
			expect(check?.abilityModifier?.ability).toBe("Dexterity");
			expect(check?.modifier).toBe(13); // level 4 + prof 6 + dex 3
			expect(check?.dc).toBe(23);
		});

		test("a lore skill uses its topic as the subject", () => {
			const check = Check.forSkill(pcStub() as unknown as CharParam, Skill.forLore("Things"));
			expect(check?.subject).toBe("Things");
		});

		test("returns undefined when no skill is given", () => {
			expect(Check.forSkill(pcStub() as unknown as CharParam, undefined)).toBeUndefined();
		});

		test("QUIRK: pathbuilder mods are added with the mod TYPE as the source — 'Item' mods land as Untyped-typed entries sourced 'Item'", () => {
			const char = {
				...pcStub(),
				getMods: (skillName: string, type: string) => skillName === "Stealth" && type === "Item" ? 2 : 0,
			} as unknown as CharParam;
			const check = Check.forSkill(char, Skill.findByName("stealth")!);
			expect(check?.modifiers).toEqual([{ bonus: 2, penalty: 0, source: "Item", type: "Untyped" }]);
			// still summed (as untyped), but never item-typed — best-of-item logic never sees it
			expect(check?.modifier).toBe(15);
		});

	});

	describe("string output", () => {

		test("toModifier includes the sign", () => {
			const check = new Check(pcStub(), "Test");
			check.addUntypedModifier("src", 7);
			expect(check.toModifier()).toBe("+7");
		});

		test("toString renders level, ability, proficiency, and typed/untyped lines joined by <br/>", () => {
			const check = new Check(pcStub(), "Test");
			check.setAbility("Dexterity");
			check.addCircumstanceModifier("circ", 2);
			check.addStatusModifier("stat", -3);
			check.addUntypedModifier("src", 5);
			expect(check.toString()).toBe("+3 (Dex)<br/>+2 (circ)<br/>-3 (stat)<br/>+5 (src)");
		});

		test("a level line renders when level is set", () => {
			const check = new Check(pcStub(), "Test");
			check.addProficiency("Stealth"); // level 4
			expect(check.toString()).toContain("4 (Level)");
		});

		test("a capped ability renders with the Capped annotation", () => {
			const check = new Check(pcStub(), "Test");
			check.setAbility("Dexterity", 1, "cap source");
			expect(check.toString()).toBe("+1 (Dex; Capped, cap source)");
		});

		test("QUIRK: the '<br/>Min N' line is dead code — this.modifier already floors at minimum, so the guard never fires", () => {
			const check = new Check(pcStub(), "Test");
			check.minimum = 20;
			expect(check.modifier).toBe(20);
			expect(check.toString()).not.toContain("Min");
		});

		test("toExtendedString renders subject, ability, level, proficiency, and typed bonuses", () => {
			const check = new Check(pcStub(), "Test");
			check.setAbility("Dexterity");
			check.addCircumstanceModifier("circ", 2);
			expect(check.toExtendedString()).toBe("Test +3 Dex +0 Lvl +0 Untrained +2 circ");
		});

		test("QUIRK: toExtendedString renders '+0 undefined' for the ability line when no ability is set", () => {
			const check = new Check(pcStub(), "Ext");
			expect(check.toExtendedString()).toContain("+0 undefined");
		});

		test("QUIRK: toExtendedString drops penalties — it reads ${type}Bonus.penalty (always 0) while penalties live in the separate ${type}Penalty properties", () => {
			const check = new Check(pcStub(), "Ext");
			check.addStatusModifier("bad thing", -3);
			expect(check.toExtendedString()).not.toContain("-3");
			expect(check.modifier).toBe(-3); // the penalty IS counted in the modifier...
		});

	});

	describe("toStatString", () => {

		const check = (() => {
			const c = new Check(pcStub(), "Stealth");
			c.addProficiency("Stealth"); // level 4, prof 6 (Expert)
			c.setAbility("Dexterity"); // +3
			return c; // modifier 13
		})();

		test("no prefix returns the numeric modifier", () => {
			expect(check.toStatString()).toBe(13);
		});

		test("'dc' returns baseValue plus modifier", () => {
			expect(check.toStatString("dc")).toBe(23);
		});

		test("'mod' returns the modifier", () => {
			expect(check.toStatString("mod")).toBe(13);
		});

		test("'label' renders subject with the proficiency letter", () => {
			expect(check.toStatString("label")).toBe("Stealth (E)");
		});

		test("'labeled' renders modifier, subject, and proficiency letter", () => {
			expect(check.toStatString("labeled")).toBe("+13 Stealth (E)");
		});

		test("'p' renders the parenthesized proficiency letter", () => {
			expect(check.toStatString("p")).toBe("(E)");
		});

		test("'prof' returns the proficiency modifier number", () => {
			expect(check.toStatString("prof")).toBe(6);
		});

		test("'proficiency' returns the proficiency name", () => {
			expect(check.toStatString("proficiency")).toBe("Expert");
		});

		test("'ext' returns the extended string", () => {
			expect(check.toStatString("ext")).toBe(check.toExtendedString());
		});

		test("QUIRK: any other prefix returns a stat KEY ('prefix.subject'), not a value", () => {
			expect(check.toStatString("foo")).toBe("foo.Stealth");
		});

		test("an untrained check defaults the proficiency letter to U", () => {
			const bare = new Check(pcStub(), "Test");
			expect(bare.toStatString("label")).toBe("Test (U)");
			expect(bare.toStatString("p")).toBe("(U)");
			expect(bare.toStatString("proficiency")).toBe("Untrained");
		});

	});

	describe("toProficiencyAndModifier", () => {

		test("returns the proficiency name and total modifier", () => {
			const check = new Check(pcStub(), "Stealth");
			check.addProficiency("Stealth");
			expect(check.toProficiencyAndModifier()).toEqual(["Expert", 10]);
		});

		test("defaults to Untrained with the current modifier", () => {
			const check = new Check(pcStub(), "Test");
			check.addUntypedModifier("src", 2);
			expect(check.toProficiencyAndModifier()).toEqual(["Untrained", 2]);
		});

	});

});