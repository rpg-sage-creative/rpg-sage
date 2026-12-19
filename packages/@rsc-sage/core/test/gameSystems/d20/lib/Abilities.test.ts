import { describe, expect, test } from "vitest";
import { Abilities } from "../../../../build/gameSystems/d20/lib/Abilities.js";
import { Ability } from "../../../../build/gameSystems/d20/lib/Ability.js";

// the abstract base only reads through getAbilityScore, so a score-map subclass suffices
const scores: Record<string, number> = {
	Strength: 16,
	Dexterity: 14,
	Constitution: 12,
	Intelligence: 10,
	Wisdom: 8,
	Charisma: 15,
};

// well-behaved subclasses resolve the resolvable form themselves (like HAbilities does)
class TestAbilities extends Abilities {
	public lastSeen: unknown;
	public getAbilityScore(ability: string): number {
		this.lastSeen = ability;
		return scores[Ability.findByName(ability)?.name ?? ""] ?? 10;
	}
}

describe("Abilities (d20 abstract base)", () => {

	test("score getters read through getAbilityScore by full name", () => {
		const abilities = new TestAbilities();
		expect(abilities.str).toBe(16);
		expect(abilities.dex).toBe(14);
		expect(abilities.con).toBe(12);
		expect(abilities.int).toBe(10);
		expect(abilities.wis).toBe(8);
		expect(abilities.cha).toBe(15);
	});

	test("modifier getters apply Ability.scoreToMod", () => {
		const abilities = new TestAbilities();
		expect(abilities.strMod).toBe(3);
		expect(abilities.dexMod).toBe(2);
		expect(abilities.conMod).toBe(1);
		expect(abilities.intMod).toBe(0);
		expect(abilities.wisMod).toBe(-1);
		expect(abilities.chaMod).toBe(2);
	});

	test("getAbilityScoreModifier accepts any resolvable ability form", () => {
		const abilities = new TestAbilities();
		expect(abilities.getAbilityScoreModifier("str")).toBe(3);
		expect(abilities.getAbilityScoreModifier("Charisma")).toBe(2);
	});

	test("QUIRK: the base class passes the raw argument through to getAbilityScore — resolution is entirely the subclass's job", () => {
		const abilities = new TestAbilities();
		abilities.getAbilityScoreModifier("str");
		expect(abilities.lastSeen).toBe("str"); // not normalized to "Strength" first
	});

	test("QUIRK: getAbilityScoreModifier(undefined) returns 0 via the falsy guard instead of throwing — the signature has no nil rung", () => {
		const abilities = new TestAbilities();
		expect(abilities.getAbilityScoreModifier(undefined as unknown as "Strength")).toBe(0);
	});

	test("unknown ability names fall through to the subclass default (10 -> mod 0)", () => {
		const abilities = new TestAbilities();
		expect(abilities.getAbilityScore("Might")).toBe(10);
		expect(abilities.getAbilityScoreModifier("Might" as unknown as "Strength")).toBe(0);
	});

});