import { describe, expect, test } from "vitest";
import { Skill } from "../../../../build/gameSystems/p20/lib/Skill.js";

describe("Skill (p20)", () => {

	describe("all()", () => {

		test("the default list excludes Lore and Perception but includes Starfinder skills", () => {
			const all = Skill.all();
			expect(all).toHaveLength(18);
			expect(all.some(s => s.name === "Lore")).toBe(false);
			expect(all.some(s => s.name === "Perception")).toBe(false);
			expect(all.some(s => s.name === "Computers")).toBe(true);
			expect(all.some(s => s.name === "Piloting")).toBe(true);
		});

		test("includeLore adds the Lore skill", () => {
			expect(Skill.all({ includeLore: true }).some(s => s.name === "Lore")).toBe(true);
		});

		test("includePerception adds the Perception skill", () => {
			expect(Skill.all({ includePerception: true }).some(s => s.name === "Perception")).toBe(true);
		});

		test("excludeStarfinder drops Computers and Piloting", () => {
			const all = Skill.all({ excludeStarfinder: true });
			expect(all.some(s => s.name === "Computers")).toBe(false);
			expect(all.some(s => s.name === "Piloting")).toBe(false);
		});

		test("options combine", () => {
			const all = Skill.all({ includeLore: true, includePerception: true, excludeStarfinder: true });
			expect(all).toHaveLength(18); // 20 - Computers - Piloting
			expect(all.some(s => s.name === "Lore")).toBe(true);
			expect(all.some(s => s.name === "Perception")).toBe(true);
		});

		test("DESIGN: the lazy static cache is shared — all() returns fresh filtered arrays from it", () => {
			expect(Skill.all()).not.toBe(Skill.all());
			expect(Skill.all().map(s => s.name)).toEqual(Skill.all().map(s => s.name));
		});

		test("each skill resolves its governing ability", () => {
			const byName = Object.fromEntries(Skill.all({ includeLore: true, includePerception: true }).map(s => [s.name, s.ability?.name]));
			expect(byName.Perception).toBe("Wisdom");
			expect(byName.Athletics).toBe("Strength");
			expect(byName.Lore).toBe("Intelligence");
			expect(byName.Piloting).toBe("Dexterity");
		});

		test("keys are lowercased names", () => {
			expect(Skill.findByName("Acrobatics")!.key).toBe("acrobatics");
		});

	});

	describe("findByName", () => {

		test("resolves case-insensitively", () => {
			expect(Skill.findByName("stealth")?.name).toBe("Stealth");
			expect(Skill.findByName("STEALTH")?.name).toBe("Stealth");
		});

		test("DESIGN: finds Lore and Perception even though the default all() excludes them", () => {
			expect(Skill.findByName("lore")?.name).toBe("Lore");
			expect(Skill.findByName("perception")?.name).toBe("Perception");
		});

		test("returns undefined for nil and unknown names", () => {
			expect(Skill.findByName(undefined)).toBeUndefined();
			expect(Skill.findByName("bogus")).toBeUndefined();
		});

		test("QUIRK: the non-nil overload claims a defined return but unknown strings yield undefined at runtime", () => {
			expect(Skill.findByName("bogus" as unknown as "Stealth")).toBeUndefined();
		});

	});

	describe("forLore / isLore", () => {

		test("forLore builds a Lore skill with the topic and default Int ability", () => {
			const lore = Skill.forLore("Dungeoneering");
			expect(lore.name).toBe("Lore");
			// forLore is typed to return Skill; the Lore subclass (with topic) is not exported
			expect((lore as unknown as { topic: string }).topic).toBe("Dungeoneering");
			expect(lore.isLore()).toBe(true);
			expect(lore.ability?.name).toBe("Intelligence");
		});

		test("forLore accepts a custom ability", () => {
			const lore = Skill.forLore("Esoteric", "Cha");
			expect(lore.ability?.name).toBe("Charisma");
		});

		test("plain skills report isLore() false", () => {
			expect(Skill.findByName("Arcana")!.isLore()).toBe(false);
		});

		test("QUIRK: isLore() is a type guard that plain Skill instances always answer false — Lore is only reachable via forLore", () => {
			const plain = Skill.all({ includeLore: true }).find(s => s.name === "Lore")!;
			expect(plain.isLore()).toBe(false); // the cached "Lore" entry is a plain Skill, not a Lore
		});

	});

});