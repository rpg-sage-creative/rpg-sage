import { describe, expect, test } from "vitest";
import { Check } from "../../../../build/gameSystems/d20/lib/Check.js";

type PcParam = ConstructorParameters<typeof Check>[0];

// the d20 Check only reads pc.abilities.getAbilityScoreModifier
const pc = (mods: Record<string, number> = { Strength: 5 }): PcParam => ({
	abilities: { getAbilityScoreModifier: (ability: string) => mods[ability] ?? 0 },
}) as unknown as PcParam;

describe("Check (d20)", () => {

	describe("construction and basics", () => {

		test("defaults dcModifier to 10 and stores the subject", () => {
			const check = new Check(pc(), "Athletics");
			expect(check.subject).toBe("Athletics");
			expect(check.dcModifier).toBe(10);
		});

		test("accepts a custom dcModifier", () => {
			const check = new Check(pc(), "Class DC", 15);
			expect(check.dcModifier).toBe(15);
		});

		test("a fresh check has modifier 0 and dc equal to dcModifier", () => {
			const check = new Check(pc(), "Test");
			expect(check.modifier).toBe(0);
			expect(check.dc).toBe(10);
		});

		test("QUIRK: the d20 Check has no addModifier method — modifiers are pushed onto the public array", () => {
			const check = new Check(pc(), "Test");
			expect((check as unknown as Record<string, unknown>).addModifier).toBeUndefined();
		});

	});

	describe("ability modifier", () => {

		test("setAbility reads the pc's ability score modifier", () => {
			const check = new Check(pc({ Strength: 5 }), "Athletics");
			check.setAbility("Strength");
			expect(check.abilityModifier).toEqual({ ability: "Strength", modifier: 5, modifierCap: undefined, modifierCapSource: undefined });
			expect(check.modifier).toBe(5);
		});

		test("setAbility(undefined) is a no-op", () => {
			const check = new Check(pc(), "Test");
			check.setAbility(undefined);
			expect(check.abilityModifier).toBeUndefined();
		});

		test("a modifier cap lower than the ability mod clamps it", () => {
			const check = new Check(pc({ Strength: 5 }), "Capped");
			check.setAbility("Strength", 2, "cap source");
			expect(check.modifier).toBe(2);
		});

		test("a modifier cap above the ability mod does not raise it", () => {
			const check = new Check(pc({ Strength: 5 }), "Uncapped");
			check.setAbility("Strength", 8);
			expect(check.modifier).toBe(5);
		});

		test("dc is dcModifier plus the total modifier", () => {
			const check = new Check(pc({ Strength: 5 }), "Athletics");
			check.setAbility("Strength");
			expect(check.dc).toBe(15);
		});

	});

	describe("modifiers array", () => {

		test("bonus and penalty entries both sum into the modifier", () => {
			const check = new Check(pc(), "Test");
			check.modifiers.push({ bonus: 2, penalty: -1, source: "test", type: "untyped" });
			expect(check.modifier).toBe(1);
		});

		test("minimum floors the modifier", () => {
			const check = new Check(pc(), "Test");
			check.minimum = 10;
			expect(check.modifier).toBe(10);
		});

		test("minimum does not raise a modifier above it", () => {
			const check = new Check(pc({ Strength: 5 }), "Test");
			check.setAbility("Strength");
			check.minimum = 2;
			expect(check.modifier).toBe(5);
		});

	});

	describe("string output", () => {

		test("toModifier includes the sign", () => {
			const check = new Check(pc({ Strength: 5 }), "Test");
			check.setAbility("Strength");
			expect(check.toModifier()).toBe("+5");
		});

		test("toString renders the ability line and each modifier", () => {
			const check = new Check(pc({ Strength: 5 }), "Athletics");
			check.setAbility("Strength");
			check.modifiers.push({ bonus: 2, penalty: -1, source: "test", type: "untyped" });
			expect(check.toString()).toBe("+5 (Str)<br/>+2 (untyped; test)<br/>-1 (untyped; test)");
		});

		test("a capped ability renders with the Capped annotation and source", () => {
			const check = new Check(pc({ Strength: 5 }), "Capped");
			check.setAbility("Strength", 2, "cap source");
			expect(check.toString()).toBe("+2 (Str; Capped, cap source)");
		});

		test("a capped ability without a cap source omits the trailing comma", () => {
			const check = new Check(pc({ Strength: 5 }), "Capped");
			check.setAbility("Strength", 2);
			expect(check.toString()).toBe("+2 (Str; Capped)");
		});

		test("QUIRK: the '<br/>Min N' line is dead code — this.modifier already floors at minimum, so the guard never fires", () => {
			const check = new Check(pc(), "Test");
			check.minimum = 10;
			expect(check.modifier).toBe(10);
			expect(check.toString()).not.toContain("Min");
		});

	});

	describe("toStatString", () => {

		test("no prefix returns the numeric modifier", () => {
			const check = new Check(pc({ Strength: 5 }), "Test");
			check.setAbility("Strength");
			expect(check.toStatString()).toBe(5);
		});

		test("'dc' returns the dc and 'mod' returns the modifier", () => {
			const check = new Check(pc({ Strength: 5 }), "Test");
			check.setAbility("Strength");
			expect(check.toStatString("dc")).toBe(15);
			expect(check.toStatString("mod")).toBe(5);
		});

		test("QUIRK: any other prefix returns a stat KEY ('prefix.subject'), not a value", () => {
			const check = new Check(pc(), "Athletics");
			expect(check.toStatString("foo")).toBe("foo.Athletics");
		});

	});

});