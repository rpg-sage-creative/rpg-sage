import { describe, expect, test } from "vitest";
import { PlayerCharacterE20 } from "../../../build/sage-e20/common/PlayerCharacterE20.js";

// PlayerCharacterE20 imports its child classes TYPE-ONLY, so importing this module does NOT run the
// children's bottom-of-file `Children[...] = ...` registration side effects. The registry starts empty
// and fills as child modules are imported — tests below rely on declaration order.

describe("PlayerCharacterE20.Children registry", () => {

	test("Children starts empty — the child modules are type-only imports, so their registration side effects have not run", () => {
		expect(Object.keys(PlayerCharacterE20.Children)).toEqual([]);
	});

	test("from(undefined) yields undefined", () => {
		expect(PlayerCharacterE20.from(undefined)).toBeUndefined();
	});

	test("from() with an unregistered gameType yields undefined", () => {
		expect(PlayerCharacterE20.from({ gameType: "Nope" } as never)).toBeUndefined();
	});

	test("QUIRK: importing a child module registers its gameType, after which from() constructs it", async () => {
		await import("../../../build/sage-e20/joe/PlayerCharacterJoe.js");
		expect(Object.keys(PlayerCharacterE20.Children)).toContain("E20 - G.I. Joe");

		const char = PlayerCharacterE20.from({ gameType: "E20 - G.I. Joe", objectType: "PlayerCharacter" } as never);
		expect(char?.constructor.name).toBe("PlayerCharacterJoe");
	});

	test("from() dispatches to the registered child class by gameType", async () => {
		await import("../../../build/sage-e20/transformer/PlayerCharacterTransformer.js");
		expect(Object.keys(PlayerCharacterE20.Children)).toContain("E20 - Transformers");

		const char = PlayerCharacterE20.from({ gameType: "E20 - Transformers", objectType: "PlayerCharacter" } as never);
		expect(char?.constructor.name).toBe("PlayerCharacterTransformer");
	});

});