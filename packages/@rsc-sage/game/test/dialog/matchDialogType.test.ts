import { describe, expect, test } from "vitest";
import { matchDialogType } from "../../build/dialog/matchDialogType.js";

describe("matchDialogType", () => {

	test("matches every canonical dialog type", () => {
		for (const type of [ "edit","gm","npc","ally","enemy","boss","minion","pc","alt","companion","familiar","hireling" ]) {
			expect(matchDialogType(type)).toBe(type);
		}
	});

	test("matches case-insensitively", () => {
		expect(matchDialogType("NPC")).toBe("npc");
		expect(matchDialogType("PC")).toBe("pc");
	});

	test("returns undefined for an alias that is not a type", () => {
		expect(matchDialogType("Bob")).toBeUndefined();
	});

	test("returns undefined for nil input", () => {
		expect(matchDialogType("")).toBeUndefined();
		expect(matchDialogType(undefined)).toBeUndefined();
	});

	test("does not match substrings", () => {
		expect(matchDialogType("npcs")).toBeUndefined();
	});

});
