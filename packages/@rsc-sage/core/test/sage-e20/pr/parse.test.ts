import { describe, expect, test } from "vitest";
import { PdfJsonParserPR } from "../../../build/sage-e20/pr/parse.js";

type Field = { name: string; pageIndex?: number; value?: string; checked?: boolean };
const txt = (name: string, value: string): Field => ({ name, pageIndex: 0, value });
const chk = (name: string): Field => ({ name, pageIndex: 0, checked: true });
const parser = (fields: Field[]) => new PdfJsonParserPR(fields as never);

describe("PdfJsonParserPR", () => {

	describe("parseCharacter", () => {

		test("stamps the Power Rangers gameType and reads the PR-specific fields", () => {
			const core = parser([txt("Character_Name", "Zack"), txt("Inventory", "Blaster"), txt("Personal_Power", "Grid Energy"), txt("POWERS", "Morphin Power")]).parseCharacter();
			expect(core.gameType).toBe("E20 - Power Rangers");
			expect(core.name).toBe("Zack");
			expect(core.inventory).toBe("Blaster");
			expect(core.personalPower).toBe("Grid Energy");
			expect(core.powers).toBe("Morphin Power");
		});

		test("builds the zord sub-core from the Zord_ fields", () => {
			const core = parser([txt("Zord_Name", "Tigerzord"), txt("Zord_Health", "20")]).parseCharacter();
			expect(core.zord?.name).toBe("Tigerzord");
			expect(core.zord?.health).toBe("20");
		});

	});

	describe("parseStat", () => {

		test("adds the morphed field from <prefix>_Morph on top of the common stat", () => {
			const stat = parser([txt("Strength", "16"), txt("Toughness", "+2"), txt("Str_Morph", "yes")]).parseStat("Strength", "Toughness", "Str");
			expect(stat).toMatchObject({ ability: "16", defense: "+2", morphed: "yes" });
		});

	});

	describe("parseZord", () => {

		test("damage uses the z_ field prefix", () => {
			expect(parser([chk("z_d1"), chk("z_d5")]).parseZord().damage).toBe(2);
		});

		test("reads the zord name/health/movement/size", () => {
			const zord = parser([txt("Zord_Name", "Dragon"), txt("Zord_Health", "25"), txt("Zord_Move", "30"), txt("Size", "Huge")]).parseZord();
			expect(zord).toMatchObject({ name: "Dragon", health: "25", movement: "30", size: "Huge" });
		});

	});

	describe("isPowerRangerPdf", () => {

		test("a Zord_Name field identifies a Power Rangers PDF", () => {
			expect(PdfJsonParserPR.isPowerRangerPdf(parser([txt("Zord_Name", "Tigerzord")]))).toBe(true);
		});

		test("without a Zord_Name field it is not identified", () => {
			expect(PdfJsonParserPR.isPowerRangerPdf(parser([txt("Character_Name", "Zack")]))).toBe(false);
		});

	});

});