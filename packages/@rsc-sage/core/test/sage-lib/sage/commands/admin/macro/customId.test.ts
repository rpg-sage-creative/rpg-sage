import { describe, expect, test } from "vitest";
import { NIL_SNOWFLAKE, type Snowflake } from "@rsc-utils/id-utils";
import { MacroAction, createCustomId, createCustomIdRegExp, parseCustomId } from "../../../../../../build/sage-lib/sage/commands/admin/macro/customId.js";

const SF1: Snowflake = "123456789012345678";
const SF2: Snowflake = "234567890123456789";
const UUID = "550e8400-e29b-41d4-a716-446655440000";

// MacroState requires all page indices; ownerType/ownerId are optional
const fullState = {
	ownerType: "character" as const,
	ownerPageIndex: 1,
	ownerId: SF2,
	categoryPageIndex: -1,
	categoryIndex: -1,
	macroPageIndex: -1,
	macroIndex: -1,
};

describe("macro customId", () => {

	describe("MacroAction enum", () => {

		test("pins the action values used in customIds", () => {
			expect(MacroAction.selectOwnerType).toBe(0);
			expect(MacroAction.rollMacro).toBe(25);
			expect(MacroAction.resetControl).toBe(28);
		});

	});

	describe("createCustomId", () => {

		test("compresses ids to hex and encodes ownerType/action as enum values", () => {
			const built = createCustomId({ actorId: SF1, state: fullState, action: "rollMacro" });
			expect(built).toBe(`macros|1b69b4ba630f34e|0,1,3415a40d6858115,-1,-1,-1,-1|25|`);
		});

		test("an undefined ownerType/ownerId encode as empty segments", () => {
			const built = createCustomId({ actorId: SF1, state: { ...fullState, ownerType: undefined, ownerId: undefined }, action: "selectOwnerType" });
			expect(built).toBe(`macros|1b69b4ba630f34e|,1,,-1,-1,-1,-1|0|`);
		});

		test("a uuid actorId compresses to its dash-free form", () => {
			// QUIRK: compressId accepts Snowflake | UUID at runtime, but CustomIdArgs.actorId is typed Snowflake-only
			const built = createCustomId({ actorId: UUID as unknown as Snowflake, state: fullState, action: "rollMacro" });
			expect(built.split("|")[1]).toBe("550e8400e29b41d4a716446655440000");
		});

		test("the nil snowflake compresses to '0'", () => {
			const built = createCustomId({ actorId: "0", state: fullState, action: "resetControl" });
			expect(built.split("|")[1]).toBe("0");
		});

	});

	describe("round-trips", () => {

		test("a full state round-trips exactly", () => {
			const parsed = parseCustomId(createCustomId({ actorId: SF1, state: fullState, action: "rollMacro" }));
			expect(parsed.actorId).toBe(SF1);
			expect(parsed.state).toEqual(fullState);
			expect(parsed.action).toBe("rollMacro");
		});

		test("an owner-less state round-trips with undefined ownerType/ownerId", () => {
			const state = { ...fullState, ownerType: undefined, ownerId: undefined };
			const parsed = parseCustomId(createCustomId({ actorId: SF1, state, action: "selectOwnerType" }));
			expect(parsed.actorId).toBe(SF1);
			expect(parsed.state.ownerType).toBeUndefined();
			expect(parsed.state.ownerId).toBeUndefined();
			expect(parsed.state.ownerPageIndex).toBe(1);
			expect(parsed.action).toBe("selectOwnerType");
		});

		test("uuid actorId and messageId round-trip", () => {
			const parsed = parseCustomId(createCustomId({ actorId: UUID as unknown as Snowflake, state: fullState, action: "confirmNewMacro", messageId: SF2 }));
			expect(parsed.actorId).toBe(UUID);
			expect(parsed.messageId).toBe(SF2);
		});

		test("the nil snowflake round-trips back to NIL_SNOWFLAKE", () => {
			const parsed = parseCustomId(createCustomId({ actorId: "0", state: fullState, action: "resetControl" }));
			expect(parsed.actorId).toBe(NIL_SNOWFLAKE);
		});

		test("the indicator is always 'macros'", () => {
			expect(parseCustomId(createCustomId({ actorId: SF1, state: fullState, action: "rollMacro" })).indicator).toBe("macros");
		});

	});

	describe("createCustomIdRegExp", () => {

		test("matches an id built by createCustomId", () => {
			expect(createCustomIdRegExp().test(createCustomId({ actorId: SF1, state: fullState, action: "rollMacro" }))).toBe(true);
		});

		test("an action filter accepts listed actions and rejects others", () => {
			const built = createCustomId({ actorId: SF1, state: fullState, action: "rollMacro" });
			expect(createCustomIdRegExp("rollMacro").test(built)).toBe(true);
			expect(createCustomIdRegExp("resetControl").test(built)).toBe(false);
		});

		test("garbage does not match", () => {
			expect(createCustomIdRegExp().test("garbage")).toBe(false);
		});

	});

	describe("parseCustomId failure shape", () => {

		test("QUIRK: parseCustomId never fails — garbage yields undefined ids and NaN state indices instead of an error", () => {
			const parsed = parseCustomId("garbage");
			expect(parsed.indicator).toBe("macros");
			expect(parsed.actorId).toBeUndefined();
			expect(parsed.action).toBeUndefined();
			expect(Number.isNaN(parsed.state.ownerPageIndex)).toBe(true);
			expect(Number.isNaN(parsed.state.categoryIndex)).toBe(true);
		});

		test("QUIRK: undefined input parses to the same all-NaN shape", () => {
			const parsed = parseCustomId(undefined);
			expect(parsed.actorId).toBeUndefined();
			expect(Number.isNaN(parsed.state.macroIndex)).toBe(true);
		});

		test("QUIRK: ownerType/action are resolved by raw enum indexing (MacroOwnerType[+n] / MacroAction[+n]) rather than parseEnum", () => {
			// an out-of-range numeric ownerType yields undefined instead of throwing or defaulting
			const built = `macros|1b69b4ba630f34e|9,1,,0,0,0,0|25|`;
			const parsed = parseCustomId(built);
			expect(parsed.state.ownerType).toBeUndefined();
		});

	});

});