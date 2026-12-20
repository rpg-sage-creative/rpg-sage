import { describe, expect, test } from "vitest";
import { PdfJsonParserTransformer } from "../../../build/sage-e20/transformer/parse.js";

type Field = { name: string; pageIndex?: number; value?: string; checked?: boolean };
const txt = (name: string, value: string): Field => ({ name, pageIndex: 0, value });
const chk = (name: string): Field => ({ name, pageIndex: 0, checked: true });
const parser = (fields: Field[]) => new PdfJsonParserTransformer(fields as never);

describe("PdfJsonParserTransformer", () => {

	describe("parseCharacter", () => {

		test("stamps the Transformers gameType and reads name", () => {
			const core = parser([txt("Character_Name", "Optimus")]).parseCharacter();
			expect(core.gameType).toBe("E20 - Transformers");
			expect(core.name).toBe("Optimus");
		});

		test("autobot/decepticon come from the fct1/fct2 checkboxes", () => {
			const autobot = parser([chk("fct1")]).parseCharacter();
			expect(autobot.autobot).toBe(true);
			expect(autobot.decepticon).toBe(false);

			const decepticon = parser([chk("fct2")]).parseCharacter();
			expect(decepticon.decepticon).toBe(true);
			expect(decepticon.autobot).toBe(false);
		});

		test("energon reads Personal_Power and perks reads POWERS", () => {
			const core = parser([txt("Personal_Power", "Matrix"), txt("POWERS", "Leader Ship")]).parseCharacter();
			expect(core.energon).toBe("Matrix");
			expect(core.perks).toBe("Leader Ship");
		});

		test("gear reads PERKS before super consumes it, so both gear and perks survive", () => {
			// Transformer captures `const gear = this.findValue("PERKS")` BEFORE super._parseCharacter() runs,
			// unlike Joe (which re-reads after consumption and loses the values) — so gear keeps the PERKS text.
			const core = parser([txt("PERKS", "some perks"), txt("POWERS", "Leader Ship")]).parseCharacter();
			expect(core.gear).toBe("some perks");
			expect(core.perks).toBe("Leader Ship");
		});

	});

	describe("parseWeapons", () => {

		test("reads six hardpoint slots with underscore-less field names", () => {
			const weapons = parser([txt("Name1", "Blaster"), txt("Range1", "10")]).parseWeapons();
			expect(weapons[0]).toMatchObject({ name: "Blaster", range: "10" });
		});

		test("falls back to the underscored field name when the bare one is absent", () => {
			const weapons = parser([txt("Name2", "Cannon"), txt("Range_2", "20")]).parseWeapons();
			expect(weapons[1]).toMatchObject({ name: "Cannon", range: "20" });
		});

		test("always yields six hardpoint entries (no blank filtering)", () => {
			expect(parser([]).parseWeapons()).toHaveLength(6);
		});

	});

});