import { describe, expect, test } from "vitest";
// TYPING GAP: coreFrom is @internal (stripped from the emitted .d.ts) but stays exported at runtime
import * as coreFromModule from "../../../build/currency/internal/coreFrom.js";

const { coreFrom } = coreFromModule as any;

describe("coreFrom", () => {

	test("with no input yields a None, non-negative Currency core", () => {
		expect(coreFrom()).toEqual({ gameSystem:"None", neg:false, objectType:"Currency" });
	});

	test("applies the provided game system when the core lacks one", () => {
		expect(coreFrom({} as any, "DnD5e" as any).gameSystem).toBe("DnD5e");
	});

	test("keeps an existing gameSystem over the argument", () => {
		expect(coreFrom({ gameSystem:"PF2E" } as any, "DnD5e" as any).gameSystem).toBe("PF2E");
	});

	test("DESIGN: neg is normalized to false unless exactly true", () => {
		expect(coreFrom({ neg:true } as any).neg).toBe(true);
		expect(coreFrom({ neg:"x" } as any).neg).toBe(false);
	});

	test("always stamps objectType Currency", () => {
		expect(coreFrom({} as any).objectType).toBe("Currency");
	});

	test("copies the input denomination values", () => {
		expect(coreFrom({ gp:5 } as any).gp).toBe(5);
	});

});
