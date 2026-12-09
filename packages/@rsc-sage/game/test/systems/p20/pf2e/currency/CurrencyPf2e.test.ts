import { describe, expect, test } from "vitest";
import { CurrencyPf2e } from "../../../../../build/systems/p20/pf2e/currency/CurrencyPf2e.js";
import { CurrencySf2e } from "../../../../../build/systems/p20/sf2e/currency/CurrencySf2e.js";

// TYPING GAP: static parse is declared AnyCurrency; at runtime it is a CurrencyPf2e
const pf2e = (v:string) => CurrencyPf2e.parse(v) as CurrencyPf2e;

describe("CurrencyPf2e", () => {

	test("declares the four p20 denominations with sp as default", () => {
		expect(CurrencyPf2e.parse("1 sp").denominationKeys).toEqual([ "cp","sp","gp","pp" ]);
	});

	test("gameSystem is PF2e", () => {
		expect(new CurrencyPf2e().gameSystem).toBe("PF2e");
	});

	test("rounded getters expose the core values", () => {
		const c = pf2e("1 gp 2 sp 3 cp");
		expect([ c.gp, c.sp, c.cp ]).toEqual([ 1, 2, 3 ]);
	});

	test("handleUpdates recomputes spValue in the default denomination", () => {
		expect(pf2e("1 gp").spValue).toBe(10); // 1 gp = 10 sp
	});

	test("calculateBulk is one per thousand coins", () => {
		expect(String(pf2e("1000 cp").bulk)).toBe("1 Bulk");
		expect(String(pf2e("999 cp").bulk)).toBe("—");
	});

	test("toGpString renders a sub-gp amount in sp", () => {
		expect(CurrencyPf2e.toGpString(5)).toBe("5 sp"); // the gp target denomination doesn't roll up amounts below 1 gp
	});

	test("converts to SF2e at the 1:1 silver-to-credit rate", () => {
		expect(CurrencySf2e.from(CurrencyPf2e.parse("3 sp")).toString()).toBe("3 credits");
	});

	test("the core carries the PF2e gameSystem", () => {
		expect(new CurrencyPf2e().toJSON().gameSystem).toBe("PF2e");
	});

});
