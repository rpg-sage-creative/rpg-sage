import { describe, expect, test } from "vitest";
import { Abilities } from "../../../../build/gameSystems/p20/lib/Abilities.js";

const scores: Record<string, number> = {
	Strength: 10,
	Dexterity: 16,
	Constitution: 12,
	Intelligence: 8,
	Wisdom: 14,
	Charisma: 15,
};

class TestAbilities extends Abilities {
	public keyAbilityName: string | undefined = "Strength";
	public getAbilityScore(ability: string): number {
		return scores[ability] ?? 10;
	}
	public getKeyAbility(): "Strength" | undefined {
		return this.keyAbilityName as "Strength" | undefined;
	}
}

describe("Abilities (p20)", () => {

	test("inherits the d20 score and modifier getters", () => {
		const abilities = new TestAbilities();
		expect(abilities.dex).toBe(16);
		expect(abilities.dexMod).toBe(3);
		expect(abilities.strMod).toBe(0);
	});

	test("keyAbility getter delegates to getKeyAbility", () => {
		const abilities = new TestAbilities();
		expect(abilities.keyAbility).toBe("Strength");
	});

	test("getKeyAbilityScoreModifier applies scoreToMod to the key ability", () => {
		const abilities = new TestAbilities();
		expect(abilities.getKeyAbilityScoreModifier()).toBe(0); // Strength 10 -> 0
		abilities.keyAbilityName = "Dexterity";
		expect(abilities.getKeyAbilityScoreModifier()).toBe(3); // Dexterity 16 -> +3
	});

	test("QUIRK: getKeyAbilityScoreModifier returns 0 when there is no key ability", () => {
		const abilities = new TestAbilities();
		abilities.keyAbilityName = undefined;
		expect(abilities.getKeyAbilityScoreModifier()).toBe(0);
	});

	describe("getCheck", () => {

		test("builds a Check for the ability with its modifier pre-set", () => {
			const abilities = new TestAbilities();
			const check = abilities.getCheck("dex");
			expect(check?.subject).toBe("Dexterity");
			expect(check?.abilityModifier).toEqual({ ability: "Dexterity", modifier: 3 });
			expect(check?.modifier).toBe(3);
		});

		test("resolves any resolvable ability form", () => {
			const abilities = new TestAbilities();
			expect(abilities.getCheck("Charisma")?.abilityModifier?.modifier).toBe(2);
			expect(abilities.getCheck("cha")?.subject).toBe("Charisma");
		});

		test("returns undefined for nil and unknown abilities", () => {
			const abilities = new TestAbilities();
			expect(abilities.getCheck("bogus")).toBeUndefined();
			expect(abilities.getCheck(undefined)).toBeUndefined();
		});

		test("QUIRK: the Check is constructed with a null pc — proficiency methods throw TypeError", () => {
			const abilities = new TestAbilities();
			const check = abilities.getCheck("dex")!;
			expect(() => check.addProficiency("Stealth")).toThrow(TypeError);
		});

		test("the null-pc Check still renders ability-only output", () => {
			const abilities = new TestAbilities();
			const check = abilities.getCheck("dex")!;
			expect(check.toString()).toBe("+3 (Dex)");
		});

	});

});