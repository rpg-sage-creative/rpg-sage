import { describe, expect, test } from "vitest";
import { CurrencySf2e } from "../../../../../build/systems/p20/sf2e/currency/CurrencySf2e.js";
import { CurrencyPf2e } from "../../../../../build/systems/p20/pf2e/currency/CurrencyPf2e.js";

// TYPING GAP: static parse is declared AnyCurrency; at runtime it is a CurrencySf2e
const sf2e = (v:string) => CurrencySf2e.parse(v) as CurrencySf2e;

describe("CurrencySf2e", () => {

	test("declares credits and upbs denominations", () => {
		expect(CurrencySf2e.parse("1 credits").denominationKeys).toEqual([ "credits","upbs" ]);
	});

	test("gameSystem is SF2e", () => {
		expect(new CurrencySf2e().gameSystem).toBe("SF2e");
	});

	test("handleUpdates recomputes creditsValue", () => {
		expect(sf2e("5 credits").creditsValue).toBe(5);
	});

	test("calculateBulk is one per thousand UPBs", () => {
		expect(String(sf2e("1000 upbs").bulk)).toBe("1 Bulk");
	});

	test("converts to PF2e at the 1:1 credit-to-silver rate", () => {
		expect(CurrencyPf2e.from(CurrencySf2e.parse("5 credits")).toString()).toBe("5 sp");
	});

	test("rounded getters expose the core values", () => {
		const c = sf2e("10 credits 5 upbs");
		expect([ c.credits, c.upbs ]).toEqual([ 10, 5 ]);
	});

});
