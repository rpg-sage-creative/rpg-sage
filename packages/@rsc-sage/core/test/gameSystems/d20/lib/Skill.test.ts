import { describe, expect, test } from "vitest";
import { Skill } from "../../../../build/gameSystems/d20/lib/Skill.js";

describe("Skill (d20 generic)", () => {

	test("exposes name, lowercased key, and the resolved ability", () => {
		const skill = new Skill("Acrobatics", "Dex");
		expect(skill.name).toBe("Acrobatics");
		expect(skill.key).toBe("acrobatics");
		expect(skill.ability?.name).toBe("Dexterity");
	});

	test("resolves the ability from any resolvable form", () => {
		expect(new Skill("Arcana", "Int").ability?.name).toBe("Intelligence");
		// the constructor types abilityAbbr as AbilityAbbr, but findByName resolves lowercase keys at runtime
		expect(new Skill("Stealth", "dex" as unknown as "Dex").ability?.name).toBe("Dexterity");
	});

	test("hasTopic is false when no topic is given", () => {
		expect(new Skill("Athletics", "Str").hasTopic).toBe(false);
	});

	test("hasTopic is true for a non-blank topic", () => {
		const skill = new Skill("Lore", "Int", "Dungeoneering");
		expect(skill.hasTopic).toBe(true);
		expect(skill.topic).toBe("Dungeoneering");
	});

	test("QUIRK: a whitespace-only topic is blank, so hasTopic stays false", () => {
		expect(new Skill("Lore", "Int", "   ").hasTopic).toBe(false);
	});

	test("QUIRK: an unknown ability abbreviation resolves to undefined ability without throwing", () => {
		const skill = new Skill("Mystery", "Bogus" as unknown as "Str");
		expect(skill.ability).toBeUndefined();
	});

	test("the generic class is not restricted to a fixed name set", () => {
		const skill = new Skill("Anything Goes", "Cha");
		expect(skill.name).toBe("Anything Goes");
	});

});