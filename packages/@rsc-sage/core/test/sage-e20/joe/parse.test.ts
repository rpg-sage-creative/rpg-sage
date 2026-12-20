import { describe, expect, test } from "vitest";
import { PdfJsonParserJoe } from "../../../build/sage-e20/joe/parse.js";

type Field = { name: string; pageIndex?: number; value?: string; checked?: boolean };
const txt = (name: string, value: string): Field => ({ name, pageIndex: 0, value });
const parser = (fields: Field[]) => new PdfJsonParserJoe(fields as never);

describe("PdfJsonParserJoe", () => {

	describe("parseCharacter", () => {

		test("stamps the G.I. Joe gameType and reads name/level", () => {
			const core = parser([txt("Character_Name", "Snake Eyes"), txt("Level", "3")]).parseCharacter();
			expect(core.gameType).toBe("E20 - G.I. Joe");
			expect(core.name).toBe("Snake Eyes");
			expect(core.level).toBe("3");
		});

		test("QUIRK: focus/gear/training come back undefined — super._parseCharacter() consumes the Focus/Gear/TRAINING_QUALIFICATIONS fields first, so Joe's re-reads find nothing and overwrite the spread values", () => {
			const core = parser([txt("Character_Name", "Snake Eyes"), txt("Focus", "Ninja Focus"), txt("Gear", "Grappling Hook"), txt("TRAINING_QUALIFICATIONS", "Ninja Training")]).parseCharacter();
			expect(core.focus).toBeUndefined();
			expect(core.gear).toBeUndefined();
			expect((core as { training?: string }).training).toBeUndefined();
		});

	});

	describe("parseArmor", () => {

		test("adds the A_Upgrade_ field to each armor slot", () => {
			expect(parser([txt("A_T_1", "Jeep"), txt("A_Upgrade_1", "Turret")]).parseArmor())
				.toEqual([{ name: "Jeep", upgrades: "Turret" }]);
		});

	});

	describe("parseWeapons", () => {

		test("scans five slots and adds the W_Up_ upgrades field", () => {
			const weapons = parser([txt("Wea1", "Rifle"), txt("W_Up_1", "Scope")]).parseWeapons();
			expect(weapons).toEqual([{ name: "Rifle", upgrades: "Scope" }]);
		});

		test("an empty sheet yields no weapons", () => {
			expect(parser([]).parseWeapons()).toEqual([]);
		});

	});

});