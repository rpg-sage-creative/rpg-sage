import { describe, expect, test } from "vitest";
import { createCustomId, parseCustomId } from "../../../../../../../build/sage-lib/sage/commands/admin/GameCharacter/form/customId.js";

const SF1 = "123456789012345678";
const SF2 = "234567890123456789";
const SF3 = "345678901234567890";
const UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("CharModal form customId", () => {

	describe("createCustomId", () => {

		test("the object form joins the parts with pipes", () => {
			expect(createCustomId({ userId: SF1, charId: SF2, compId: SF3, action: "ShowStats" })).toBe(`CharModal|${SF1}|${SF2}|${SF3}|ShowStats`);
		});

		test("the positional form produces the identical string", () => {
			expect(createCustomId(SF1, SF2, SF3, "ShowStats")).toBe(`CharModal|${SF1}|${SF2}|${SF3}|ShowStats`);
		});

	});

	describe("parseCustomId", () => {

		test("a valid id round-trips to its parts", () => {
			expect(parseCustomId(createCustomId({ userId: SF1, charId: SF2, compId: SF3, action: "SubmitNames" })))
				.toEqual({ indicator: "CharModal", userId: SF1, charId: SF2, compId: SF3, action: "SubmitNames" });
		});

		test("charId and compId accept uuids as well as snowflakes", () => {
			expect(parseCustomId(`CharModal|${SF1}|${UUID}|${SF3}|ShowImages`)).toMatchObject({ charId: UUID, compId: SF3 });
		});

		test("every valid action parses", () => {
			const actions = ["ShowNames", "ShowImages", "ShowStats", "SubmitNames", "SubmitImages", "SubmitStats", "Save", "Confirm", "Cancel", "SelectChar", "SelectComp"];
			for (const action of actions) {
				expect(parseCustomId(`CharModal|${SF1}|${SF2}|${SF3}|${action}`)?.action).toBe(action);
			}
		});

		test("a wrong indicator is rejected", () => {
			expect(parseCustomId(`Other|${SF1}|${SF2}|${SF3}|ShowStats`)).toBeUndefined();
		});

		test("an invalid action is rejected", () => {
			expect(parseCustomId(`CharModal|${SF1}|${SF2}|${SF3}|Fly`)).toBeUndefined();
		});

		test("a nil userId is rejected", () => {
			expect(parseCustomId(`CharModal|0|${SF2}|${SF3}|ShowStats`)).toBeUndefined();
		});

		test("a too-short userId is rejected — snowflakes need 16+ digits", () => {
			expect(parseCustomId(`CharModal|123|${SF2}|${SF3}|ShowStats`)).toBeUndefined();
		});

		test("nil and malformed input are rejected", () => {
			expect(parseCustomId(undefined)).toBeUndefined();
			expect(parseCustomId("")).toBeUndefined();
			expect(parseCustomId("CharModal|only|five|parts|here")).toBeUndefined();
		});

	});

});