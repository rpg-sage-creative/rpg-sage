import { describe, expect, test } from "vitest";
import { EmbedColorType } from "@rsc-sage/data";
import { getColorType } from "../../../../../build/sage-lib/sage/commands/dialog/getColorType.js";

describe("getColorType", () => {

	test("gm maps to GameMaster", () => {
		expect(getColorType("gm")).toBe(EmbedColorType.GameMaster);
	});

	test("npc dialog types map to their NPC colors", () => {
		expect(getColorType("npc")).toBe(EmbedColorType.NonPlayerCharacter);
		expect(getColorType("ally")).toBe(EmbedColorType.NonPlayerCharacterAlly);
		expect(getColorType("enemy")).toBe(EmbedColorType.NonPlayerCharacterEnemy);
		expect(getColorType("boss")).toBe(EmbedColorType.NonPlayerCharacterBoss);
		expect(getColorType("minion")).toBe(EmbedColorType.NonPlayerCharacterMinion);
	});

	test("pc dialog types map to their PC colors", () => {
		expect(getColorType("pc")).toBe(EmbedColorType.PlayerCharacter);
		expect(getColorType("companion")).toBe(EmbedColorType.PlayerCharacterCompanion);
		expect(getColorType("familiar")).toBe(EmbedColorType.PlayerCharacterFamiliar);
		expect(getColorType("hireling")).toBe(EmbedColorType.PlayerCharacterHireling);
	});

	test('QUIRK: "alt" maps to the same PlayerCharacter color as "pc"', () => {
		expect(getColorType("alt")).toBe(EmbedColorType.PlayerCharacter);
		expect(getColorType("alt")).toBe(getColorType("pc"));
	});

	test('QUIRK: "edit" is a valid DialogType but has no mapping — it returns null', () => {
		expect(getColorType("edit")).toBeNull();
	});

	test("nil and unknown types return null", () => {
		expect(getColorType(undefined)).toBeNull();
		expect(getColorType("bogus" as "gm")).toBeNull();
	});

});